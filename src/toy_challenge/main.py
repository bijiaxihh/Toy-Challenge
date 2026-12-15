"""CLI entry point for the Toy Challenge Harbor adapter (ADP-CLI)."""

from __future__ import annotations

import argparse
from pathlib import Path

from .adapter import (
    DEFAULT_RUNTIME_IMAGE,
    DEFAULT_UPSTREAM_REF,
    DEFAULT_UPSTREAM_REPO,
    ToyChallengeAdapter,
)


def build_parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(
        prog="toy-challenge",
        description="Generate single-container Harbor-format task directories for Toy Challenge.",
    )
    parser.add_argument(
        "--output-dir",
        type=Path,
        required=True,
        help="Destination directory for generated Harbor task directories.",
    )
    parser.add_argument(
        "--source-repo",
        type=Path,
        default=None,
        help="Optional local checkout of Toy-Challenge (clones upstream repo if omitted).",
    )
    parser.add_argument(
        "--repo-url",
        default=DEFAULT_UPSTREAM_REPO,
        help=f"Upstream Toy-Challenge Git URL (default: {DEFAULT_UPSTREAM_REPO}).",
    )
    parser.add_argument(
        "--ref",
        default=DEFAULT_UPSTREAM_REF,
        help=f"Upstream Git branch or tag to clone (default: {DEFAULT_UPSTREAM_REF}).",
    )
    parser.add_argument(
        "--split",
        choices=("full", "parity"),
        default="full",
        help="Task split to generate: 'full' (107 tasks) or 'parity' (12-task stratified subset).",
    )
    parser.add_argument(
        "--limit",
        type=int,
        default=None,
        help="Maximum number of tasks to generate.",
    )
    parser.add_argument(
        "--overwrite",
        action="store_true",
        help="Overwrite existing generated task directories.",
    )
    parser.add_argument(
        "--task-ids",
        nargs="+",
        default=None,
        help="Specific Toy Challenge task directory IDs to generate.",
    )
    parser.add_argument(
        "--runtime-image",
        default=DEFAULT_RUNTIME_IMAGE,
        help=f"Prebuilt pure runtime Docker image (default: {DEFAULT_RUNTIME_IMAGE}).",
    )
    return parser


def main(argv: list[str] | None = None) -> None:
    args = build_parser().parse_args(argv)
    adapter = ToyChallengeAdapter(
        output_dir=args.output_dir,
        source_repo=args.source_repo,
        repo_url=args.repo_url,
        ref=args.ref,
        split=args.split,
        limit=args.limit,
        overwrite=args.overwrite,
        task_ids=args.task_ids,
        runtime_image=args.runtime_image,
    )
    generated = adapter.run()
    print(f"Generated {len(generated)} Toy Challenge Harbor task(s) in {args.output_dir}")


if __name__ == "__main__":
    main()
