"""Shared HTTP plumbing for every protocol: POST JSON, classify failures, measure latency."""

import time

import httpx

from ..types import ModelError


class HTTPModel:
    """Base for protocol adapters. Subclasses implement `complete(messages, max_tokens)`."""

    protocol = None

    def __init__(self, *, model, base_url, api_key, timeout=600, extra=None, name=None):
        self.model, self.name = model, name or model
        self.base_url = base_url.rstrip('/')
        self._key, self.timeout = api_key, timeout
        self.extra = dict(extra or {})
        self._http = httpx.Client(timeout=timeout)

    def identity(self):
        return {'name': self.name, 'protocol': self.protocol, 'model': self.model,
                'base_url': self.base_url, 'extra': dict(self.extra)}

    def post(self, path, body, headers):
        started = time.monotonic()
        try:
            response = self._http.post(self.base_url + path, json=body, headers=headers)
        except httpx.HTTPError as error:
            raise ModelError(f'{type(error).__name__}: {error}', retryable=True) from error
        if response.status_code != 200:
            status = response.status_code
            raise ModelError(f'HTTP {status}: {response.text[:200]}', status=status,
                             retryable=status in {408, 409, 429} or status >= 500,
                             fatal=status in {401, 403, 404})
        try:
            return response.json(), time.monotonic() - started
        except ValueError as error:
            raise ModelError('Reply is not JSON', retryable=True) from error

    def close(self):
        self._http.close()


def malformed(error):
    return ModelError(f'Unparseable reply: {type(error).__name__}: {error}', retryable=True)
