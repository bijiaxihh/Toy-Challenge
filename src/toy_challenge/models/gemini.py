"""Google Gemini generateContent. Implicit prefix caching is on by default for current
models; the model's parts (thought signatures included) are echoed back unchanged."""

import base64
from urllib.parse import quote

from ..types import Reply
from .base import HTTPModel, malformed
from .png import lossless_png


class GeminiModel(HTTPModel):
    protocol = 'gemini'

    def _convert(self, messages):
        system, contents = [], []
        for message in messages:
            if message['role'] == 'assistant' and message.get('raw') is not None:
                contents.append({'role': 'model', 'parts': message['raw']})
                continue
            parts = []
            for part in message['parts']:
                if part['kind'] == 'text':
                    parts.append({'text': part['text']})
                else:
                    parts.append({'inlineData': {'mimeType': 'image/png',
                                                 'data': base64.b64encode(lossless_png(part['image'])).decode()}})
            if message['role'] == 'system':
                system.extend(parts)
            else:
                contents.append({'role': 'model' if message['role'] == 'assistant' else 'user', 'parts': parts})
        return system, contents

    def complete(self, messages, max_tokens=8192):
        system, contents = self._convert(messages)
        extra = dict(self.extra)
        generation = {**extra.pop('generationConfig', {}), 'maxOutputTokens': max_tokens}
        body = {**extra, 'contents': contents, 'generationConfig': generation}
        if system:
            body['systemInstruction'] = {'parts': system}
        path = '/models/' + quote(self.model, safe='') + ':generateContent'
        payload, latency = self.post(path, body, {'x-goog-api-key': self._key})
        try:
            candidate = payload['candidates'][0]
            parts = candidate.get('content', {}).get('parts', [])
            text = ''.join(p.get('text', '') for p in parts if not p.get('thought'))
            usage = payload.get('usageMetadata') or {}
            return Reply(text=text, model=payload.get('modelVersion', self.model), latency=latency,
                         stop_reason=candidate.get('finishReason'), raw=parts,
                         usage={'input_tokens': usage.get('promptTokenCount'),
                                'output_tokens': usage.get('candidatesTokenCount'),
                                'cached_input_tokens': usage.get('cachedContentTokenCount'),
                                'reasoning_tokens': usage.get('thoughtsTokenCount')})
        except (KeyError, IndexError, TypeError, AttributeError) as error:
            raise malformed(error) from error
