#!/usr/bin/env bash
set -euo pipefail
export TOY_TASK_ID="${TOY_TASK_ID:-current}"
export TOY_SIM_URL="${TOY_SIM_URL:-http://127.0.0.1:8000}"
if [ -z "${TOY_TASK_META:-}" ]; then export TOY_TASK_META='{"id":"temporal-timing-hotwheels-hypersphere-crash","version":"0.7.1-distributed-single","title":"Hot Wheels Hypersphere Crash · Add one car to distributed traffic","ability":"induction","dimension":"temporal","clock":"fixed","clocks":["fixed"],"interval":0.25,"step_budget":40,"action_budget":-1,"attempts":1,"reset_on_failure":true,"settlement_seconds":30.0}'; fi
export TOY_VERIFIER_TOKEN="${TOY_VERIFIER_TOKEN:-toy-challenge-verifier-secret}"
python3 /usr/local/bin/toy_client.py verify --output-dir /logs/verifier
test -f /logs/verifier/reward.txt
