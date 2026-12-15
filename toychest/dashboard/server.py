"""Dashboard: every task under tasks/, its trials from runs/<run>/<task>/<trial>/, and play by hand."""

from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from functools import lru_cache
import json
import os
from pathlib import Path
from urllib.parse import parse_qs, quote, unquote, urlencode, urlsplit

import mimetypes
from jsonschema import Draft202012Validator
from ..agent import OBSERVATION_PROTOCOL
from ..runner import effective_schema
from ..task import display_meta, load, task_asset_path, task_directories
from .preview import PreviewCache

HERE = Path(__file__).resolve().parent
TYPES = {'.png': 'image/png', '.mp4': 'video/mp4'}
RESCORE_REVIEW = Draft202012Validator({
    'type': 'object',
    'required': ['disposition', 'status', 'note', 'scoring_task_hash',
                 'scoring_task_version', 'evidence'],
    'properties': {
        'disposition': {'const': 'rescore'},
        'status': {'enum': ['success', 'failed']},
        'completed_step': {'type': 'integer', 'minimum': 1},
        'note': {'type': 'string', 'pattern': r'\S'},
        'scoring_task_hash': {'type': 'string', 'minLength': 64, 'maxLength': 64,
                              'pattern': '^[0-9a-f]{64}$'},
        'scoring_task_version': {'type': 'string', 'pattern': r'\S'},
        'evidence': {'type': 'array', 'minItems': 1,
                     'items': {'type': 'string', 'pattern': r'\S'}},
    },
    'additionalProperties': False,
})


@lru_cache(maxsize=128)
def _unchanged_task(tasks_root, task_id, signature):
    """Reuse package bytes/hash until a file changes; no persistent registry."""
    return load(tasks_root, task_id)


def _load_task(tasks_root, task_id, directory):
    path = Path(tasks_root) / directory
    signature = []
    for folder, children, names in os.walk(path):
        children[:] = sorted(n for n in children if not n.startswith('.') and n != '__pycache__')
        for name in sorted(n for n in names if not n.startswith('.')):
            source = Path(folder) / name
            stat = source.stat()
            signature.append((source.relative_to(path).as_posix(), stat.st_size,
                              stat.st_mtime_ns, stat.st_ctime_ns))
    return _unchanged_task(str(Path(tasks_root).resolve()), task_id, (directory, tuple(signature)))


def _read(path):
    try:
        return json.loads(path.read_text())
    except (OSError, ValueError):
        return None


def _reviewed_status(result, review):
    """Apply a review sidecar without rewriting the recorded result or trajectory."""
    recorded = result.get('status', 'running') if isinstance(result, dict) else 'running'
    status, applied, error = recorded, False, None
    if review is not None:
        if isinstance(review, dict) and review.get('disposition') == 'exclude':
            status, applied = 'excluded', True
        elif isinstance(review, dict) and review.get('disposition') == 'rescore':
            errors = list(RESCORE_REVIEW.iter_errors(review))
            completed = review.get('completed_step')
            submitted = result.get('steps') if isinstance(result, dict) else None
            if errors:
                error = '复核记录字段无效：' + '; '.join(e.message for e in errors)
            elif completed is not None and (type(completed) is not int
                                            or type(submitted) is not int
                                            or completed > submitted):
                error = '复核完成轮数须为正整数，且不能超过原记录已提交的轮数。'
            elif recorded == 'technical_failure':
                if review['status'] == 'success' and completed is not None:
                    status, applied = 'success', True
                else:
                    error = '技术中断记录只允许复核为此前已成功，须提供 completed_step。'
            elif recorded not in {'success', 'failed'}:
                error = '只有已完成且原成绩为 success 或 failed 的记录才能复核修正。'
            elif completed is not None and review['status'] != 'success':
                error = 'completed_step 只用于记录复核确认的成功轮数。'
            else:
                status, applied = review['status'], True
        else:
            error = '复核记录须指定 exclude 或 rescore。'
    return {'status': status, 'recorded_status': recorded, 'review': review,
            'review_applied': applied, 'review_error': error,
            'rescored': applied and review.get('disposition') == 'rescore'}


def list_jobs(runs_root, directories=None):
    """runs/<job>/<task>/<trial>/config.json -> nested summary for the sidebar."""
    grouped = {}
    for task_id, trials in _trials(runs_root, directories).items():
        for trial in trials:
            job = grouped.setdefault(trial['run'], {'name': trial['run'], 'tasks': {}, 'mtime': 0})
            job['tasks'].setdefault(task_id, []).append(trial)
            job['mtime'] = max(job['mtime'], trial['mtime'])
    jobs = list(grouped.values())
    jobs.sort(key=lambda job: job['mtime'], reverse=True)
    return jobs


