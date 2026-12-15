#!/usr/bin/env bash
set -euo pipefail
solution_dir="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd)"
export TOY_TASK_ID="${TOY_TASK_ID:-current}"
export TOY_SIM_URL="${TOY_SIM_URL:-http://127.0.0.1:8000}"
if [ -z "${TOY_TASK_META:-}" ]; then export TOY_TASK_META='__TASK_META_SH__'; fi
export TOY_ORACLE_TOKEN="${TOY_ORACLE_TOKEN:-__ORACLE_TOKEN__}"
python3 /usr/local/bin/toy_client.py oracle --solution-dir "$solution_dir"
