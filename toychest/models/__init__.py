"""Model adapters. A profile in configs/models.yaml names one of four protocols:

    chat       OpenAI Chat Completions   generic fallback; caching is up to the server
    responses  OpenAI Responses          automatic prefix caching
    messages   Anthropic Messages        top-level cache_control, full content echoed back
    gemini     Google generateContent    implicit caching, parts echoed back

Every adapter takes internal messages [{role, parts, raw?}] and returns a Reply. `raw` is
the protocol-native assistant content of a previous reply; adapters resend it verbatim.
"""

import os
import re
from pathlib import Path

import httpx
import yaml

from ..types import ModelError, Reply
from .chat import ChatCompletionsModel
from .gemini import GeminiModel
from .messages import MessagesModel
from .responses import ResponsesModel

PROTOCOLS = {'chat': ChatCompletionsModel, 'responses': ResponsesModel,
             'messages': MessagesModel, 'gemini': GeminiModel}


def _load_key(env_file, name):
    """Process env first, then the env file. Accepts `NAME=value`, `export NAME=value`
    and JSON-style `"NAME": "value",` lines; nothing else in the file is read or executed."""
    if name in os.environ:
        return os.environ[name]
    path = Path(env_file)
    if path.is_file():
        pattern = re.compile(r'\s*(?:export\s+)?"?' + re.escape(name) + r'"?\s*[:=]\s*"?([^",\s]+)"?\s*,?\s*$')
        for line in path.read_text().splitlines():
            match = pattern.match(line)
            if match:
                return match[1].strip("'")
    return None


def load_profiles(path):
    data = yaml.safe_load(Path(path).read_text())
    profiles = data.get('profiles') or {}
    if not isinstance(profiles, dict) or not profiles:
        raise ValueError('configs/models.yaml needs a nonempty profiles mapping')
    return profiles


def create_model(profile_name, config_path, env_file=Path('.env'), transport=None):
    profiles = load_profiles(config_path)
    if profile_name not in profiles:
        raise ValueError(f'Unknown model profile: {profile_name}')
    profile = profiles[profile_name]
    unknown = set(profile) - {'protocol', 'model', 'base_url', 'api_key_env', 'timeout', 'extra'}
    if unknown:
        raise ValueError(f'Unknown model profile fields: {sorted(unknown)}')
    for key in ('protocol', 'model', 'base_url', 'api_key_env'):
        if not isinstance(profile.get(key), str) or not profile[key]:
            raise ValueError(f'Model profile {profile_name} requires {key}')
    if profile['protocol'] not in PROTOCOLS:
        raise ValueError(f"Unknown protocol {profile['protocol']}; use one of {sorted(PROTOCOLS)}")
    key = _load_key(env_file, profile['api_key_env'])
    if not key:
        raise ValueError(f'Missing credential: {profile["api_key_env"]}')
    model = PROTOCOLS[profile['protocol']](model=profile['model'], base_url=profile['base_url'],
                                           api_key=key, timeout=profile.get('timeout', 600),
                                           extra=profile.get('extra'), name=profile_name)
    if transport is not None:
        model._http = httpx.Client(transport=transport, timeout=model.timeout)
    return model


class MockModel:
    """Deterministic offline model for tests and framework smoke runs."""

    protocol = 'mock'

    def __init__(self, replies, name='mock'):
        self.replies, self.model, self.name = list(replies), name, name
        self.calls = []

    def identity(self):
        return {'name': self.name, 'protocol': 'mock', 'model': self.model, 'base_url': 'mock', 'extra': {}}

    def complete(self, messages, max_tokens=8192):
        self.calls.append(messages)
        if not self.replies:
            raise ModelError('Mock replies exhausted', fatal=True)
        item = self.replies.pop(0)
        if isinstance(item, Exception):
            raise item
        return Reply(text=item, model=self.model, usage={})

    def close(self):
        pass


__all__ = ['PROTOCOLS', 'ChatCompletionsModel', 'ResponsesModel', 'MessagesModel', 'GeminiModel',
           'MockModel', 'create_model', 'load_profiles']