def _trials(runs_root, directories=None):
    """task id -> every trial recorded anywhere under runs/<run>/<task>/<trial>/."""
    trials = {}
    # Jobs use task_id.replace('/', '.'). Also accept the package directory name
    # after a rename, but validate the recorded identity before reading results.
    slugs = ({value.replace('/', '.') for pair in directories.items() for value in pair}
             if directories is not None else None)
    config_paths = []
    for job in runs_root.iterdir() if runs_root.is_dir() else []:
        if not job.is_dir() or job.name.startswith('.'):
            continue
        for folder in job.iterdir():
            if (slugs is None or folder.name in slugs) and folder.is_dir():
                config_paths.extend(folder.glob('*/config.json'))
    for config_path in config_paths:
        config = _read(config_path)
        if not config or (directories is not None and config['task']['id'] not in directories):
            continue
        trial_dir = config_path.parent
        result = _read(trial_dir / 'result.json')
        review = _read(trial_dir / 'review.json')
        # The initial observation has a standard name. Do not enumerate every
        # video frame or load video timelines just to draw a task card.
        thumb = trial_dir / 'frames/a01-s0000.png'
        if not thumb.is_file():
            thumb = next((trial_dir / 'frames').glob('*.png'), None)
        trials.setdefault(config['task']['id'], []).append({
            'path': trial_dir.relative_to(runs_root).as_posix(),
            'run': trial_dir.parent.parent.name, 'hash': config['task'].get('hash'),
            'version': config['task'].get('version'),
            'agent': config['agent']['label'], 'seed': config['seed'],
            'kind': recorded_trial_kind(config['agent']),
            'observation_protocol': config['agent'].get('observation_protocol', 'image-with-feedback-v1'),
            **_reviewed_status(result, review),
            'steps': result.get('steps') if result else None,
            'actions': result.get('actions') if result else None,
            'video': (trial_dir / 'video.mp4').is_file(),
            'thumb': thumb.relative_to(runs_root).as_posix() if thumb else None,
            'mtime': config_path.stat().st_mtime})
    return trials


def trial_kind(label):
    return 'oracle' if label == 'oracle' else 'negative' if label.startswith('negative-') else 'human' if label == 'human' else 'model'


def recorded_trial_kind(agent):
    if agent.get('model') is not None:
        return 'model'
    kind = trial_kind(agent['label'])
    # Fixed action probes can have descriptive labels. They are not model trials.
    # Older records omitted the model field, so preserve their label fallback.
    if kind == 'model' and 'model' in agent and agent['model'] is None:
        return 'diagnostic'
    return kind


def summarize_trials(trials):
    """Latest valid score per agent/seed; a newer interruption keeps that score."""
    chosen, valid = {}, {}
    for trial in sorted(trials, key=lambda t: (t['mtime'], t['path']), reverse=True):
        key = trial['agent'], trial['seed']
        chosen.setdefault(key, trial)
        if trial['status'] in {'success', 'failed'}:
            valid.setdefault(key, trial)
    stats = {}
    for key, trial in chosen.items():
        row = stats.setdefault(trial['agent'], {'success': 0, 'n': 0, 'errors': 0, 'running': 0})
        if key in valid:
            row['n'] += 1
            row['success'] += valid[key]['status'] == 'success'
            if valid[key].get('rescored'):
                row['rescored'] = row.get('rescored', 0) + 1
        status = trial['status']
        if status == 'running':
            row['running'] += 1
        elif status not in {'success', 'failed'}:
            row['errors'] += 1
    return stats


def _entry(tasks_root, task_id, found, directory):
    try:
        task = _load_task(tasks_root, task_id, directory)
        entry = {'id': task_id, 'meta': display_meta(task), 'run': task['run'], 'hash': task['hash'],
                 'instruction': task['instruction'], 'schema': effective_schema(task['schema'], task['run']['clock']),
                 'task_schema': task['schema'], 'available': True, 'error': None}
    except Exception as error:  # a broken package still shows up, with its error
        entry = {'id': task_id, 'meta': {'title': task_id}, 'run': {}, 'hash': None,
                 'instruction': '', 'available': False, 'error': str(error)}
    found = sorted(found, key=lambda t: (t['mtime'], t['path']), reverse=True)
    for trial in found:
        matches = entry['hash'] is not None and trial['hash'] == entry['hash']
        trial['protocol_current'] = (trial['kind'] != 'model'
                                     or trial['observation_protocol'] == OBSERVATION_PROTOCOL)
        trial['current'] = entry['available'] and matches and trial['protocol_current']
    current = [t for t in found if t['current']]
    entry['stats'] = summarize_trials(found)
    pool = [t for t in current if t['kind'] == 'oracle'] + current + found
    entry['thumb'] = next((t['thumb'] for t in pool if t['thumb']), None)
    entry['preview_url'] = ('/api/preview?' + urlencode({'id': task_id, 'hash': entry['hash']})
                            if entry['hash'] else None)
    thumbnail = entry['thumb']
    entry['thumb_url'] = ('/media/' + quote(thumbnail, safe='/') if thumbnail
                          else entry['preview_url'])
    entry['preview_kind'] = 'trial' if thumbnail else 'initial'
    entry['trials'] = found
    return entry


