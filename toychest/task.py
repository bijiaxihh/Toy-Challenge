"""Task packages: discovery, loading, validation and content hashing."""

from hashlib import sha256
import json
import math
import os
import tomllib
from pathlib import Path

from jsonschema import Draft202012Validator

REQUIRED = ('task.toml', 'instruction.md', 'env/task.js', 'env/actions.schema.json')
CLOCKS = {'action', 'fixed', 'realtime'}
CAPABILITIES = {'perception', 'control', 'exploration', 'induction'}


def settlement_policy(run):
    """A bounded, published outcome horizon, separate from the decision budget."""
    seconds = run.get('settlement_seconds', 30.0)
    if (type(seconds) not in {int, float} or not math.isfinite(seconds)
            or seconds <= 0 or abs(seconds / .25 - round(seconds / .25)) > 1e-8):
        raise ValueError('settlement_seconds must be a positive multiple of 0.25 seconds')
    return {'protocol': 'passive-settlement-v1', 'interval': .25, 'max_seconds': seconds}


def legacy_wait_action(schema):
    """Resolve the declared idle wait for old action-clock integrators."""
    validator = Draft202012Validator(schema)
    for action in ({'action': 'wait', 'duration': .25}, {'action': 'wait', 'seconds': .25},
                   {'action': 'wait'}):
        if validator.is_valid(action):
            return action
    return None


def normalize_budgets(values):
    """step_budget = observations (model replies); action_budget = executed actions.

    Each may be omitted or -1 (unlimited); at least one must be a positive integer.
    Returns {'step': int|None, 'action': int|None} with None meaning unlimited.
    """
    budgets = {}
    for name in ('step', 'action'):
        value = values.get(f'{name}_budget', -1)
        if value == -1 or value is None:
            budgets[name] = None
        elif type(value) is int and value >= 1:
            budgets[name] = value
        else:
            raise ValueError(f'{name}_budget must be a positive integer or -1 (unlimited)')
    if budgets['step'] is None and budgets['action'] is None:
        raise ValueError('Set step_budget or action_budget (at least one must be a positive integer)')
    return budgets


def discover(tasks_root):
    return sorted(task_directories(tasks_root))


def _relative_task_path(value):
    if not isinstance(value, str) or not value or value.startswith('/'):
        raise ValueError('Task path must be a nonempty relative path')
    if any(not part or part.startswith(('.', '_')) for part in value.split('/')):
        raise ValueError('Task ID must not start with "_" or "."')
    return value


def task_directories(tasks_root):
    """Read stable IDs from the packages themselves, including renamed directories."""
    root = Path(tasks_root).resolve()
    records = {}
    for directory, children, files in os.walk(root):
        children[:] = sorted(name for name in children if not name.startswith(('.', '_')))
        if 'task.toml' not in files:
            continue
        # A package's assets and tests do not contain other task packages.
        children.clear()
        source = Path(directory) / 'task.toml'
        relative = source.parent.relative_to(root)
        if not source.resolve().is_relative_to(root):
            raise ValueError('Task path escapes the tasks directory')
        identifier = tomllib.loads(source.read_text()).get('task', {}).get('id')
        _relative_task_path(identifier)
        if identifier in records:
            raise ValueError(f'Duplicate task identity: {identifier}')
        records[identifier] = relative.as_posix()
    if any(directory in records and directory != identifier
           for identifier, directory in records.items()):
        raise ValueError('Task directory conflicts with another task identity')
    return records


def canonical_task_id(tasks_root, task_id):
    _relative_task_path(task_id)
    return next((identity for identity, directory in task_directories(tasks_root).items()
                 if directory == task_id), task_id)


def task_path(tasks_root, task_id):
    root = Path(tasks_root).resolve()
    _relative_task_path(task_id)
    path = (root / task_directories(root).get(task_id, task_id)).resolve()
    if not path.is_relative_to(root) or path == root:
        raise ValueError('Task path escapes the tasks directory')
    return path


def task_asset_path(tasks_root, relative):
    """Resolve old asset URLs as well as the current directory URLs."""
    _relative_task_path(relative)
    root = Path(tasks_root).resolve()
    for task_id, directory in sorted(task_directories(root).items(),
                                     key=lambda pair: len(pair[0]), reverse=True):
        if relative == task_id or relative.startswith(task_id + '/'):
            relative = directory + relative[len(task_id):]
            break
    path = (root / relative).resolve()
    if not path.is_relative_to(root) or path == root:
        raise ValueError('Task path escapes the tasks directory')
    return path


def package_hash(root):
    digest = sha256()
    for path in sorted(root.rglob('*'), key=lambda p: p.relative_to(root).as_posix()):
        relative = path.relative_to(root)
        if any(part.startswith('.') or part == '__pycache__' for part in relative.parts):
            continue
        if path.is_file():
            digest.update(relative.as_posix().encode() + b'\0' + path.read_bytes() + b'\0')
    return digest.hexdigest()


def load(tasks_root, task_id):
    task_id = canonical_task_id(tasks_root, task_id)
    path = task_path(tasks_root, task_id)
    for name in REQUIRED:
        if not (path / name).is_file():
            raise ValueError(f'Missing required file: {name}')
    config = tomllib.loads((path / 'task.toml').read_text())
    meta, run = config['task'], config['run']
    for key in ('id', 'version', 'dimension', 'ability'):
        if not isinstance(meta.get(key), str) or not meta[key].strip():
            raise ValueError(f'[task] requires {key}')
    if meta['id'] != task_id:
        raise ValueError('task.id does not match the requested task')
    if 'clock' not in run:
        raise ValueError('[run] requires clock')
    budgets = normalize_budgets(run)
    run['step_budget'], run['action_budget'] = budgets['step'], budgets['action']
    run.setdefault('clocks', [run['clock']])
    run.setdefault('interval', 0.1)
    run.setdefault('attempts', 1)
    run.setdefault('reset_on_failure', False)
    settlement_policy(run)
    if run['clock'] not in run['clocks'] or any(c not in CLOCKS for c in run['clocks']):
        raise ValueError('Default clock must be included in supported clocks')
    if type(run['attempts']) is not int or run['attempts'] < 1:
        raise ValueError('attempts must be a positive integer')
    if type(run['reset_on_failure']) is not bool:
        raise ValueError('reset_on_failure must be boolean')
    if type(run['interval']) not in {int, float} or not math.isfinite(run['interval']) or run['interval'] <= 0:
        raise ValueError('interval must be a positive finite number')
    schema = json.loads((path / 'env/actions.schema.json').read_text())
    Draft202012Validator.check_schema(schema)
    meta = {'title': task_id, **meta}
    return {'id': task_id, 'path': path, 'meta': meta, 'run': run, 'schema': schema,
            'instruction': (path / 'instruction.md').read_text(),
            'solution': (path / 'solution/solve.js').is_file(),
            'hash': package_hash(path)}


def display_meta(task):
    """Explicit capability labels take precedence over legacy directory labels."""
    parts = task['path'].name.split('-', 2)
    meta = dict(task['meta'])
    if meta['ability'] not in CAPABILITIES and len(parts) == 3 and parts[0] == 'spatial' and parts[1] in {
            'alignment', 'avoidance', 'trajectory', 'support'}:
        meta['ability'] = parts[1]
    return meta
