"""Anthropic Messages with automatic and explicit prompt-cache breakpoints.

Some compatible gateways ignore top-level cache_control. Also mark the system and
latest user block explicitly, caching the growing history without altering its
text, images or assistant thinking/signature blocks.

Native tool calls are unsupported by the agent's text-JSON action interface. Keep
their original blocks, but close them with error results in the wire history so a
malformed model reply cannot make every later request invalid.
"""

import base64

from ..types import Reply
from .base import HTTPModel, malformed
from .png import lossless_png


class MessagesModel(HTTPModel):
    protocol = 'messages'

    def _convert(self, messages):
        system, converted = [], []
        pending_results = []
        for message in messages:
            # Results must immediately follow the assistant's tool_use blocks and
            # precede the next observation's text/image. This is transport-only:
            # never mutate raw history or turn a native call into an action.
            if pending_results and message['role'] == 'assistant':
                converted.append({'role': 'user', 'content': pending_results})
                pending_results = []
            if message['role'] == 'assistant' and message.get('raw') is not None:
                converted.append({'role': 'assistant', 'content': message['raw']})
                pending_results = [
                    {'type': 'tool_result', 'tool_use_id': block['id'], 'is_error': True,
                     'content': []}
                    for block in message['raw'] if block.get('type') == 'tool_use']
                continue
            content = []
            for part in message['parts']:
                if part['kind'] == 'text':
                    content.append({'type': 'text', 'text': part['text']})
                else:
                    content.append({'type': 'image', 'source': {
                        'type': 'base64', 'media_type': 'image/png',
                        'data': base64.b64encode(lossless_png(part['image'])).decode()}})
            if message['role'] == 'system':
                system.extend(content)
            else:
                if message['role'] == 'user':
                    content = pending_results + content
                    pending_results = []
                converted.append({'role': message['role'], 'content': content})
        if pending_results:
            converted.append({'role': 'user', 'content': pending_results})
        return system, converted

    def complete(self, messages, max_tokens=8192):
        system, converted = self._convert(messages)
        if system:
            system[-1]['cache_control'] = {'type': 'ephemeral'}
        for message in reversed(converted):
            if message['role'] == 'user' and message['content']:
                message['content'][-1]['cache_control'] = {'type': 'ephemeral'}
                break
        body = {'cache_control': {'type': 'ephemeral'}, **self.extra, 'model': self.model,
                'system': system, 'messages': converted, 'max_tokens': max_tokens}
        headers = {'anthropic-version': '2023-06-01', 'Authorization': 'Bearer ' + self._key}
        payload, latency = self.post('/messages', body, headers)
        try:
            if payload.get('type') != 'message':
                raise ValueError(f"type {payload.get('type')}")
            content = payload['content']
            text = ''.join(block.get('text', '') for block in content if block.get('type') == 'text')
            usage = payload.get('usage') or {}
            read = usage.get('cache_read_input_tokens') or 0
            write = usage.get('cache_creation_input_tokens') or 0
            return Reply(text=text, model=payload.get('model', self.model), latency=latency,
                         stop_reason=payload.get('stop_reason'), raw=content,
                         usage={'input_tokens': (usage.get('input_tokens') or 0) + read + write,
                                'output_tokens': usage.get('output_tokens'),
                                'cached_input_tokens': read, 'cache_write_input_tokens': write})
        except (ValueError, KeyError, TypeError, AttributeError) as error:
            raise malformed(error) from error
