"""One trial: attempts, budgets, validation, recording and resume. No task semantics.

A trial directory holds everything needed to audit it or continue it:

  config.json    what was run; resume refuses if any of it changes
  decisions.jsonl  complete live Decisions and their inputs, saved before execution
  decision-frames/  immutable input images referenced by decisions (including interrupted steps)
  steps.jsonl    trajectory: reset / action / step / technical_error / resumed events
  states.jsonl   the task's private snapshot after every step, used to verify a replay
  frames/        the image after every reset and every action (what the model saw)
  result.json    written when the trial ends, technical failures included

Resume replays the recorded steps against a fresh environment (same seed, same actions, no
model calls), checks every step against the recorded results and snapshot, rebuilds the
agent's conversation from the recorded replies and frames, then continues live.
"""

from collections import deque
from copy import deepcopy
from dataclasses import asdict
from hashlib import sha256
from pathlib import Path
from time import sleep
import json
import os
import shutil
from uuid import uuid4

from jsonschema import Draft202012Validator

from .agent import ChatAgent, OracleAgent, management_for
from .task import normalize_budgets, settlement_policy
from .types import Decision, ModelError


RESET_ACTION = {'action': 'reset'}
RESET_SCHEMA = {
    'type': 'object', 'properties': {'action': {'const': 'reset'}},
    'required': ['action'], 'additionalProperties': False,
    'description': 'Restart the same seeded scene; costs one action, preserves history and remaining budgets.',
}
NOOP_SCHEMA = {
    'type': 'object', 'properties': {'noop': {'const': True}},
    'required': ['noop'], 'additionalProperties': False,
    'description': 'Keep the current controls and advance exactly one fixed observation interval.',
}


def effective_schema(task_schema, clock='action'):
    """Expose host actions without changing a package or its local $ref scope."""
    package = deepcopy(task_schema)
    if isinstance(package, dict):
        package.setdefault('$id', 'urn:toychest:package-action-schema')
    reserved = {'type': 'object', 'properties': {'action': {'const': 'reset'}},
                'required': ['action']}
    host_actions = [deepcopy(RESET_SCHEMA)]
    if clock == 'fixed':
        reserved = {'anyOf': [reserved, {'type': 'object', 'required': ['noop']}]}
        host_actions.append(deepcopy(NOOP_SCHEMA))
    return {'$schema': 'https://json-schema.org/draft/2020-12/schema', 'anyOf': [
        {'allOf': [package, {'not': reserved}]}, *host_actions]}


class ResumeError(Exception):
    """The recorded trajectory cannot be continued (configuration changed or replay diverged)."""


def write_json(path, value):
    temporary = Path(str(path) + '.tmp')
    temporary.write_text(json.dumps(value, ensure_ascii=False, indent=2) + '\n')
    temporary.replace(path)


def read_jsonl(path):
    """Ignore only an unfinished final line; reject corruption inside a record."""
    rows = []
    if Path(path).is_file():
        text = Path(path).read_text()
        lines = text.splitlines()
        for index, line in enumerate(lines):
            try:
                rows.append(json.loads(line))
            except ValueError as error:
                if index == len(lines) - 1 and not text.endswith('\n'):
                    break
                raise ValueError(f'Corrupt recording {path}, line {index + 1}') from error
    return rows


def write_jsonl(path, rows):
    temporary = Path(str(path) + '.tmp')
    temporary.write_text(''.join(json.dumps(row, ensure_ascii=False) + '\n' for row in rows))
    temporary.replace(path)


class AtomicJsonl:
    """Publish complete snapshots, avoiding append corruption on shared mounts.

    Keep one immutable record per event as a second recovery source. A malformed
    existing record is an error, never permission to discard subsequent replies.
    """

    def __init__(self, path):
        self.path = Path(path)
        self.rows = []
        if self.path.exists():
            self.rows = [json.loads(line) for line in self.path.read_text().splitlines()]
        self.journal = self.path.with_suffix('.journal')
        self.journal.mkdir(exist_ok=True)

    def append(self, row):
        text = json.dumps(row, ensure_ascii=False) + '\n'
        target = self.journal / f'{len(self.rows):06d}-{uuid4().hex}.json'
        temporary = target.with_suffix('.tmp')
        with temporary.open('w') as stream:
            stream.write(text)
            stream.flush()
            os.fsync(stream.fileno())
        temporary.replace(target)
        self.rows.append(row)
        write_jsonl(self.path, self.rows)

    def close(self):
        pass


