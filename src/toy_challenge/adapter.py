"""Toy Challenge -> Harbor Adapter (Contract v1, single-container runtime image)."""

from __future__ import annotations

import json
from pathlib import Path
import re
import shutil
import stat
import subprocess
import tempfile
import tomllib

from jsonschema import Draft202012Validator

from .parity_tasks import PARITY_TASK_IDS
from .protocol import brief_for, normalize_budgets, settlement_policy, task_prompt

DEFAULT_UPSTREAM_REPO = "https://github.com/bijiaxihh/Toy-Challenge.git"
DEFAULT_UPSTREAM_REF = "main"
DEFAULT_RUNTIME_IMAGE = "ghcr.io/bijiaxihh/toy-challenge-runtime:v1"

ORACLE_TOKEN = "toy-challenge-oracle-secret"
VERIFIER_TOKEN = "toy-challenge-verifier-secret"

AUTHORS = (
    "Tongxu Luo",
    "Jiaxi Bi",
    "Zilong Huang",
    "Yuxuan Cheng",
    "Chenglong Shi",
    "Yuxin Chen",
    "Yi Zhang",
    "Minghao Wu",
    "Longtai Xie",
    "Fei Xiong",
    "Benyou Wang",
    "Zhengyang Tang",
    "Qi Gu",
)

# 7 legacy tasks whose env/task.js loaded runtime assets from ../sources/;
# relocated into env/assets/ so zero authoring sources/ directories remain.
RUNTIME_SOURCE_ASSETS: dict[str, tuple[str, ...]] = {
    "control-4m-buzz-wire-three-plane": ("geometry.json",),
    "control-brio-incline-two-joints": ("33995-006-63399500-4.webp",),
    "control-kapla-tree-crown": ("target.jpg",),
    "control-naef-tigno-middle-cradle": ("official-complete-track.jpg",),
    "control-steady-hand-spatial-return": ("reconstruction-geometry.json",),
    "control-wedgits-wedged-diamond": ("target.png",),
    "induction-lego8868-pneumatic-restoration": (
        "mechanism-geometry.json",
        "hose-endpoints.json",
        "source-mesh.json",
        "source-mesh.bin",
    ),
}

AUTHORING_ONLY_ENV_FILES = ("build_solids.py", "layout-candidate.json", "package.json")


def _toml_str(value: str) -> str:
    return json.dumps(value, ensure_ascii=False)


def _sanitize_task_id(raw: str) -> str:
    clean = re.sub(r"[^a-z0-9-]+", "-", raw.lower()).strip("-")
    if not clean:
        raise ValueError(f"Cannot derive registry-safe task ID from {raw!r}")
    return clean


def _make_executable(path: Path) -> None:
    path.chmod(path.stat().st_mode | stat.S_IXUSR | stat.S_IXGRP | stat.S_IXOTH)


def _load_upstream_task(task_dir: Path) -> dict:
    config = tomllib.loads((task_dir / "task.toml").read_text(encoding="utf-8"))
    if (task_dir / "environment" / "env").is_dir() and "metadata" in config:
        # Harbor-native Toy-Challenge repository layout
        env_dir = task_dir / "environment" / "env"
        meta_json = json.loads(config["environment"]["env"]["TOY_TASK_META"])
        md = config.get("metadata", {})
        meta = {
            "id": meta_json["id"],
            "version": str(meta_json["version"]),
            "title": meta_json["title"],
            "ability": meta_json["ability"],
            "dimension": meta_json["dimension"],
        }
        for opt_k in ("toy", "source"):
            if opt_k in md:
                meta[opt_k] = md[opt_k]
        run = {
            "clock": meta_json["clock"],
            "clocks": list(meta_json.get("clocks") or [meta_json["clock"]]),
            "interval": meta_json["interval"],
            "step_budget": meta_json["step_budget"],
            "action_budget": meta_json["action_budget"],
            "attempts": meta_json.get("attempts", 1),
            "reset_on_failure": bool(meta_json.get("reset_on_failure", False)),
            "settlement_seconds": meta_json["settlement_seconds"],
        }
        budgets = normalize_budgets(run)
        run["step_budget"], run["action_budget"] = budgets["step"], budgets["action"]
        settlement_policy(run)
        schema = json.loads((env_dir / "actions.schema.json").read_text(encoding="utf-8"))
        Draft202012Validator.check_schema(schema)
        rendered_instruction = (task_dir / "instruction.md").read_text(encoding="utf-8")
        return {
            "id": meta["id"],
            "path": task_dir,
            "env_dir": env_dir,
            "is_harbor_source": True,
            "meta": meta,
            "run": run,
            "schema": schema,
            "instruction": rendered_instruction,
            "rendered_instruction": rendered_instruction,
        }

    # Legacy upstream layout (tasks/<id>/env/)
    meta = dict(config["task"])
    run = dict(config["run"])
    budgets = normalize_budgets(run)
    run["step_budget"], run["action_budget"] = budgets["step"], budgets["action"]
    run.setdefault("clocks", [run["clock"]])
    run.setdefault("interval", 0.1)
    run.setdefault("attempts", 1)
    run.setdefault("reset_on_failure", False)
    settlement_policy(run)
    schema = json.loads((task_dir / "env" / "actions.schema.json").read_text(encoding="utf-8"))
    Draft202012Validator.check_schema(schema)
    meta = {"title": meta["id"], **meta}
    return {
        "id": meta["id"],
        "path": task_dir,
        "env_dir": task_dir / "env",
        "is_harbor_source": False,
        "meta": meta,
        "run": run,
        "schema": schema,
        "instruction": (task_dir / "instruction.md").read_text(encoding="utf-8"),
        "rendered_instruction": None,
    }


