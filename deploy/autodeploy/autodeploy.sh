#!/usr/bin/env bash
# Runs every minute (toptierprep-autodeploy.timer). If main has a new commit and CI passed for it, pull it, rebuild
# the app and check https://ttprep.si answers. If the build or the check fails, go back to the previous version.
# No new commit: it exits at once. CI still running: it tries again next minute. CI failed: it skips that commit.
# Installed copy: /opt/toptierprep/autodeploy.sh (outside the checkout, so a reset never changes a running script).
set -uo pipefail

APP=/opt/toptierprep/app
ENV_FILE=/opt/toptierprep/app.env
STATE=/opt/toptierprep/autodeploy
LOG=/var/log/toptierprep-deploy.log
REPO=mansurjr/ttp
SITE=https://ttprep.si

mkdir -p "$STATE"
exec 9>"$STATE/lock"
flock -n 9 || exit 0 # a deploy is still running

log() { echo "$(date -Is) $*" >> "$LOG"; }
compose() { (cd "$APP/deploy" && docker compose -f docker-compose.app.yml --env-file "$ENV_FILE" "$@") >> "$LOG" 2>&1; }

cd "$APP" || exit 1
git fetch -q origin main 2>> "$LOG" || { log "git fetch failed"; exit 0; }
NEW=$(git rev-parse origin/main)
CUR=$(git rev-parse HEAD)
[ "$NEW" = "$CUR" ] && exit 0
[ -f "$STATE/skip-$NEW" ] && exit 0
SHORT=${NEW:0:7}

# Deploy only a commit whose CI passed. One API call per new commit, so the public rate limit is never reached.
RUNS=$(curl -fsS --max-time 15 -H "Accept: application/vnd.github+json" \
  "https://api.github.com/repos/$REPO/commits/$NEW/check-runs" 2>> "$LOG") || { log "GitHub API error for $SHORT"; exit 0; }
TOTAL=$(jq '.total_count' <<< "$RUNS")
WAITING=$(jq '[.check_runs[] | select(.status != "completed")] | length' <<< "$RUNS")
FAILED=$(jq '[.check_runs[] | select(.status == "completed" and ((.conclusion | IN("success", "skipped", "neutral")) | not))] | length' <<< "$RUNS")
if [ "$TOTAL" = "0" ] || [ "$WAITING" != "0" ]; then
  [ -f "$STATE/wait-$NEW" ] || { log "waiting for CI on $SHORT"; touch "$STATE/wait-$NEW"; }
  exit 0
fi
if [ "$FAILED" != "0" ]; then log "skip $SHORT: CI failed"; touch "$STATE/skip-$NEW"; exit 0; fi

log "deploy $SHORT (was ${CUR:0:7})"
docker image tag toptierprep-web:latest toptierprep-web:previous 2>/dev/null
git merge -q --ff-only "$NEW" || { log "skip $SHORT: cannot fast-forward"; touch "$STATE/skip-$NEW"; exit 0; }

rollback() {
  log "rollback to ${CUR:0:7}: $1"
  git -C "$APP" reset -q --hard "$CUR"
  docker image tag toptierprep-web:previous toptierprep-web:latest 2>/dev/null
  compose up -d --no-build
  touch "$STATE/skip-$NEW"
}

# A failed build leaves the running container alone; only the code goes back.
if ! compose up -d --build; then rollback "build failed"; exit 0; fi

for _ in $(seq 1 24); do
  code=$(curl -s -o /dev/null -w '%{http_code}' --max-time 10 "$SITE/")
  if [ "$code" = "200" ]; then
    log "live $SHORT"
    # Keep the installed copy of this script in step with the repo (a new file, so this running copy is untouched).
    install -m 755 "$APP/deploy/autodeploy/autodeploy.sh" /opt/toptierprep/autodeploy.sh
    rm -f "$STATE"/wait-*
    docker image prune -f > /dev/null 2>&1
    tail -n 5000 "$LOG" > "$LOG.tmp" && mv "$LOG.tmp" "$LOG"
    exit 0
  fi
  sleep 5
done
rollback "site did not answer 200 within 2 minutes"
