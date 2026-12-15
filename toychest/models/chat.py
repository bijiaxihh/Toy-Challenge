"""OpenAI Chat Completions: the generic fallback. Caching is whatever the server does."""

import base64

from ..types import Reply
from .base import HTTPModel, malformed
from .png import lossless_png


def to_chat_messages(messages):
    converted = []
    for message in messages:
        content = []
        for part in message['parts']:
            if part['kind'] == 'text':
                content.append({'type': 'text', 'text': part['text']})
            else:
                content.append({'type': 'image_url', 'image_url': {
                    'url': 'data:image/png;base64,' + base64.b64encode(lossless_png(part['image'])).decode()}})
        converted.append({'role': message['role'], 'content': content})
    return converted


class ChatCompletionsModel(HTTPModel):
    protocol = 'chat'

    def complete(self, messages, max_tokens=8192):
        body = {**self.extra, 'model': self.model, 'messages': to_chat_messages(messages),
                'max_completion_tokens': max_tokens}
        payload, latency = self.post('/chat/completions', body, {'Authorization': 'Bearer ' + self._key})
        try:
            choice = payload['choices'][0]
            text = choice['message'].get('content') or ''
            if isinstance(text, list):
                text = ''.join(part.get('text', '') for part in text if isinstance(part, dict))
            usage = payload.get('usage') or {}
            details = usage.get('prompt_tokens_details') or {}
            return Reply(text=text, model=payload.get('model', self.model), latency=latency,
                         stop_reason=choice.get('finish_reason'),
                         usage={'input_tokens': usage.get('prompt_tokens'),
                                'output_tokens': usage.get('completion_tokens'),
                                'cached_input_tokens': details.get('cached_tokens')})
        except (KeyError, IndexError, TypeError, AttributeError) as error:
            raise malformed(error) from error
