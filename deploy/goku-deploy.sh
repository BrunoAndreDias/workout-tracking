#!/bin/sh
set -eu

deploy() {
  REPO=https://github.com/BrunoAndreDias/workout-tracking.git
  APPS=$HOME/apps
  APP=$APPS/treino
  SRC=$APPS/treino-src.git
  NEXT=$APPS/treino.next
  DB=$HOME/data/treino.sqlite
  BACKUPS=$HOME/backups

  [ -d "$SRC" ] || git clone -q --bare "$REPO" "$SRC"
  git -C "$SRC" fetch -q origin +main:main
  REV=$(git -C "$SRC" rev-parse main)
  if [ "$(cat "$APP/REVISION" 2>/dev/null || true)" = "$REV" ]; then
    echo "Treino is already on $REV"
    return 0
  fi

  echo "Building $REV"
  rm -rf "$NEXT"
  mkdir -p "$NEXT"
  git -C "$SRC" archive main | tar -xf - -C "$NEXT"
  echo "$REV" > "$NEXT/REVISION"
  (cd "$NEXT" && npm ci --include=dev --ignore-scripts --no-audit --no-fund --loglevel=error && npm run --silent build)

  SNAP=$BACKUPS/treino-predeploy-$(date +%Y%m%d-%H%M%S).sqlite
  node --no-warnings -e 'new (require("node:sqlite").DatabaseSync)(process.argv[1]).exec(`VACUUM INTO '"'"'${process.argv[2]}'"'"'`)' "$DB" "$SNAP"
  ls -1t "$BACKUPS"/treino-predeploy-*.sqlite | tail -n +6 | xargs rm -f

  rm -rf "$APP.old"
  mv "$APP" "$APP.old"
  mv "$NEXT" "$APP"
  if restart && healthy; then
    echo "Treino is running $REV"
  else
    echo "Treino did not come up on $REV; rolling back" >&2
    rm -rf "$NEXT"
    mv "$APP" "$NEXT"
    mv "$APP.old" "$APP"
    restart && healthy
    return 1
  fi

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

healthy() {
  for _ in $(seq 1 15); do
    curl -sf -o /dev/null http://127.0.0.1:4173/ && curl -sf -o /dev/null http://127.0.0.1:4173/api/stores && return 0
    sleep 1
  done
  return 1
}

exec 9>"$HOME/.treino-deploy.lock"
flock -n 9 || { echo "Another deploy is running"; exit 0; }
deploy
