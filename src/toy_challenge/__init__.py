"""Toy Challenge -> Harbor adapter package."""

from .adapter import ToyChallengeAdapter

__all__ = ["ToyChallengeAdapter", "ToyChallengeAgent"]


def __getattr__(name: str):
    if name == "ToyChallengeAgent":
        from .agent import ToyChallengeAgent
        return ToyChallengeAgent
    raise AttributeError(f"module {__name__!r} has no attribute {name!r}")
