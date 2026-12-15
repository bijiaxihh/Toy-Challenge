"""Deterministic 12-task stratified parity subset (3 tasks per capability level).

Covers all four Toy Challenge capability levels (L1-L4), both simulation clocks
(9 action-clock, 3 fixed-clock — matching the 88/19 full-set ratio), tasks with
runtime `../sources/` assets, and the main case studies reported in the blog.
"""

PARITY_TASK_IDS: tuple[str, ...] = (
    # L1 · Perception (3 tasks, action clock)
    "perception-tomy-egg-shells",
    "perception-plantoys-color-cups",
    "perception-zoch-ghost-blitz",
    # L2 · Control (3 tasks: 2 action + 1 fixed)
    "control-naef-tigno-middle-cradle",
    "control-kapla-tree-crown",
    "control-hasbro-hungry-hippos",
    # L3 · Exploration (3 tasks, action clock)
    "exploration-jenga-irregular-54",
    "exploration-gears-transmission",
    "exploration-latch-house",
    # L4 · Induction (3 tasks: 2 fixed + 1 action)
    "induction-random-house-luminations",
    "induction-goliath-fishing",
    "induction-rubiks-magic-changing-hinges",
)
