#!/bin/sh
set -eu

deploy() {
  REPO=https://github.com/BrunoAndreDias/workout-tracking.git
  APPS=$HOME/apps
  APP=$APPS/treino
  SRC=$APPS/treino-src.git
  NEXT=$APPS/treino.next
  FAILED=$APPS/treino.failed
  DB=$(unit_env WORKOUT_DB)
  BACKUPS=$HOME/backups

  [ -d "$SRC" ] || git clone -q --bare "$REPO" "$SRC"
  git -C "$SRC" fetch -q origin +main:main
  REV=$(git -C "$SRC" rev-parse main)
  if [ "$(cat "$APP/REVISION" 2>/dev/null || true)" = "$REV" ]; then
    echo "Treino is already on $REV"
    return 0
  fi
  if [ "$(cat "$FAILED" 2>/dev/null || true)" = "$REV" ]; then
    echo "$REV failed before; waiting for a new commit on main (delete $FAILED to retry)"
    return 0
  fi
  if [ -z "$DB" ]; then
    echo "Treino stays on the old copy: the treino unit sets no WORKOUT_DB, so there is no database to back up" >&2
    return 1
  fi
  if [ ! -f "$DB" ]; then
    echo "Treino stays on the old copy: $DB, the treino unit's WORKOUT_DB, does not exist" >&2
    return 1
  fi

  echo "Building $REV"
  rm -rf "$NEXT"
  mkdir -p "$NEXT"
  git -C "$SRC" archive main | tar -xf - -C "$NEXT"
  echo "$REV" > "$NEXT/REVISION"
  (cd "$NEXT" && npm ci --include=dev --ignore-scripts --no-audit --no-fund --loglevel=error && npm run --silent build) || {
    echo "$REV" > "$FAILED"
    echo "Treino stays on the old copy because $REV did not build" >&2
    return 1
  }

  SNAP=$BACKUPS/treino-predeploy-$(date +%Y%m%d-%H%M%S).sqlite
  (umask 077 && node --no-warnings -e 'new (require("node:sqlite").DatabaseSync)(process.argv[1], { readOnly: true }).prepare("VACUUM INTO ?").run(process.argv[2])' "$DB" "$SNAP")
  ls -1t "$BACKUPS"/treino-predeploy-*.sqlite | tail -n +6 | xargs rm -f

  rm -rf "$APP.old"
  mv "$APP" "$APP.old"
  mv "$NEXT" "$APP"
  if restart && healthy; then
    echo "Treino is running $REV"
  else
    echo "Treino did not come up on $REV; rolling back" >&2
    echo "$REV" > "$FAILED"
    rm -rf "$NEXT"
    mv "$APP" "$NEXT"
    mv "$APP.old" "$APP"
    restart && healthy
    return 1
  fi
  rm -f "$FAILED"

  mkdir -p "$HOME/.config/systemd/user"
  cp "$APP"/deploy/treino-deploy.service "$APP"/deploy/treino-deploy.timer "$HOME/.config/systemd/user/"
  systemctl --user daemon-reload
  systemctl --user enable --now treino-deploy.timer >/dev/null 2>&1
}

restart() {
  OLD=$(systemctl show -p MainPID --value treino)
  [ "$OLD" = 0 ] || kill "$OLD"
  for _ in $(seq 1 30); do
    sleep 1
    NOW=$(systemctl show -p MainPID --value treino)
    [ "$NOW" != 0 ] && [ "$NOW" != "$OLD" ] && return 0
  done
  return 1
}

# Prints the value the treino unit sets for the variable named in $1, or nothing when it sets none.
unit_env() (
  set -f
  for VAR in $(systemctl show -p Environment --value treino); do
    case $VAR in
      "$1"=*) echo "${VAR#"$1"=}"; return 0 ;;
    esac
  done
)

healthy() {
  PORT=$(unit_env PORT)
  URL=http://127.0.0.1:${PORT:-4173}
  for _ in $(seq 1 15); do
    curl -sf -o /dev/null "$URL/" && curl -sf -o /dev/null "$URL/api/stores" && return 0
    sleep 1
  done
  return 1
}

exec 9>"$HOME/.treino-deploy.lock"
flock -n 9 || { echo "Another deploy is running"; exit 0; }
deploy
