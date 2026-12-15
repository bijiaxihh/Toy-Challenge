"""Browser execution: local static files, Playwright, and the three clock rules."""

from contextlib import contextmanager
import base64
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread
from urllib.parse import quote, unquote, urlsplit

from .task import task_asset_path, load, legacy_wait_action

from playwright.sync_api import sync_playwright

DASHBOARD = Path(__file__).resolve().parent / 'dashboard'


class StaticHandler(SimpleHTTPRequestHandler):
    def __init__(self, *args, tasks_root, **kwargs):
        self.roots = {'shell': DASHBOARD, 'tasks': Path(tasks_root).resolve()}
        super().__init__(*args, **kwargs)

    def translate_path(self, path):
        parts = unquote(urlsplit(path).path).strip('/').split('/')
        root = self.roots.get(parts[0]) if not any(p.startswith('.') for p in parts) else None
        if root is not None:
            try:
                candidate = (task_asset_path(root, '/'.join(parts[1:])) if parts[0] == 'tasks'
                             else root.joinpath(*parts[1:]).resolve())
            except ValueError:
                return str(DASHBOARD / '__not_found__' / 'invalid')
            if candidate.is_relative_to(root):
                return str(candidate)
        return str(DASHBOARD / '__not_found__' / 'invalid')

    def list_directory(self, path):
        self.send_error(403, 'Directory listing disabled')
        return None

    def log_message(self, *_args):
        pass


class Environment:
    """One isolated browser context bound to one task."""

    def __init__(self, page):
        self.page = page

    def call(self, method, argument=None):
        result = self.page.evaluate('''([method, arg]) => window.toychest[method](arg)''',
                                    [method, argument])
        if method in {'reset', 'observe'}:
            prefix = 'data:image/png;base64,'
            if not isinstance(result.get('image'), str) or not result['image'].startswith(prefix):
                raise ValueError('Observation must contain a PNG data URL')
            result['image'] = base64.b64decode(result['image'][len(prefix):])
        return result


class BrowserHost:
    def __init__(self, tasks_root):
        self.tasks_root = Path(tasks_root).resolve()

    def __enter__(self):
        handler = partial(StaticHandler, tasks_root=self.tasks_root)
        self.server = ThreadingHTTPServer(('127.0.0.1', 0), handler)
        self.server.daemon_threads = True
        Thread(target=self.server.serve_forever, daemon=True).start()
        self.playwright = sync_playwright().start()
        self.browser = self.playwright.chromium.launch(headless=True)
        self.url = f'http://127.0.0.1:{self.server.server_port}'
        return self

    def __exit__(self, *_args):
        try:
            self.browser.close()
        finally:
            self.playwright.stop()
            self.server.shutdown()
            self.server.server_close()

    @contextmanager
    def environment(self, task_id, *, clock='action', interval=0.1):
        context = self.browser.new_context(viewport={'width': 960, 'height': 900})
        try:
            page = context.new_page()
            page.set_default_timeout(30000)
            page.goto(self.url + '/shell/index.html')
            page.wait_for_function('Boolean(window.toychest)')
            env = Environment(page)
            idle_wait = legacy_wait_action(load(self.tasks_root, task_id)['schema']) if clock == 'action' else None
            env.call('load', {'taskUrl': '/tasks/' + quote(task_id, safe='/'),
                              'clock': clock, 'interval': interval, 'idleWait': idle_wait})
            yield env
        finally:
            context.close()
