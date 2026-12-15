"""Render recorded public actions at 25 fps, without calling a model.

The same simulation steps are used as in the runner. Package hashes and recorded
observations/snapshots are checked before publishing a replay. Observation PNGs remain
untouched; the video contains the intermediate simulation frames.
"""

import base64
import json
import math
import shutil
import subprocess
from pathlib import Path

from .browser import BrowserHost
from .runner import public_of, read_jsonl, write_json
from .task import load


def _same_snapshot(actual, expected):
    """Compare replay state exactly, treating matching NaN sentinels as equal."""
    if isinstance(actual, dict) and isinstance(expected, dict):
        return actual.keys() == expected.keys() and all(
            _same_snapshot(actual[key], expected[key]) for key in actual)
    if isinstance(actual, list) and isinstance(expected, list):
        return len(actual) == len(expected) and all(
            _same_snapshot(a, b) for a, b in zip(actual, expected))
    if isinstance(actual, float) and isinstance(expected, float):
        if math.isnan(actual) and math.isnan(expected):
            return True
    return actual == expected


class VideoWriter:
    def __init__(self, directory, name='video'):
        if shutil.which('ffmpeg') is None:
            raise RuntimeError('Continuous video export requires ffmpeg')
        self.target = Path(directory) / f'{name}.pending.mp4'
        self.published = Path(directory) / f'{name}.mp4'
        self.frames = 0
        self.process = subprocess.Popen([
            'ffmpeg', '-y', '-loglevel', 'error', '-f', 'image2pipe', '-framerate', '25',
            '-vcodec', 'mjpeg', '-i', '-', '-an', '-vf', 'pad=ceil(iw/2)*2:ceil(ih/2)*2',
            '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '20', '-pix_fmt', 'yuv420p',
            '-movflags', '+faststart', str(self.target)], stdin=subprocess.PIPE, stderr=subprocess.PIPE)

    def frame(self, data):
        self.process.stdin.write(base64.b64decode(data.split(',', 1)[1]))
        self.frames += 1

    @property
    def time(self):
        return self.frames / 25

    def close(self, publish=False):
        self.process.stdin.close()
        try:
            code = self.process.wait(timeout=120)
        except subprocess.TimeoutExpired:
            self.process.kill()
            self.process.wait()
            self.target.unlink(missing_ok=True)
            raise RuntimeError('Video encoder timed out') from None
        error = self.process.stderr.read().decode(errors='replace')
        self.process.stderr.close()
        if publish and code == 0 and self.frames:
            self.target.replace(self.published)
        else:
            self.target.unlink(missing_ok=True)
        if code and publish:
            raise RuntimeError(f'Video encoder failed: {error}')


def export_video(trial_dir, tasks_root, *, review=False):
    trial_dir = Path(trial_dir)
    config = json.loads((trial_dir / 'config.json').read_text())
    task = load(tasks_root, config['task']['id'])
    settlement = (json.loads((trial_dir / 'settlement.json').read_text()) if review else None)
    scoring_hash = settlement['task_hash'] if settlement else config['task'].get('hash')
    if task['hash'] != scoring_hash:
        raise ValueError('Task package has changed; cannot reconstruct this historical video')
    if config['clock'] == 'realtime':
        raise ValueError('Realtime trajectories require capture during execution; deterministic replay is unavailable')
    events = read_jsonl(trial_dir / 'steps.jsonl')
    if settlement:
        events += settlement['events']
    states = {(s['attempt'], s['step']): s['snapshot'] for s in read_jsonl(trial_dir / 'states.jsonl')}
    name = 'review-video' if review else 'video'
    timeline, writer, published = [], VideoWriter(trial_dir, name), False
    try:
        with BrowserHost(tasks_root) as host:
            with host.environment(task['id'], clock=config['clock'], interval=config['interval']) as env:
                env.page.expose_function('captureVideoFrame', writer.frame)
                env.call('playback', {'recording': True})
                for event in events:
                    if event['type'] == 'reset':
                        env.call('reset', config['seed'])
                    elif event['type'] == 'action':
                        start = writer.time
                        # Schema-rejected actions were never submitted to the environment.
                        if event['result'].get('error') != 'schema mismatch':
                            result = env.call('act', event['action'])
                            if result != event['result']:
                                raise ValueError(f"Replay action result differs at step {event['step']}")
                        timeline.append({'frame': event['frame'], 'start': start, 'end': writer.time,
                                         'step': event['step'], 'attempt': event['attempt']})
                    elif event['type'] == 'step':
                        expected = states.get((event['attempt'], event['step']))
                        if expected is not None and not _same_snapshot(env.call('snapshot'), expected):
                            raise ValueError(f"Replay state differs at step {event['step']}")
                        continue
                    elif event['type'] == 'settlement':
                        start = writer.time
                        for _ in range(event['intervals']):
                            env.call('settle', event['interval'])
                        if not _same_snapshot(env.call('snapshot'), event['snapshot']):
                            raise ValueError('Replay settlement state differs')
                        timeline.append({'frame': event['frame'], 'start': start, 'end': writer.time,
                                         'type': 'settlement', 'attempt': event['attempt'],
                                         'after_step': event['after_step']})
                    else:
                        continue
                    if public_of(env.call('observe')) != event['observation']:
                        raise ValueError('Replay observation differs from the recorded trajectory')
                    if event['type'] == 'reset':
                        timeline.append({'frame': event['frame'], 'start': writer.time - .32,
                                         'end': writer.time, 'attempt': event['attempt'], 'step': 0})
                for _ in range(12):
                    env.call('videoFrame')
        published = True
    finally:
        writer.close(publish=published)
    write_json(trial_dir / f'{name}.json', {'format': 'simulation-v1', 'fps': 25,
                                        'duration': writer.time, 'timeline': timeline})
    (trial_dir / 'video-error.json').unlink(missing_ok=True)
    return trial_dir / f'{name}.mp4'
