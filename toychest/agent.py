"""The chat agent: one append-only conversation per trial, public observations only."""

import json

from .types import Decision

MAX_ACTIONS = 3
OBSERVATION_PROTOCOL = 'image-management-v1'


def management_for(brief, context):
    """The exact four fields accompanying a model observation."""
    limit = brief['step_budget']
    future_attempts = (0 if brief['reset_on_failure']
                       else max(0, brief['attempts'] - context['attempt']))
    total_limit = (limit if brief['reset_on_failure'] or limit is None
                   else limit * brief['attempts'])
    return {
        'attempt': context.get('scene_attempt', context['attempt']),
        'step': context.get('total_step', context['step']),
        'step_budget': total_limit,
        'steps_remaining': (None if limit is None else
                            context['steps_left'] + future_attempts * limit),
    }


def parse_actions(text, max_actions=MAX_ACTIONS):
    """Return (actions, note, error) from one JSON object in the reply.

    Accepted shapes: {"actions": [a1, a2, a3]}, {"action": {...}}, {"action": "name", ...}.
    """
    if not isinstance(text, str):
        return None, None, 'no usable action'
    try:
        start = text.index('{')
        value, _ = json.JSONDecoder().raw_decode(text[start:])
        if not isinstance(value, dict):
            raise ValueError('reply must be a JSON object')
        if 'actions' in value:
            actions = value['actions']
        elif isinstance(value.get('action'), str):
            actions = [{k: v for k, v in value.items() if k not in {'note', 'memory'}}]
        else:
            actions = [value['action']]
        if not isinstance(actions, list) or not all(isinstance(a, dict) for a in actions):
            raise ValueError('actions must be a list of objects')
        note = value.get('note', value.get('memory'))
        note = note if isinstance(note, str) else None
    except (ValueError, KeyError, TypeError, AttributeError):
        return None, None, 'no usable action'
    if not 1 <= len(actions) <= max_actions:
        return None, note, f'reply must contain 1-{max_actions} actions, got {len(actions)}'
    return actions, note, None


def budget_text(brief):
    parts = [f"{brief[key]} {name}" for key, name in (('step_budget', 'steps (replies)'),
                                                       ('action_budget', 'actions'))
             if brief.get(key) is not None]
    text = ' and '.join(parts) + ' at most; the trial stops at whichever limit is reached first' \
        if len(parts) == 2 else parts[0] + ' at most'
    if brief['reset_on_failure']:
        return text + ', shared across resets after a failure.'
    if brief['attempts'] > 1:
        text += f", up to {brief['attempts']} automatically started attempts with separate budgets"
    return text + '. Manual resets never replenish the budget.'


def system_prompt(max_actions):
    """Task-independent protocol, identical for every task and every trial."""
    return (
        'You are operating a physical toy in a simulator through a fixed action interface. '
        'The task definition, action format and budget are supplied once in this setup. '
        'Each user turn contains one scene image and a JSON object with exactly four '
        'interaction-management fields: attempt, step, step_budget, steps_remaining. '
        'Step is the cumulative reply number, starting at 1; steps_remaining includes '
        'the current reply. Attempt counts scene starts, including manual resets. '
        'A null step limit or remainder means no step limit (an action limit may still apply).\n\n'
        'Reply with exactly one JSON object:\n'
        '{"actions": [action, ...], "note": "optional short note to yourself"}\n'
        f'with 1 to {max_actions} actions. Each action must match the task\'s action schema.\n\n'
        'One step is one observation and your reply to it. The actions in a reply run in order '
        'without a new image in between. A step budget counts replies; an action budget counts '
        'executed actions. If an action is rejected, reset is accepted, the task ends or the action budget runs out, '
        'the remaining actions are skipped and not counted. After the last executed action you '
        'receive the new image and the four management fields. No other textual information '
        'accompanies observations: no toy state, action results, timestamps, event counts, '
        'progress, scores or reset explanations. An unparseable reply '
        'still costs one step and executes no action. '
        'The host action {"action":"reset"} restarts the same seeded scene, including held objects. '
        'It costs one action and the current reply still costs one step; it never replenishes budgets '
        'or clears conversation history. It is available in active or failed scenes, but not after success. '
        'It ends the current batch so you see the new initial scene before acting again. '
        'Automatic resets after failure, when enabled, retain their existing zero-action accounting.')


def task_prompt(brief):
    """The task as handed to the model: instruction.md, its action schema, clock and budget."""
    text = (f"# Task: {brief['title']}\n\n{brief['instruction'].strip()}\n\n"
            '## Action schema (one action)\n'
            + json.dumps(brief['action_schema'], ensure_ascii=False, sort_keys=True)
            + '\n\n## Budget\n' + budget_text(brief)
            + f"\nClock: {brief['clock']}"
            + ('' if brief['clock'] == 'action' else f", interval {brief['interval']} s") + '.')
    if brief['clock'] == 'fixed':
        text += ('\nReply with exactly one action per observation. Simulation time is paused while '
                 'you think and while requests are in transit or retried. After your action is submitted, '
                 f"the scene advances {brief['interval']} simulated seconds before the next observation, "
                 'even if the action is still busy or is rejected by the toy. '
                 'Use {"noop":true} to keep the current controls and advance the same interval. '
                 'Reset returns to the initial scene at time zero. Unparseable replies and actions '
                 'that fail the schema do not reach the toy and do not advance time; they still cost budget.')
    if brief.get('settlement'):
        text += ('\nWhen the decision/action budget is exhausted, no further commands or model replies '
                 'are allowed. Existing controls and grips remain unchanged while the host advances '
                 f"the scene in 0.25-second intervals for up to {brief['settlement']['max_seconds']:g} "
                 'additional simulated seconds, stopping at task success or failure. This passive '
                 'outcome settlement does not consume steps or actions and never releases, stops, '
                 'retrieves, or resets anything for you.')
    return text


