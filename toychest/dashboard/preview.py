"""Initial environment images, cached outside task packages and evaluation records."""

from pathlib import Path
import os
import signal
import subprocess
import sys
from threading import Lock
from time import monotonic

RENDER = '''
import sys
from toychest.browser import BrowserHost
with BrowserHost(sys.argv[1]) as host:
    with host.environment(sys.argv[2], clock=sys.argv[3], interval=float(sys.argv[4])) as env:
        sys.stdout.buffer.write(env.call('reset', 1)['image'])
'''


class PreviewCache:
    def __init__(self, runs_root):
        self.root = Path(runs_root) / '.dashboard' / 'previews'
        self.lock = Lock()
        self.failures = {}

    def get(self, tasks_root, task):
        key = task['hash']
        path = self.root / f'{key}.png'
        if path.is_file():
            return path.read_bytes()
        # Serialize browser creation, including simultaneous requests for one image.
        with self.lock:
            if path.is_file():
                return path.read_bytes()
            failed = self.failures.get(key)
            if failed and monotonic() - failed[0] < 60:
                raise RuntimeError(failed[1])
            try:
                # A broken synchronous task reset must not leave a browser running forever.
                worker = subprocess.Popen(
                    [sys.executable, '-c', RENDER, str(tasks_root), task['meta']['id'],
                     task['run']['clock'], str(task['run']['interval'])],
                    stdout=subprocess.PIPE, stderr=subprocess.PIPE, start_new_session=True)
                try:
                    data, error = worker.communicate(timeout=90)
                except subprocess.TimeoutExpired:
                    os.killpg(worker.pid, signal.SIGKILL)
                    worker.communicate()
                    raise RuntimeError('Environment reset exceeded 90 seconds') from None
                if worker.returncode or not data.startswith(b'\x89PNG\r\n\x1a\n'):
                    raise RuntimeError(error.decode(errors='replace')[-2000:] or 'Invalid preview image')
                self.root.mkdir(parents=True, exist_ok=True)
                temporary = path.with_suffix('.tmp')
                temporary.write_bytes(data)
                temporary.replace(path)
                self.failures.pop(key, None)
                return data
            except Exception as error:
                self.failures[key] = (monotonic(), str(error))
                raise
