"""Jobs: tasks × agents × seeds -> runs/<job>/<task>/<agent>__s<seed>/."""

from concurrent.futures import ThreadPoolExecutor, as_completed
import fnmatch
import json
from pathlib import Path
from uuid import uuid4

import yaml

from .agent import ChatAgent, FixedAgent, OracleAgent
from .browser import BrowserHost
from .models import create_model
from .runner import ResumeError, run_trial, write_json
from .task import discover, load, normalize_budgets, task_directories
from .video import export_video

FINISHED = {'success', 'failed'}


def task_slug(task_id):
    return task_id.replace('/', '.')


def negative_cases(task):
    path = task['path'] / 'tests/negative.json'
    if not path.is_file():
        return []
    cases = []
    for index, case in enumerate(json.loads(path.read_text())):
        actions = []
        for item in case['actions']:
            if isinstance(item, dict) and 'action' in item and isinstance(item['action'], dict):
                actions.extend([item['action']] * item.get('repeat', 1))
            elif isinstance(item, dict) and 'actions' in item:
                actions.extend(item['actions'] * item.get('repeat', 1))
            else:
                actions.append(item)
        cases.append({'name': case.get('name', str(index)), 'actions': actions,
                      'seeds': case.get('seeds')})
    return cases


def expand(config, tasks_root):
    """Return a flat list of trial specs. Pure; no browser, no network."""
    available = discover(tasks_root)
    directories = task_directories(tasks_root)
    patterns = config.get('tasks', ['*'])
    def matches(task_id, pattern):
        return (fnmatch.fnmatchcase(task_id, pattern)
                or fnmatch.fnmatchcase(directories.get(task_id, task_id), pattern))
    selected = sorted({t for p in patterns for t in available if matches(t, p)})
    for pattern in patterns:
        if not any(matches(t, pattern) for t in available):
            raise ValueError(f'Task pattern matched nothing: {pattern}')
    agents = config.get('agents', ['oracle'])
    seeds = config.get('seeds', [1])
    specs = []
    for task_id in selected:
        task = load(tasks_root, task_id)
        for agent in agents:
            if agent == 'oracle':
                if not task['solution']:
                    continue
                specs += [{'task': task_id, 'kind': 'oracle', 'label': 'oracle', 'seed': s}
                          for s in seeds]
            elif agent == 'negative':
                for case in negative_cases(task):
                    for s in case['seeds'] or seeds:
                        specs.append({'task': task_id, 'kind': 'negative',
                                      'label': f"negative-{case['name']}", 'seed': s,
                                      'actions': case['actions']})
            else:
                specs += [{'task': task_id, 'kind': 'model', 'label': agent, 'seed': s}
                          for s in seeds]
    if not specs:
        raise ValueError('Job expanded to zero trials')
    for spec in specs:
        spec['dir'] = f"{task_slug(spec['task'])}/{spec['label']}__s{spec['seed']}"
    return specs


def effective_budget(task, job_budget):
    """Per-field merge: a field set in the job replaces the task's value for that field (-1 =
    unlimited); a field the job leaves out keeps the task's value. Returns run_trial kwargs."""
    merged = {f'{name}_budget': task['run'][f'{name}_budget'] for name in ('step', 'action')}
    merged = {key: -1 if value is None else value for key, value in merged.items()}
    merged.update(job_budget)
    try:
        budgets = normalize_budgets(merged)
    except ValueError as error:
        raise ValueError(f"{task['id']}: job budget {job_budget} leaves no limit ({error})") from None
    return {key: -1 if budgets[key[:-7]] is None else budgets[key[:-7]] for key in merged}