class ChatAgent:
    """system -> (observation -> reply) x N. Earlier messages are never edited or dropped,
    so every request shares the previous request's exact prefix (prompt/KV caching)."""

    supports_replay = False

    def __init__(self, model, *, max_tokens=8192, max_actions=MAX_ACTIONS):
        if max_tokens < 1 or max_actions < 1:
            raise ValueError('Invalid agent settings')
        self.model, self.max_tokens, self.max_actions = model, max_tokens, max_actions
        self.messages, self.new_attempt = [], False

    def identity(self):
        return {'label': self.model.name, 'model': self.model.identity(),
                'max_tokens': self.max_tokens, 'max_actions': self.max_actions,
                'history': 'full', 'observation_protocol': OBSERVATION_PROTOCOL}

    def start(self, brief, seed, env):
        if env is not None:
            raise ValueError('Agents never receive the private environment')
        self.brief, self.new_attempt, self.task_sent = brief, True, False
        self.reply_limit = 1 if brief['clock'] == 'fixed' else self.max_actions
        self.messages = [{'role': 'system', 'parts': [
            {'kind': 'text', 'text': system_prompt(self.reply_limit)},
            {'kind': 'text', 'text': task_prompt(self.brief)}]}]

    def begin_attempt(self, attempt):
        self.new_attempt = True

    def artifacts(self):
        return {'prompt.txt': '\n\n'.join(p['text'] for p in self.messages[0]['parts'])}

    def _user(self, obs, context):
        # Construct a strict whitelist; never serialize observation diagnostics or
        # arbitrary context. Static setup is separate from every observation.
        return {'role': 'user', 'parts': [
            {'kind': 'image', 'image': obs['image']},
            {'kind': 'text', 'text': json.dumps(management_for(self.brief, context))}]}

    def act(self, obs, context):
        messages = self.messages + [self._user(obs, context)]
        reply = self.model.complete(messages, self.max_tokens)
        # Commit only after a reply: a retried request resends the identical messages.
        # `raw` keeps the protocol-native content (thinking/reasoning blocks) for the cache prefix.
        assistant = {'role': 'assistant', 'parts': [{'kind': 'text', 'text': reply.text}]}
        if reply.raw is not None:
            assistant['raw'] = reply.raw
        self.messages = messages + [assistant]
        self.new_attempt, self.task_sent = False, True
        actions, note, error = parse_actions(reply.text, self.reply_limit)
        return Decision(actions=actions, note=note, text=reply.text, error=error,
                        usage=reply.usage, latency=reply.latency, reply=reply.as_dict(), raw=reply.raw)

    def replay(self, obs, context, record):
        """Rebuild one recorded step: same user turn, recorded reply appended verbatim."""
        reply = record.get('reply') or {}
        assistant = {'role': 'assistant', 'parts': [{'kind': 'text', 'text': reply.get('text', '')}]}
        if record.get('raw') is not None:
            assistant['raw'] = record['raw']
        self.messages = self.messages + [self._user(obs, context), assistant]
        self.new_attempt, self.task_sent = False, True
        return Decision(actions=record['requested'] or None, note=record.get('note'), text=reply.get('text'),
                        # Historical calls still belong in the trial's total usage.
                        # Replay makes no new call and does not emit another step.
                        error=record.get('error'), usage=dict(record.get('usage') or {}),
                        reply=reply, raw=record.get('raw'))

    def after_step(self, decision, result, after):
        pass


class OracleAgent:
    """Runs solution/solve.js inside the browser. The only private-env consumer."""

    def __init__(self):
        self.env = None

    def identity(self):
        return {'label': 'oracle', 'model': None}

    def start(self, brief, seed, env):
        self.env = env
        self.clock, self.interval = brief['clock'], brief['interval']
        env.call('loadSolution')

    def begin_attempt(self, attempt):
        pass

    def act(self, obs, context):
        action = self.env.call('oracle', {'attempt': context['attempt'], 'step': context['step'],
                                          'decision': context['step'],  # older solve.js files
                                          'clock': self.clock, 'interval': self.interval})
        return Decision(action=action, stop=action is None)

    def after_step(self, decision, result, after):
        pass


class FixedAgent:
    """Replays a fixed inner-action list; stops when the list is exhausted."""

    def __init__(self, actions):
        self.actions, self.index = list(actions), 0

    def identity(self):
        return {'label': 'fixed', 'model': None}

    def start(self, brief, seed, env):
        pass

    def begin_attempt(self, attempt):
        self.index = 0

    def act(self, obs, context):
        if self.index >= len(self.actions):
            return Decision(stop=True)
        action = self.actions[self.index]
        self.index += 1
        return Decision(action=action)

    def after_step(self, decision, result, after):
        pass
