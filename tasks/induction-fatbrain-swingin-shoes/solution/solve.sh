#!/usr/bin/env bash
set -euo pipefail
solution_dir="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd)"
export TOY_TASK_ID="${TOY_TASK_ID:-current}"
export TOY_SIM_URL="${TOY_SIM_URL:-http://127.0.0.1:8000}"
if [ -z "${TOY_TASK_META:-}" ]; then export TOY_TASK_META='{"id":"temporal-timing-fatbrain-swingin-shoes-standard-toss","version":"0.3.0-candidate","title":"Fat Brain Swingin’ Shoes · Ring twice as the target changes","ability":"induction","dimension":"temporal","clock":"fixed","clocks":["fixed"],"interval":0.25,"step_budget":40,"action_budget":-1,"attempts":1,"reset_on_failure":false,"settlement_seconds":30.0}'; fi
export TOY_ORACLE_TOKEN="${TOY_ORACLE_TOKEN:-toy-challenge-oracle-secret}"
python3 /usr/local/bin/toy_client.py oracle --solution-dir "$solution_dir"
