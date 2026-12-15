#!/usr/bin/env bash
set -euo pipefail
export TOY_TASK_ID="${TOY_TASK_ID:-current}"
export TOY_SIM_URL="${TOY_SIM_URL:-http://127.0.0.1:8000}"
if [ -z "${TOY_TASK_META:-}" ]; then export TOY_TASK_META='__TASK_META_SH__'; fi
export TOY_VERIFIER_TOKEN="${TOY_VERIFIER_TOKEN:-__VERIFIER_TOKEN__}"
python3 /usr/local/bin/toy_client.py verify --output-dir /logs/verifier
test -f /logs/verifier/reward.txt