def public_of(obs):
    public = {key: value for key, value in obs.items() if key != 'image'}
    public['time'] = round(public['time'], 4)
    return public


def save_frame(output, obs, attempt, index, *, write=True):
    image = obs['image']
    if not isinstance(image, bytes) or not image.startswith(b'\x89PNG\r\n\x1a\n'):
        raise ValueError('Observation must contain PNG bytes')
    name = f'frames/a{attempt:02d}-s{index:04d}.png'
    if write:
        (output / name).parent.mkdir(parents=True, exist_ok=True)
        (output / name).write_bytes(image)
    return public_of(obs), name


def save_decision_frame(output, image):
    """Keep the actual input image even if resume replaces a trajectory frame."""
    name = f'decision-frames/{sha256(image).hexdigest()}.png'
    path = output / name
    if path.exists():
        if path.read_bytes() != image:
            raise ValueError('Recorded decision frame differs from its content hash')
    else:
        path.parent.mkdir(parents=True, exist_ok=True)
        temporary = path.with_suffix('.tmp')
        with temporary.open('wb') as stream:
            stream.write(image)
            stream.flush()
            os.fsync(stream.fileno())
        temporary.replace(path)
    return name


def brief_for(task, clock, interval, budgets, settlement=None):
    return {'task_id': task['id'], 'title': task['meta']['title'],
            'instruction': task['instruction'], 'action_schema': effective_schema(task['schema'], clock),
            'clock': clock, 'interval': interval,
            'step_budget': budgets['step'], 'action_budget': budgets['action'],
            'attempts': task['run']['attempts'],
            'reset_on_failure': task['run']['reset_on_failure'], 'settlement': settlement}


def settle_environment(env, policy):
    """Finish consequences without a model call or a new control action."""
    before = env.call('observe')
    status, ticks = before, 0
    while status['phase'] == 'active' and ticks < round(policy['max_seconds'] / policy['interval']):
        status = env.call('settle', policy['interval'])
        ticks += 1
    obs = env.call('observe')
    report = {**policy, 'intervals': ticks,
              'simulated_seconds': round(obs['time'] - before['time'], 8),
              'phase': obs['phase'], 'limit_reached': obs['phase'] == 'active',
              'busy': obs['busy'], 'pending_action': status['busy']}
    return obs, env.call('snapshot'), report


def prepare_resume(output, config):
    """Check a previous record against this run and cut it back to its last complete step.

    Returns (recorded steps with their snapshots, the previous result) and leaves the
    execution view holding exactly those steps. Later execution events are dropped
    from that view and will be redone live. The independent decision history and its
    immutable input images are preserved; incomplete replies are not recovered.
    """
    stored = json.loads((output / 'config.json').read_text())
    # Old records may carry framework-file hashes. Replay checks actual behavior;
    # keep those historical fields on disk, but compare the real run configuration.
    recorded_config = {key: value for key, value in stored.items() if key != 'runtime'}
    current_config = {key: value for key, value in config.items() if key != 'runtime'}
    if recorded_config != current_config:
        changed = sorted(key for key in set(recorded_config) | set(current_config)
                         if recorded_config.get(key) != current_config.get(key))
        raise ResumeError(f'configuration changed: {changed}')
    previous = json.loads((output / 'result.json').read_text()) if (output / 'result.json').is_file() else None
    events = read_jsonl(output / 'steps.jsonl')
    last = max((index for index, event in enumerate(events) if event['type'] in {'step', 'stopped'}), default=-1)
    kept = events[:last + 1]
    steps = [event for event in kept if event['type'] == 'step']
    states = read_jsonl(output / 'states.jsonl')[:len(steps)]
    if len(states) != len(steps):
        raise ResumeError('state record is shorter than the trajectory')
    if not steps and (read_jsonl(output / 'decisions.jsonl')
                      or any((output / 'decisions.journal').glob('*.json'))):
        raise ResumeError('Recorded decisions have no completed step to replay. Preserve this history '
                          'and choose a new run directory; incomplete decisions are not recovered.')
    write_jsonl(output / 'steps.jsonl', kept)
    write_jsonl(output / 'states.jsonl', states)
    referenced = {event['frame'] for event in kept if event.get('frame')}
    for path in (output / 'frames').glob('*.png') if (output / 'frames').is_dir() else []:
        if f'frames/{path.name}' not in referenced:
            path.unlink()
    for name in ('result.json', 'video.mp4'):
        (output / name).unlink(missing_ok=True)
    return [{**step, 'state': state['snapshot']} for step, state in zip(steps, states)], previous