def list_tasks(tasks_root, runs_root):
    """Every task under tasks/, each with its trials found anywhere under runs/."""
    directories = task_directories(tasks_root)
    trials = _trials(runs_root, directories)
    entries = []
    for task_id in sorted(directories):
        entry = _entry(tasks_root, task_id, trials.get(task_id, []), directories[task_id])
        found = entry.pop('trials')
        # The overview needs counts and the latest valid score per job/model/seed,
        # not task instructions, schemas or every historical run. Full records
        # remain available from /api/task and /api/trial.
        latest, valid = {}, {}
        for trial in found:
            key = trial['run'], trial['agent'], trial['seed']
            latest.setdefault(key, trial)
            if trial['status'] in {'success', 'failed'}:
                valid.setdefault(key, trial)
        selected = {trial['path']: trial for trial in [*latest.values(), *valid.values()]}
        columns = ('path', 'run', 'agent', 'seed', 'kind', 'status', 'recorded_status',
                   'rescored', 'mtime')
        entry['results'] = [{key: trial[key] for key in columns} for trial in selected.values()]
        entry['jobs'] = sorted({trial['run'] for trial in found})
        entry['trial_count'] = len(found)
        for key in ('instruction', 'schema', 'task_schema', 'thumb'):
            entry.pop(key, None)
        entries.append(entry)
    return entries


def task_detail(tasks_root, runs_root, task_id):
    directories = task_directories(tasks_root)
    task_id = next((identity for identity, directory in directories.items() if directory == task_id), task_id)
    if task_id not in directories:
        return None
    trials = _trials(runs_root, {task_id: directories[task_id]})
    return _entry(tasks_root, task_id, trials.get(task_id, []), directories[task_id])


def read_trial(runs_root, relative):
    directory = (runs_root / relative).resolve()
    if not directory.is_relative_to(runs_root) or not (directory / 'config.json').is_file():
        return None
    events = []
    if (directory / 'steps.jsonl').is_file():
        for line in (directory / 'steps.jsonl').read_text().splitlines():
            try:
                event = json.loads(line)
            except ValueError:
                continue
            event.pop('raw', None)
            reply = event.pop('reply', None)
            if reply:
                event['reply_text'] = reply.get('text')
            events.append(event)
    result, review = _read(directory / 'result.json'), _read(directory / 'review.json')
    return {'path': relative, 'config': _read(directory / 'config.json'),
            'result': result, 'events': events, **_reviewed_status(result, review),
            'video': (directory / 'video.mp4').is_file(),
            'video_meta': _read(directory / 'video.json'),
            'review_video': (directory / 'review-video.mp4').is_file(),
            'settlement': _read(directory / 'settlement.json'),
            'video_error': _read(directory / 'video-error.json')}


