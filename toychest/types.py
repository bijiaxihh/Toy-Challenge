"""Shared data types. An agent returns Decisions; a model service returns Replies."""

from dataclasses import dataclass, field, asdict


@dataclass
class Reply:
    text: str
    model: str
    latency: float = 0.0
    usage: dict = field(default_factory=dict)
    stop_reason: str | None = None
    raw: object = None  # protocol-native assistant content, resent verbatim on the next turn

    def as_dict(self):
        return {k: v for k, v in asdict(self).items() if k != 'raw'}


@dataclass
class Decision:
    """One agent reply. `actions` (1..max_actions) runs in order; each counts as a decision.

    Single-action agents (oracle, fixed, human) may set `action` instead.
    """
    action: dict | None = None
    actions: list | None = None
    note: str | None = None
    text: str | None = None
    usage: dict = field(default_factory=dict)
    latency: float = 0.0
    stop: bool = False
    error: str | None = None
    reply: dict | None = None
    raw: object = None  # protocol-native reply content, kept so resume rebuilds the exact history


class ModelError(Exception):
    """A model service failure. Retry only when retryable and not fatal."""

    def __init__(self, message, *, retryable=False, fatal=False, status=None):
        super().__init__(message)
        self.retryable, self.fatal, self.status = retryable, fatal, status

    def as_dict(self):
        return {'kind': 'model_error', 'message': str(self),
                'retryable': self.retryable, 'fatal': self.fatal, 'status': self.status}


class ExecutorError(Exception):
    """The agent implementation itself failed; not a model capability result."""
