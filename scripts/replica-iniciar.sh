#!/bin/sh
set -eu
if [ ! -f "$PGDATA/PG_VERSION" ]; then
  mkdir -p "$PGDATA"
  chown postgres:postgres "$PGDATA"
  chmod 700 "$PGDATA"
  gosu postgres pg_basebackup -h postgres -p 5432 -U "$PGUSER" -D "$PGDATA" -R -X stream -w
fi
exec gosu postgres postgres -D "$PGDATA" -c hot_standby=on
