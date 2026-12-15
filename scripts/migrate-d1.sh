#!/usr/bin/env bash
# Usage: scripts/migrate-d1.sh <database-name>
# Creates the D1 database if it is missing, then applies migrations/ to it.
# Prints the database ID on stdout; migration output goes to stderr.
# `pnpm exec` finds cf in CI, where it is a project dependency, not on PATH.
set -euo pipefail
name="$1"
id=$(pnpm exec cf d1 list | jq -r --arg n "$name" '.[] | select(.name == $n) | .uuid')
if [ -z "$id" ]; then
  id=$(pnpm exec cf d1 create --name "$name" | jq -r ".uuid")
fi
pnpm exec cf d1 migrations apply "$id" >&2
echo "$id"
