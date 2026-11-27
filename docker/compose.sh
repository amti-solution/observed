#!/bin/sh
set -eu

project_dir=$(CDPATH= cd -- "$(dirname -- "$0")/.." && pwd)
cd "$project_dir"
settings_file=${OBSERVE_ENV_FILE:-.env.docker}
if [ ! -f "$settings_file" ]; then
  printf '%s\n' "Missing $settings_file. Run sh docker/setup.sh first." >&2
  exit 1
fi
database_mode=internal
if [ "${1:-}" = '--external' ]; then
  database_mode=external
  shift
fi

# Build configuration is opt-in; published-image installations need no source tree.
compose_files='-f compose.yaml'
if [ "$database_mode" = internal ]; then
  compose_files="$compose_files -f compose.postgres.yaml"
fi
for argument in "$@"; do
  if [ "$argument" = '--build' ] || [ "$argument" = build ]; then
    compose_files="$compose_files -f compose.build.yaml"
    break
  fi
done
# Only fixed, repository-owned file arguments are expanded here.
exec docker compose --env-file "$settings_file" $compose_files "$@"
