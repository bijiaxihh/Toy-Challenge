#!/usr/bin/env bash
set -euo pipefail
export TOY_TASK_ID="${TOY_TASK_ID:-current}"
export TOY_SIM_URL="${TOY_SIM_URL:-http://127.0.0.1:8000}"
if [ -z "${TOY_TASK_META:-}" ]; then export TOY_TASK_META='{"id":"induction-meffert-gear-cube-extreme","version":"0.3.0-permutation","title":"Meffert'"'"'s Gear Cube Extreme · Restore every face","ability":"induction","dimension":"spatial","clock":"action","clocks":["action"],"interval":0.05,"step_budget":40,"action_budget":-1,"attempts":1,"reset_on_failure":true,"settlement_seconds":30.0}'; fi
export TOY_VERIFIER_TOKEN="${TOY_VERIFIER_TOKEN:-toy-challenge-verifier-secret}"
python3 /usr/local/bin/toy_client.py verify --output-dir /logs/verifier
test -f /logs/verifier/reward.txt