def _recorded_progress(destination):
    """Count committed event identities, including journal-only and partial-batch actions.

    This cannot recover an action/response that failed before its event was committed.
    Published events take precedence over conflicting journal copies; ambiguous
    journal-only identities are excluded. Neither source is rewritten.
    """
    published, journal, conflicts, issues = {}, {}, set(), []

    def collect(row, source, target):
        if not isinstance(row, dict):
            issues.append(f'{source}: event is not an object')
            return
        kind = row.get('type')
        if kind not in {'step', 'action'}:
            return
        keys = ('attempt', 'step') + (('action_index',) if kind == 'action' else ())
        if any(type(row.get(key)) is not int or row[key] < 1 for key in keys):
            issues.append(f'{source}: invalid {kind} event identity')
            return
        identity = (kind, *(row[key] for key in keys))
        prior = target.get(identity)
        if prior is not None and prior != row:
            conflicts.add(identity)
            issues.append(f'{source}: conflicting event {identity}')
        else:
            target[identity] = row

    path = destination / 'steps.jsonl'
    try:
        lines = path.read_text().splitlines() if path.is_file() else []
        for index, line in enumerate(lines, 1):
            try:
                row = json.loads(line)
            except ValueError:
                issues.append(f'steps.jsonl:{index}: invalid or incomplete JSON; later lines not counted')
                break
            collect(row, f'steps.jsonl:{index}', published)
    except (OSError, UnicodeError) as error:
        issues.append(f'steps.jsonl: {type(error).__name__}')
    for path in sorted((destination / 'steps.journal').glob('*.json')):
        try:
            collect(json.loads(path.read_text()), f'steps.journal/{path.name}', journal)
        except (OSError, ValueError) as error:
            issues.append(f'steps.journal/{path.name}: {type(error).__name__}')
    events = {key: value for key, value in journal.items() if key not in conflicts}
    for key, value in published.items():
        if key in journal and journal[key] != value:
            issues.append(f'Published/journal conflict for {key}; using published event')
        events[key] = value
    steps = {key[1:] for key in events if key[0] == 'step'}
    actions = {key[1:] for key in events if key[0] == 'action'}
    return {'steps': len(steps), 'actions': len(actions),
            'actions_without_completed_step': sum(action[:2] not in steps for action in actions),
            'last_completed_step': dict(zip(('attempt', 'step'), max(steps))) if steps else None,
            'last_recorded_action': dict(zip(('attempt', 'step', 'action_index'), max(actions))) if actions else None,
            'recording_issues': issues}


def _record_job_failure(destination, kind, error, runner_started):
    """Keep any existing score; otherwise report only the durable progress lower bound."""
    destination.mkdir(parents=True, exist_ok=True)
    progress = _recorded_progress(destination)
    report = {'status': kind, 'success': False, 'termination': 'aborted',
              'detail': f'{type(error).__name__}: {error}',
              'steps': progress['steps'], 'actions': progress['actions'],
              'progress': {**progress, 'basis': 'committed_event_lower_bound',
                           'uncommitted_execution': 'unknown' if runner_started else 'not_started',
                           'note': 'An action or reply may have executed before its event was saved; '
                                   'these counts do not establish a complete replayable history.'
                                   if runner_started else 'The trial runner was not entered.'},
              'resume_requires_review': runner_started}
    result_path = destination / 'result.json'
    existing = None
    if result_path.exists():
        try:
            existing = json.loads(result_path.read_text())
            if not isinstance(existing, dict) or not isinstance(existing.get('status'), str):
                existing = None
                report['existing_result_error'] = 'Result is not an object with a status'
        except (OSError, ValueError) as failure:
            report['existing_result_error'] = type(failure).__name__
        report['existing_result_preserved'] = True
    # A unique diagnostic cannot clobber a previous error or any runner-owned artifact.
    write_json(destination / f'job-error-{uuid4().hex}.json', report)
    if not result_path.exists():
        write_json(result_path, report)
    return existing if existing is not None else report


def _preflight_trial(destination, task, kind):
    """Read existing records without changing them; return a reusable finished result."""
    if not destination.exists():
        return None
    if not destination.is_dir():
        raise ResumeError(f'Existing trial is not a directory: {destination}')
    if not any(destination.iterdir()):
        return None
    recorded_path = destination / 'config.json'
    if not recorded_path.is_file():
        raise ResumeError(f'Existing trial has no config.json: {destination}. '
                          'Preserve its history and use a verified snapshot or a new job name.')
    try:
        recorded = json.loads(recorded_path.read_text())
        if not isinstance(recorded, dict):
            raise ValueError('Existing trial config.json must contain an object')
    except (OSError, ValueError) as error:
        raise ResumeError(str(error)) from error
    result_path = destination / 'result.json'
    if result_path.is_file():
        try:
            previous = json.loads(result_path.read_text())
            if not isinstance(previous, dict):
                raise ValueError('Existing trial result.json must contain an object')
        except (OSError, ValueError) as error:
            raise ResumeError(str(error)) from error
        if previous.get('resume_requires_review'):
            raise ResumeError('Trial has an uncommitted execution boundary. Preserve its history '
                              'and review the job-error diagnostic before attempting recovery.')
        # Keep a finished trial only if it ran against the task package as it is now.
        if previous.get('status') in FINISHED and recorded.get('task', {}).get('hash') == task['hash']:
            return previous
    if kind != 'model':
        raise ResumeError(f'Cannot resume this existing {kind} trial: {destination}. '
                          'Preserve its history and choose a new job name.')
    return None


