"""OpenAI Responses. Prefix caching is automatic; the conversation is resent each turn
(store=false) with the model's own output items echoed back, reasoning included."""

import base64

from ..types import Reply
from .base import HTTPModel, malformed
from .png import lossless_png


class ResponsesModel(HTTPModel):
    protocol = 'responses'

    def _input(self, messages):
        items = []
        for message in messages:
            if message['role'] == 'assistant' and message.get('raw') is not None:
                items.extend(message['raw'])  # exact output items from that turn
                continue
            content = []
            for part in message['parts']:
                if part['kind'] == 'text':
                    kind = 'output_text' if message['role'] == 'assistant' else 'input_text'
                    content.append({'type': kind, 'text': part['text']})
                else:
                    content.append({'type': 'input_image', 'image_url':
                                    'data:image/png;base64,' + base64.b64encode(lossless_png(part['image'])).decode()})
            items.append({'role': message['role'], 'content': content})
        return items

    def complete(self, messages, max_tokens=8192):
        body = {**self.extra, 'model': self.model, 'input': self._input(messages),
                'max_output_tokens': max_tokens, 'store': False,
                'include': ['reasoning.encrypted_content']}
        payload, latency = self.post('/responses', body, {'Authorization': 'Bearer ' + self._key})
        try:
            if payload.get('status') not in {'completed', 'incomplete'}:
                raise ValueError(f"status {payload.get('status')}")
            output = payload['output']
            text = ''.join(part.get('text', '') for item in output if item.get('type') == 'message'
                           for part in item['content'] if part.get('type') == 'output_text')
            usage = payload.get('usage') or {}
            details = usage.get('input_tokens_details') or {}
            stop = (payload.get('incomplete_details') or {}).get('reason') or payload['status']
            return Reply(text=text, model=payload.get('model', self.model), latency=latency,
                         stop_reason=stop, raw=output,
                         usage={'input_tokens': usage.get('input_tokens'),
                                'output_tokens': usage.get('output_tokens'),
                                'cached_input_tokens': details.get('cached_tokens'),
                                'cache_write_input_tokens': details.get('cache_write_tokens'),
                                'reasoning_tokens': (usage.get('output_tokens_details') or {}).get('reasoning_tokens')})
        except (ValueError, KeyError, TypeError, AttributeError) as error:
            raise malformed(error) from error
