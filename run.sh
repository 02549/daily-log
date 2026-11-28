#!/bin/sh
mkdir -p data
[ -f data/log.json ] || echo "[]" > data/log.json
docker compose up -d --build