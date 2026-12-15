# Pure runtime-only Docker image for Toy Challenge Harbor tasks (ZERO tasks baked in).
# Build from the repository root:
#   docker build -t ghcr.io/bijiaxihh/toy-challenge-runtime:v1 -f docker/runtime.Dockerfile .
FROM mcr.microsoft.com/playwright/python:v1.58.0-noble

WORKDIR /opt/toy-challenge

COPY pyproject.toml README.md /opt/toy-challenge/
COPY toychest /opt/toy-challenge/toychest
COPY src /opt/toy-challenge/src

RUN pip install --no-cache-dir "playwright==1.58.0" /opt/toy-challenge \
    && cp /opt/toy-challenge/src/toy_challenge/client.py /usr/local/bin/toy_client.py \
    && chmod +x /usr/local/bin/toy_client.py \
    && mkdir -p /sim_tasks /workspace

ENV PYTHONUNBUFFERED=1
WORKDIR /workspace
CMD ["sleep", "infinity"]
