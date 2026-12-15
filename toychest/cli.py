"""Command line: list / new / check / job / serve."""

import argparse
import json
import shutil
import sys
import tempfile
from pathlib import Path

import yaml

from .job import run_job, task_slug
from .task import CAPABILITIES, discover, display_meta, load

ROOT = Path(__file__).resolve().parents[1]
TASKS = ROOT / 'tasks'
RUNS = ROOT / 'runs'
MODELS = ROOT / 'configs/models.yaml'


def cmd_list(args):
    for task_id in discover(args.tasks):
        task = load(args.tasks, task_id)
        meta = display_meta(task)
        ability = meta['ability'] if meta['ability'] in CAPABILITIES else 'unclassified'
        print(f"{task_id}\t{ability}"
              f"\t{task['meta']['title']}")


def cmd_new(args):
    destination = Path(args.tasks) / args.task_id
    if destination.exists():
        raise SystemExit(f'Already exists: {destination}')
    shutil.copytree(Path(args.tasks) / '_template', destination)
    for path in destination.rglob('*'):
        if path.is_file() and path.suffix in {'.toml', '.md', '.json', '.js'}:
            path.write_text(path.read_text().replace('__TASK_ID__', args.task_id))
    print(destination)


def _job_file(config):
    handle = tempfile.NamedTemporaryFile('w', suffix='.yaml', delete=False)
    yaml.safe_dump(config, handle, allow_unicode=True)
    handle.close()
    return handle.name


def cmd_check(args):
    """A job with [oracle, negative]; the oracle must succeed and every negative must fail."""
    task = load(args.tasks, args.task_id)
    if not task['solution']:
        raise SystemExit('check needs solution/solve.js')
    name = f"check-{task_slug(task['id'])}"
    shutil.rmtree(Path(args.runs) / name, ignore_errors=True)
    config = {'name': name, 'tasks': [task['id']], 'agents': ['oracle', 'negative'],
              'seeds': [args.seed], 'workers': args.workers, 'video': args.video}
    job_dir, summary = run_job(_job_file(config), args.tasks, args.runs, MODELS)
    failures = []
    for row in summary:
        if row['agent'] == 'oracle' and row['success'] != row['n']:
            failures.append('oracle did not succeed')
        if row['agent'].startswith('negative-') and row['success']:
            failures.append(f"{row['agent']} unexpectedly succeeded")
        if row['excluded']:
            failures.append(f"{row['agent']} hit an environment error")
    print(f'records: {job_dir}')
    if failures:
        raise SystemExit('check FAILED: ' + '; '.join(failures))
    print('check passed')


def cmd_job(args):
    if args.config:
        path = args.config
    else:
        if not (args.name and args.task and args.agent):
            raise SystemExit('Give a job YAML, or --name with --task and --agent')
        path = _job_file({'name': args.name, 'tasks': args.task, 'agents': args.agent,
                          'seeds': args.seed or [1], 'workers': args.workers, 'video': args.video})
    job_dir, summary = run_job(path, args.tasks, args.runs, args.models, max_tokens=args.max_tokens)
    print(f'records: {job_dir}')
    for row in summary:
        print(f"  {row['task']:<34} {row['agent']:<40} {row['success']}/{row['n']}"
              + (f"  ({row['excluded']} excluded)" if row['excluded'] else ''))


def cmd_serve(args):
    from .dashboard.server import serve
    serve(args.tasks, args.runs, port=args.port)


def cmd_video(args):
    from .video import export_video
    print(export_video(args.trial, args.tasks, review=args.review))


def main(argv=None):
    parser = argparse.ArgumentParser(prog='toychest')
    parser.add_argument('--tasks', type=Path, default=TASKS)
    parser.add_argument('--runs', type=Path, default=RUNS)
    commands = parser.add_subparsers(dest='command', required=True)

    p = commands.add_parser('list', help='Discover task packages')
    p.set_defaults(func=cmd_list)

    p = commands.add_parser('new', help='Create a task package from tasks/_template')
    p.add_argument('task_id')
    p.set_defaults(func=cmd_new)

    p = commands.add_parser('check', help='Oracle must succeed, every negative must fail')
    p.add_argument('task_id')
    p.add_argument('--seed', type=int, default=1)
    p.add_argument('--workers', type=int, default=4)
    p.add_argument('--video', action=argparse.BooleanOptionalAction, default=True)
    p.set_defaults(func=cmd_check)

    p = commands.add_parser('job', help='Run tasks x agents x seeds into runs/<name>/')
    p.add_argument('config', nargs='?', type=Path, help='Job YAML (configs/jobs/*.yaml)')
    p.add_argument('--name')
    p.add_argument('--task', action='append', help='Task ID or glob; repeatable')
    p.add_argument('--agent', action='append', help='oracle | negative | model profile; repeatable')
    p.add_argument('--seed', type=int, action='append')
    p.add_argument('--workers', type=int, default=2)
    p.add_argument('--video', action=argparse.BooleanOptionalAction, default=True)
    p.add_argument('--models', type=Path, default=MODELS)
    p.add_argument('--max-tokens', type=int, default=8192)
    p.set_defaults(func=cmd_job)

    p = commands.add_parser('video', help='Re-render a recorded trial as a continuous simulation video')
    p.add_argument('trial', type=Path)
    p.add_argument('--review', action='store_true', help='Export a verified passive-settlement review; preserve the original video')
    p.set_defaults(func=cmd_video)

    p = commands.add_parser('serve', help='Dashboard: browse runs/, watch videos, play tasks')
    p.add_argument('--port', type=int, default=8765)
    p.set_defaults(func=cmd_serve)
    args = parser.parse_args(argv)
    args.func(args)


if __name__ == '__main__':
    main(sys.argv[1:])