def build_server(tasks_root, runs_root, port=8765):
    tasks_root, runs_root = Path(tasks_root).resolve(), Path(runs_root).resolve()
    previews = PreviewCache(runs_root)

    class Handler(BaseHTTPRequestHandler):
        def log_message(self, *_):
            pass

        def send(self, status, body, content_type='application/json', headers=()):
            data = body if isinstance(body, bytes) else json.dumps(body, ensure_ascii=False).encode()
            self.send_response(status)
            self.send_header('Content-Type', content_type)
            self.send_header('Content-Length', str(len(data)))
            self.send_header('Cache-Control', 'no-store')
            for name, value in headers:
                self.send_header(name, value)
            self.end_headers()
            self.wfile.write(data)

        def send_media(self, relative):
            target = (runs_root / relative).resolve()
            if (not target.is_relative_to(runs_root) or target.suffix not in TYPES
                    or not target.is_file()):
                return self.send(404, {'error': 'not found'})
            size = target.stat().st_size
            spec = self.headers.get('Range', '')
            if spec.startswith('bytes='):  # lets the browser seek inside the video
                try:
                    first, _, last = spec[6:].partition('-')
                    start = int(first) if first else max(0, size - int(last))
                    end = min(int(last), size - 1) if first and last else size - 1
                    if not 0 <= start <= end < size:
                        raise ValueError('invalid byte range')
                except ValueError:
                    return self.send(416, b'', headers=[('Content-Range', f'bytes */{size}')])
                with target.open('rb') as stream:
                    stream.seek(start)
                    data = stream.read(end - start + 1)
                return self.send(206, data, TYPES[target.suffix],
                                 [('Accept-Ranges', 'bytes'),
                                  ('Content-Range', f'bytes {start}-{end}/{size}')])
            self.send(200, target.read_bytes(), TYPES[target.suffix], [('Accept-Ranges', 'bytes')])

        def do_GET(self):
            url = urlsplit(self.path)
            path, query = unquote(url.path), parse_qs(url.query)
            pages = {'/': 'home.html', '/task': 'task.html', '/play': 'play.html'}
            if path in pages:
                return self.send(200, (HERE / pages[path]).read_bytes(), 'text/html; charset=utf-8')
            if path.startswith('/shell/') or path.startswith('/tasks/'):
                prefix, relative = path.strip('/').split('/', 1)
                root = HERE if prefix == 'shell' else tasks_root
                try:
                    target = (task_asset_path(root, relative) if prefix == 'tasks'
                              else (root / relative).resolve())
                except ValueError:
                    return self.send(404, {'error': 'not found'})
                if (any(p.startswith('.') for p in Path(relative).parts)
                        or not target.is_relative_to(root) or not target.is_file()):
                    return self.send(404, {'error': 'not found'})
                return self.send(200, target.read_bytes(), mimetypes.guess_type(target.name)[0] or 'application/octet-stream')
            if path == '/api/models':
                recorded = {t['agent'] for group in _trials(runs_root, task_directories(tasks_root)).values() for t in group
                            if t['kind'] == 'model'}
                return self.send(200, sorted(recorded))
            if path == '/api/preview':
                task_id = query.get('id', [''])[0]
                try:
                    directories = task_directories(tasks_root)
                    task_id = next((key for key, value in directories.items() if value == task_id), task_id)
                    task = _load_task(tasks_root, task_id, directories[task_id])
                except (OSError, ValueError, KeyError):
                    return self.send(404, {'error': 'Task preview unavailable'})
                if query.get('hash', [task['hash']])[0] != task['hash']:
                    return self.send(409, {'error': 'Task changed; refresh the page'})
                try:
                    data = previews.get(tasks_root, task)
                except Exception as error:
                    return self.send(503, {'error': 'Initial preview failed', 'detail': str(error)})
                return self.send(200, data, 'image/png')
            if path == '/ui.css':
                return self.send(200, (HERE / 'ui.css').read_bytes(), 'text/css; charset=utf-8')
            if path == '/api/task':
                task = task_detail(tasks_root, runs_root, query.get('id', [''])[0])
                return self.send(200, task) if task else self.send(404, {'error': 'not found'})
            if path == '/api/tasks':
                return self.send(200, list_tasks(tasks_root, runs_root))
            if path == '/api/jobs':
                return self.send(200, list_jobs(runs_root, task_directories(tasks_root)))
            if path == '/api/trial':
                trial = read_trial(runs_root, query.get('path', [''])[0])
                return self.send(200, trial) if trial else self.send(404, {'error': 'not found'})
            if path.startswith('/media/'):
                return self.send_media(path[len('/media/'):])
            self.send(404, {'error': 'not found'})

        def do_POST(self):
            try:
                data = json.loads(self.rfile.read(int(self.headers.get('Content-Length', '0'))) or b'{}')
                if urlsplit(self.path).path == '/api/validate':
                    task = load(tasks_root, data.get('task', ''))
                    errors = list(Draft202012Validator(effective_schema(task['schema'], task['run']['clock']))
                                  .iter_errors(data.get('action')))
                    return self.send(200, {'accepted': not errors,
                                           'error': errors[0].message if errors else None})
            except (ValueError, KeyError) as error:
                return self.send(400, {'error': str(error)})
            self.send(409, {'error': 'Play runs locally in the browser; no server session is created'})

    return ThreadingHTTPServer(('127.0.0.1', port), Handler)


def serve(tasks_root, runs_root, port=8765):
    server = build_server(tasks_root, runs_root, port)
    print(f'Dashboard: http://localhost:{server.server_port}/  (Ctrl-C to stop)', flush=True)
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        pass
    finally:
        server.server_close()