def _run_one(spec, tasks_root, job_dir, models_config, video, max_tokens, max_actions, budget):
    destination = job_dir / spec['dir']
    task = load(tasks_root, spec['task'])
    previous = _preflight_trial(destination, task, spec['kind'])
    if previous is not None:
        return spec, previous, True
    resume = spec['kind'] == 'model' and (destination / 'config.json').is_file()
    if destination.exists() and not resume:
        # Preflight permits only an empty directory here. Never recursively delete history.
        destination.rmdir()
    destination.parent.mkdir(parents=True, exist_ok=True)
    model = None
    runner_started = False
    try:
        if spec['kind'] == 'oracle':
            agent = OracleAgent()
        elif spec['kind'] == 'negative':
            agent = FixedAgent(spec['actions'])
        else:
            model = create_model(spec['label'], models_config)
            agent = ChatAgent(model, max_tokens=max_tokens, max_actions=max_actions)
        with BrowserHost(tasks_root) as host:
            options = dict(seed=spec['seed'], model=model,
                           label=None if spec['kind'] == 'model' else spec['label'],
                           **(effective_budget(task, budget) if spec['kind'] == 'model' else {}))
            runner_started = True
            result = run_trial(host, task, destination, agent, resume=resume, **options)
    except ResumeError:
        # A refused resume is not permission to delete history or replace its score.
        # Use the recorded framework/configuration, or choose a new job name.
        raise
    except Exception as error:  # infrastructure failure: record, never count as model failure
        if resume:
            # Initialization/host failures must not replace an existing score with 0/0.
            # The runner owns recording errors after a trial has actually started.
            raise
        kind = 'technical_failure' if spec['kind'] == 'model' else 'environment_error'
        result = _record_job_failure(destination, kind, error, runner_started)
        # An incomplete trajectory cannot justify overwriting/exporting a complete video.
        return spec, result, False
    finally:
        if model is not None:
            model.close()
    if video and (destination / 'config.json').is_file():
        try:
            export_video(destination, tasks_root)
        except Exception as error:
            # Video failure is visible, but never changes the model's score.
            write_json(destination / 'video-error.json', {'detail': str(error)})
    return spec, result, False


def summarize(job_dir, specs):
    rows = {}
    for spec in specs:
        path = job_dir / spec['dir'] / 'result.json'
        result = json.loads(path.read_text()) if path.is_file() else {'status': 'missing'}
        key = (spec['task'], spec['label'])
        row = rows.setdefault(key, {'task': spec['task'], 'agent': spec['label'],
                                    'n': 0, 'success': 0, 'excluded': 0})
        if result['status'] in FINISHED:
            row['n'] += 1
            row['success'] += bool(result.get('success'))
        else:
            row['excluded'] += 1
    summary = list(rows.values())
    write_json(job_dir / 'summary.json', summary)
    return summary


def run_job(config_path, tasks_root, runs_root, models_config, *, max_tokens=8192, log=print):
    config = yaml.safe_load(Path(config_path).read_text())
    name = config.get('name')
    if not isinstance(name, str) or not name or '/' in name:
        raise ValueError('Job needs a simple name')
    specs = expand(config, tasks_root)
    job_dir = Path(runs_root) / name
    recorded_job = job_dir / 'job.yaml'
    if recorded_job.exists() and yaml.safe_load(recorded_job.read_text()) != config:
        raise ResumeError('Job configuration changed; preserve the old job and choose a new name.')
    recorded_specs = job_dir / 'trials.json'
    if recorded_specs.exists():
        if json.loads(recorded_specs.read_text()) != specs:
            raise ResumeError('Job trials changed; preserve the old job and choose a new name.')
    workers = int(config.get('workers', 2))
    if workers < 1:
        raise ValueError('Job workers must be positive')
    video = bool(config.get('video', True))
    max_actions = int(config.get('max_actions', 3))
    # Optional job-wide budget for model trials; oracle/negatives keep the task's own budget.
    budget = {key: config[key] for key in ('step_budget', 'action_budget') if key in config}
    # Check all selected trials and budgets before any metadata write or worker starts.
    for spec in specs:
        task = load(tasks_root, spec['task'])
        _preflight_trial(job_dir / spec['dir'], task, spec['kind'])
        if spec['kind'] == 'model':
            effective_budget(task, budget)
    job_dir.mkdir(parents=True, exist_ok=True)
    if not recorded_job.exists():
        recorded_job.write_text(yaml.safe_dump(config, sort_keys=False, allow_unicode=True))
    if not recorded_specs.exists():
        write_json(recorded_specs, specs)
    with ThreadPoolExecutor(max_workers=workers) as pool:
        futures = [pool.submit(_run_one, spec, tasks_root, job_dir, models_config, video, max_tokens,
                               max_actions, budget)
                   for spec in specs]
        for future in as_completed(futures):
            spec, result, kept = future.result()
            log(f"{'kept ' if kept else ''}{spec['dir']}: {result['status']}"
                f" ({result.get('steps', 0)} steps, {result.get('actions', 0)} actions)")
    return job_dir, summarize(job_dir, specs)
