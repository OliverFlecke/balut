#!/usr/bin/env bash
# Usage: scripts/migrate-d1.sh <database-name>
# Creates the D1 database if it is missing, then applies migrations/ to it.
set -euo pipefail
name="$1"
id=$(cf d1 list | jq -r --arg n "$name" '.[] | select(.name == $n) | .uuid')
if [ -z "$id" ]; then
  id=$(cf d1 create --name "$name" | jq -r ".uuid")
fi
cf d1 migrations apply "$id"