def normalized(value):
    return json.loads(json.dumps(value, ensure_ascii=False))


def replay_difference(recorded, step, snapshot):
    """Which parts of a replayed step differ from the record (empty list = identical)."""
    differ = [key for key in ('requested', 'results', 'stopped', 'invalid', 'observation')
              if normalized(step[key]) != recorded[key]]
    return differ + (['task state'] if normalized(snapshot) != recorded['state'] else [])


def run_trial(host, task, output, agent, *, seed=7, clock=None, interval=None, step_budget=None,
              action_budget=None, attempts=None, reset_on_failure=None, retries=3, backoff=2.0,
              model=None, label=None, resume=False):
    """step = one observation + one agent reply (1..k actions); action = one executed action.
    Either budget may be unlimited (None); the trial stops at whichever limit is reached first.
    With resume=True an existing record in `output` is replayed and continued (see module doc)."""
    output = Path(output)
    rules = task['run']
    clock = clock or rules['clock']
    interval = interval if interval is not None else rules['interval']
    budgets = normalize_budgets({'step_budget': rules['step_budget'], 'action_budget': rules['action_budget']}
                                if step_budget is None and action_budget is None else
                                {'step_budget': step_budget, 'action_budget': action_budget})
    attempts = attempts or rules['attempts']
    shared = rules['reset_on_failure'] if reset_on_failure is None else reset_on_failure
    settlement = settlement_policy(rules)
    if clock not in rules['clocks']:
        raise ValueError(f'Clock {clock} is not declared by this task')
    validator = Draft202012Validator(effective_schema(task['schema'], clock))
    agent_identity = dict(agent.identity())
    if label is not None:
        agent_identity['label'] = label
    config = normalized({
        'task': {'id': task['id'], 'version': task['meta']['version'], 'hash': task['hash'],
                 'dimension': task['meta']['dimension'], 'ability': task['meta']['ability']},
        'agent': agent_identity,
        'model': model.identity() if model is not None else None,
        'seed': seed, 'clock': clock, 'interval': interval,
        'step_budget': budgets['step'], 'action_budget': budgets['action'],
        'attempts': attempts, 'reset_on_failure': shared, 'settlement': settlement})

    pending, previous = deque(), None
    if resume and (output / 'config.json').is_file():
        # Preserve the setup/history of a legacy interrupted trial. Its outcome
        # can still be settled under the new policy, recorded in result.json.
        if 'settlement' not in json.loads((output / 'config.json').read_text()):
            config.pop('settlement')
        if not callable(getattr(agent, 'replay', None)):
            raise ResumeError('this agent cannot rebuild its state from a recorded trajectory')
        recorded, previous = prepare_resume(output, config)
        pending = deque(recorded)
    if not pending:  # fresh trial (nothing worth replaying counts as fresh)
        if resume and output.exists():
            shutil.rmtree(output)
        output.mkdir(parents=True, exist_ok=False)
        write_json(output / 'config.json', config)
    replayed = len(pending)
    replaying = replayed > 0
    events = AtomicJsonl(output / 'steps.jsonl')
    states = AtomicJsonl(output / 'states.jsonl')
    decisions = AtomicJsonl(output / 'decisions.jsonl')

    def emit(event):
        if not replaying:  # replayed events are already on disk
            events.append(event)

    def left(limit, used_before, used_now):
        if limit is None:
            return None
        return limit - used_before - used_now if shared else limit - used_now

    usage, spent_steps, spent_actions, attempt, scene_attempt = {}, 0, 0, 0, 0
    steps = actions_done = 0
    status, termination, per_attempt, last_result = 'failed', None, [], None
    detail, settlements = None, []
    recorded_settlements = {e['attempt']: e for e in events.rows if e['type'] == 'settlement'}
    recorded_stops = {(e['attempt'], e['step']) for e in events.rows if e['type'] == 'stopped'}
    try:
        with host.environment(task['id'], clock=clock, interval=interval) as env:
            brief = brief_for(task, clock, interval, budgets, config.get('settlement'))
            agent.start(brief, seed, env if isinstance(agent, OracleAgent) else None)
            artifacts = agent.artifacts() if callable(getattr(agent, 'artifacts', None)) else {}
            for name, text in artifacts.items():  # e.g. prompt.txt: exactly what the model is told
                if '/' not in name and name.endswith('.txt'):
                    (output / name).write_text(text)
            while True:
                if any(v is not None and v <= 0 for v in (left(budgets['step'], spent_steps, 0),
                                                          left(budgets['action'], spent_actions, 0))):
                    termination = termination or 'budget_exhausted'
                    break
                if not shared and attempt >= attempts:
                    termination = termination or 'attempts_exhausted'
                    break
                attempt += 1
                scene_attempt += 1
                steps, actions_done, streak, last_result = 0, 0, 0, None
                obs = env.call('reset', seed)
                agent.begin_attempt(attempt)
                public, frame = save_frame(output, obs, attempt, 0, write=not replaying)
                emit({'type': 'reset', 'attempt': attempt, 'observation': public, 'frame': frame})
                while True:
                    if obs['phase'] != 'active':
                        status, termination = obs['phase'], obs['phase']
                        break
                    steps_left = left(budgets['step'], spent_steps, steps)
                    actions_left = left(budgets['action'], spent_actions, actions_done)
                    if (steps_left is not None and steps_left <= 0) or (actions_left is not None and actions_left <= 0):
                        termination, status = 'budget_exhausted', 'failed'
                        break
                    context = {'attempt': attempt, 'step': steps + 1, 'steps_left': steps_left,
                               'scene_attempt': scene_attempt, 'total_step': spent_steps + steps + 1,
                               'actions_left': actions_left, 'last_result': last_result,
                               'decision': steps + 1}  # `decision` kept for reference solve.js
                    record = None
                    replayed_stop = (attempt, steps + 1) in recorded_stops
                    if replayed_stop:
                        recorded_stops.remove((attempt, steps + 1))
                        decision = Decision(stop=True)
                    elif pending:
                        record = pending.popleft()
                        if (record['attempt'], record['step']) != (attempt, steps + 1):
                            raise ResumeError(f"replay diverged: expected attempt {record['attempt']} "
                                              f"step {record['step']}, reached attempt {attempt} step {steps + 1}")
                        seen = dict(obs, image=(output / frame).read_bytes())  # the image the model saw
                        decision = agent.replay(seen, deepcopy(context), record)
                    else:
                        decision, error = None, None
                        for tries in range(retries + 1):
                            try:
                                decision = agent.act(deepcopy(obs), deepcopy(context))
                                break
                            except ModelError as failure:
                                emit({'type': 'technical_error', 'attempt': attempt, 'step': steps + 1,
                                      **failure.as_dict(), 'retry': tries < retries})
                                if not failure.retryable or failure.fatal or tries == retries:
                                    error = failure
                                    break
                                sleep(backoff * (2 ** tries))
                        if error is not None:
                            raise error
                    if not isinstance(decision, Decision):
                        raise TypeError('agent.act() must return a Decision')
                    if record is None and not replayed_stop:
                        # Commit the returned reply before stop/validation/execution can fail.
                        # Replay does not fabricate or duplicate a historical live decision.
                        decisions.append({
                            'type': 'decision', 'id': uuid4().hex,
                            'attempt': attempt, 'step': steps + 1, 'context': deepcopy(context),
                            'frame': save_decision_frame(output, obs['image']), 'source_frame': frame,
                            'management': management_for(brief, context) if isinstance(agent, ChatAgent) else None,
                            'decision': asdict(decision),
                        })
                    for key, value in (decision.usage or {}).items():
                        if type(value) in {int, float}:
                            usage[key] = usage.get(key, 0) + value
                    if decision.stop:
                        termination, status = 'agent_stopped', 'failed'
                        if not replayed_stop:
                            emit({'type': 'stopped', 'attempt': attempt, 'step': steps + 1})
                        break
                    steps += 1
                    actions = (decision.actions if decision.actions is not None
                               else [decision.action] if decision.action is not None else None)
                    batch, stopped, invalid, error_text = [], None, not actions, None
                    if clock == 'fixed' and actions and len(actions) != 1:
                        invalid = True
                        error_text = 'fixed clock requires exactly one action per reply'
                    if invalid:  # unparseable reply / wrong action count: a step with no action
                        error_text = error_text or decision.error or 'no usable action'
                        stopped = f'invalid reply: {error_text}'
                    for index, action in enumerate(actions if not invalid else []):
                        if index and obs['phase'] != 'active':
                            stopped = f"task ended ({obs['phase']})"
                            break
                        remaining_actions = left(budgets['action'], spent_actions, actions_done)
                        if remaining_actions is not None and remaining_actions <= 0:
                            stopped = 'action budget exhausted'
                            break
                        actions_done += 1
                        if validator.is_valid(action):
                            result = env.call('act', action)
                        else:
                            result = {'accepted': False, 'error': 'schema mismatch'}
                        obs = env.call('observe')
                        public, frame = save_frame(output, obs, attempt, actions_done, write=not replaying)
                        agent.after_step(decision, result, obs)
                        emit({'type': 'action', 'attempt': attempt, 'step': steps, 'action_index': actions_done,
                              'index_in_step': index + 1, 'actions_in_step': len(actions),
                              'action': action, 'result': result, 'observation': public, 'frame': frame})
                        batch.append({'action': action, **result})
                        if action == RESET_ACTION and result['accepted']:
                            scene_attempt += 1
                            # The host already rebuilt the scene. Stay in this attempt so neither
                            # shared nor per-attempt budgets replenish; replay this action once.
                            stopped = 'scene reset; remaining actions skipped'
                            break
                        if not result['accepted'] and index < len(actions) - 1:
                            stopped = f'action {index + 1} was rejected'
                            break
                    last_result = {'executed': len(batch), 'requested': len(actions or []),
                                   'results': batch, 'stopped': stopped}
                    step = {'type': 'step', 'attempt': attempt, 'step': steps, 'requested': actions or [],
                            'results': batch, 'stopped': stopped, 'invalid': invalid, 'error': error_text,
                            'observation': public_of(obs), 'frame': frame, 'note': decision.note,
                            'reply': decision.reply, 'raw': decision.raw, 'usage': decision.usage}
                    snapshot = env.call('snapshot')
                    if record is not None:
                        differ = replay_difference(record, step, snapshot)
                        if differ:
                            raise ResumeError(f'Replay differs at step {steps}: {differ}')
                    else:
                        emit(step)
                        states.append({'attempt': attempt, 'step': steps, 'snapshot': snapshot})
                    if replaying and not pending:
                        replaying = False
                        emit({'type': 'resumed', 'attempt': attempt, 'after_step': steps,
                              'replayed_steps': replayed,
                              'previous': (previous or {}).get('detail')})
                    streak = streak + 1 if invalid else 0
                    if streak >= 10:
                        termination, status = 'format_failure', 'failed'
                        break
                if termination in {'budget_exhausted', 'agent_stopped', 'format_failure'} and obs['phase'] == 'active':
                    obs, snapshot, settled = settle_environment(env, settlement)
                    settled.update(attempt=attempt, after_step=steps, trigger=termination)
                    settle_frame = f'frames/a{attempt:02d}-settled.png'
                    event = {'type': 'settlement', **settled, 'observation': public_of(obs),
                             'snapshot': snapshot, 'frame': settle_frame}
                    if replaying:
                        if normalized(event) != recorded_settlements.get(attempt):
                            raise ResumeError(f'Settlement replay differs at attempt {attempt}')
                    else:
                        (output / settle_frame).write_bytes(obs['image'])
                        emit(event)
                    settlements.append(settled)
                    if obs['phase'] != 'active':
                        status, termination = obs['phase'], obs['phase']
                    elif settled['pending_action']:
                        status, termination = 'environment_error', 'settlement_timeout'
                        detail = 'Outcome horizon ended with an unfinished action; review the task settlement_seconds.'
                per_attempt.append({'attempt': attempt, 'steps': steps, 'actions': actions_done,
                                    'phase': obs['phase'], 'termination': termination})
                spent_steps += steps
                spent_actions += actions_done
                steps = actions_done = 0
                if status == 'success':
                    break
                if status == 'environment_error':
                    break
                if shared and obs['phase'] == 'failed':
                    continue
                if not shared and attempt < attempts:
                    continue
                break
    except ModelError as failure:
        status, termination, detail = 'technical_failure', 'aborted', f'ModelError: {failure}'
    finally:
        events.close()
        states.close()
        decisions.close()
    if steps or actions_done:  # an interrupted attempt still spent what it spent
        per_attempt.append({'attempt': attempt, 'steps': steps, 'actions': actions_done,
                            'phase': 'aborted', 'termination': termination})
    result = {'status': status, 'success': status == 'success', 'termination': termination,
              'steps': sum(a['steps'] for a in per_attempt),
              'actions': sum(a['actions'] for a in per_attempt),
              'attempts': per_attempt, 'usage': usage}
    if replayed:
        result['resumed_after_steps'] = replayed
    if detail:
        result['detail'] = detail
    if settlements:
        result['settlement'] = settlements
    write_json(output / 'result.json', result)
    return result