class ToyChallengeAdapter:
    """Generates clean single-container Harbor task directories from Toy Challenge."""

    def __init__(
        self,
        output_dir: Path,
        *,
        source_repo: Path | None = None,
        repo_url: str = DEFAULT_UPSTREAM_REPO,
        ref: str = DEFAULT_UPSTREAM_REF,
        split: str = "full",
        limit: int | None = None,
        overwrite: bool = False,
        task_ids: list[str] | None = None,
        runtime_image: str = DEFAULT_RUNTIME_IMAGE,
    ):
        self.output_dir = Path(output_dir)
        self.source_repo = Path(source_repo).resolve() if source_repo else None
        self.repo_url = repo_url
        self.ref = ref
        self.split = split
        self.limit = limit
        self.overwrite = overwrite
        self.task_ids = list(task_ids) if task_ids else None
        self.runtime_image = runtime_image
        self.template_dir = Path(__file__).resolve().parent / "task-template"

    def _resolve_source_repo(self) -> tuple[Path, tempfile.TemporaryDirectory | None]:
        if self.source_repo is not None:
            if not (self.source_repo / "tasks").is_dir():
                raise FileNotFoundError(f"Expected tasks/ directory under {self.source_repo}")
            return self.source_repo, None
        tmp = tempfile.TemporaryDirectory(prefix="toy-challenge-src-")
        dest = Path(tmp.name) / "Toy-Challenge"
        subprocess.run(
            ["git", "clone", "--depth", "1", "--branch", self.ref, self.repo_url, str(dest)],
            check=True,
        )
        return dest, tmp

    def _select_task_dirs(self, tasks_root: Path) -> list[Path]:
        available = {
            p.name: p
            for p in sorted(tasks_root.iterdir())
            if p.is_dir() and not p.name.startswith(("_", ".")) and (p / "task.toml").is_file()
        }
        if self.task_ids:
            missing = [tid for tid in self.task_ids if tid not in available]
            if missing:
                raise ValueError(f"Unknown task IDs: {missing}")
            selected = [available[tid] for tid in self.task_ids]
        elif self.split == "parity":
            missing = [tid for tid in PARITY_TASK_IDS if tid not in available]
            if missing:
                raise ValueError(f"Parity split tasks missing in source repo: {missing}")
            selected = [available[tid] for tid in PARITY_TASK_IDS]
        elif self.split == "full":
            selected = [available[k] for k in sorted(available)]
        else:
            raise ValueError(f"Unsupported split {self.split!r}; expected 'full' or 'parity'")

        if self.limit is not None:
            selected = selected[: self.limit]
        return selected

    def generate_task(self, src_task_dir: Path) -> Path:
        task_id = _sanitize_task_id(src_task_dir.name)
        dest_dir = self.output_dir / task_id
        if dest_dir.exists():
            if not self.overwrite:
                return dest_dir
            shutil.rmtree(dest_dir)

        task = _load_upstream_task(src_task_dir)
        meta = task["meta"]
        run = task["run"]
        budgets = normalize_budgets({
            "step_budget": run["step_budget"],
            "action_budget": run["action_budget"],
        })
        settlement = settlement_policy(run)
        brief = brief_for(task, run["clock"], run["interval"], budgets, settlement)

        task_meta_json = json.dumps(
            {
                "id": task["id"],
                "version": str(meta["version"]),
                "title": meta["title"],
                "ability": meta["ability"],
                "dimension": meta["dimension"],
                "clock": run["clock"],
                "clocks": list(run["clocks"]),
                "interval": run["interval"],
                "step_budget": run["step_budget"] if run["step_budget"] is not None else -1,
                "action_budget": run["action_budget"] if run["action_budget"] is not None else -1,
                "attempts": run["attempts"],
                "reset_on_failure": bool(run["reset_on_failure"]),
                "settlement_seconds": float(settlement["max_seconds"]),
            },
            ensure_ascii=False,
            separators=(",", ":"),
        )
        task_meta_sh = task_meta_json.replace("'", "'\"'\"'")

        # Copy canonical 5-file template skeleton
        shutil.copytree(self.template_dir, dest_dir)

        # 1. Populate environment/env/ with pure simulation runtime files
        env_dir = dest_dir / "environment"
        dest_env_code = env_dir / "env"
        shutil.copytree(
            task["env_dir"],
            dest_env_code,
            ignore=shutil.ignore_patterns(*AUTHORING_ONLY_ENV_FILES),
        )
        needed_assets = RUNTIME_SOURCE_ASSETS.get(task_id)
        if needed_assets and not task["is_harbor_source"]:
            assets_dir = dest_env_code / "assets"
            assets_dir.mkdir(parents=True, exist_ok=True)
            for fname in needed_assets:
                shutil.copy2(src_task_dir / "sources" / fname, assets_dir / fname)
            tjs = dest_env_code / "task.js"
            tjs.write_text(tjs.read_text(encoding="utf-8").replace("../sources/", "./assets/"), encoding="utf-8")

        df_tpl = (env_dir / "Dockerfile").read_text(encoding="utf-8")
        (env_dir / "Dockerfile").write_text(
            df_tpl.format(runtime_image=self.runtime_image),
            encoding="utf-8",
        )

        # 2. Populate solution/ (solve.sh + upstream solve.js / helper data)
        solve_tpl = (dest_dir / "solution" / "solve.sh").read_text(encoding="utf-8")
        (dest_dir / "solution" / "solve.sh").write_text(
            solve_tpl.replace("__TASK_META_SH__", task_meta_sh).replace("__ORACLE_TOKEN__", ORACLE_TOKEN),
            encoding="utf-8",
        )
        src_sol = src_task_dir / "solution"
        dest_sol = dest_dir / "solution"
        if src_sol.is_dir():
            for entry in sorted(src_sol.iterdir()):
                if entry.name in {"solve.sh", "solve.bat"}:
                    continue
                target = dest_sol / entry.name
                if entry.is_dir():
                    shutil.copytree(entry, target)
                else:
                    shutil.copy2(entry, target)

        # 3. Render tests/test.sh
        test_tpl = (dest_dir / "tests" / "test.sh").read_text(encoding="utf-8")
        (dest_dir / "tests" / "test.sh").write_text(
            test_tpl.replace("__TASK_META_SH__", task_meta_sh).replace("__VERIFIER_TOKEN__", VERIFIER_TOKEN),
            encoding="utf-8",
        )

        for rel in ("solution/solve.sh", "tests/test.sh"):
            _make_executable(dest_dir / rel)

        # 4. Render root instruction.md
        rendered = task["rendered_instruction"] if task["is_harbor_source"] else (task_prompt(brief).rstrip() + "\n")
        (dest_dir / "instruction.md").write_text(rendered, encoding="utf-8")

        # 5. Render root task.toml
        authors_toml = ", ".join(f'{{ name = {_toml_str(name)} }}' for name in AUTHORS)
        keywords = ["toy-challenge", meta["ability"], f"{run['clock']}-clock", "visual-agent"]
        keywords_toml = ", ".join(_toml_str(k) for k in keywords)
        opt_lines = []
        if meta.get("toy"):
            opt_lines.append(f'toy = {_toml_str(str(meta["toy"]))}')
        if meta.get("source"):
            opt_lines.append(f'source = {_toml_str(str(meta["source"]))}')
        optional_metadata_lines = ("\n".join(opt_lines) + "\n") if opt_lines else ""

        settlement_seconds = float(settlement["max_seconds"])
        verifier_timeout = max(300.0, settlement_seconds * 4.0 + 180.0)
        toml_tpl = (dest_dir / "task.toml").read_text(encoding="utf-8")
        (dest_dir / "task.toml").write_text(
            toml_tpl.format(
                task_id=task_id,
                authors_toml=authors_toml,
                description_toml=_toml_str(meta["title"]),
                keywords_toml=keywords_toml,
                original_task_id_toml=_toml_str(task["id"]),
                original_version_toml=_toml_str(str(meta["version"])),
                ability_toml=_toml_str(meta["ability"]),
                dimension_toml=_toml_str(meta["dimension"]),
                clock_toml=_toml_str(run["clock"]),
                interval=run["interval"],
                step_budget=run["step_budget"] if run["step_budget"] is not None else -1,
                action_budget=run["action_budget"] if run["action_budget"] is not None else -1,
                reset_on_failure="true" if run["reset_on_failure"] else "false",
                settlement_seconds=f"{settlement_seconds:g}",
                optional_metadata_lines=optional_metadata_lines,
                verifier_timeout=f"{verifier_timeout:.1f}",
                verifier_token=VERIFIER_TOKEN,
                oracle_token=ORACLE_TOKEN,
                runtime_image_toml=_toml_str(self.runtime_image),
                task_meta_toml=_toml_str(task_meta_json),
            ),
            encoding="utf-8",
        )
        return dest_dir

    def run(self) -> list[Path]:
        self.output_dir.mkdir(parents=True, exist_ok=True)
        src_root, tmp = self._resolve_source_repo()
        try:
            task_dirs = self._select_task_dirs(src_root / "tasks")
            return [self.generate_task(td) for td in task_dirs]
        finally:
            if tmp is not None:
                tmp.cleanup()
