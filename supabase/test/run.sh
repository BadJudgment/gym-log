#!/usr/bin/env bash
# Spins up a throwaway Postgres, adds a minimal stand-in for Supabase's auth schema,
# loads schema.sql and runs the security tests.
set -euo pipefail
here="$(cd "$(dirname "$0")" && pwd)"
bin="$(ls -d /usr/lib/postgresql/*/bin | tail -1)"
dir="$(mktemp -d)"
trap '"$bin/pg_ctl" -D "$dir/data" stop -m immediate >/dev/null 2>&1 || true; rm -rf "$dir"' EXIT
run() { if [ "$(id -u)" = 0 ]; then chown -R postgres "$dir"; su postgres -c "$*"; else bash -c "$*"; fi; }
run "'$bin/initdb' -D '$dir/data' -A trust -U postgres >/dev/null"
run "'$bin/pg_ctl' -D '$dir/data' -o '-k $dir -p 54329 -c listen_addresses=' -l '$dir/log' start >/dev/null"
psql=(psql -h "$dir" -p 54329 -U postgres -q -t -v ON_ERROR_STOP=1)
"${psql[@]}" <<'SQL'
create role anon nologin; create role authenticated nologin;
create schema auth;
create table auth.users (id uuid primary key);
create function auth.uid() returns uuid language sql stable as
  $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
grant usage on schema auth to anon, authenticated;
grant execute on function auth.uid() to anon, authenticated;
grant usage on schema public to anon, authenticated;
alter default privileges in schema public grant all on tables to anon, authenticated;
alter default privileges in schema public grant all on sequences to anon, authenticated;
SQL
"${psql[@]}" -f "$here/../schema.sql"
"${psql[@]}" -f "$here/rls_test.sql"
