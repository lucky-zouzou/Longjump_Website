#!/usr/bin/env bash
# Runs on the existing production server, after source extraction to app.new.
# No database rollback: additive migrations preserve inquiries received during
# deployment. A verified snapshot is retained for deliberate disaster recovery.
set +x
set -euo pipefail
cd /opt/loongjump-website
guard_file=secrets/turnstile.env
guard_dir="$(mktemp -d secrets/.turnstile.XXXXXXXX)"
trap 'rm -f "$guard_dir/next" "$guard_dir/previous"; rmdir "$guard_dir"' EXIT
if [[ "${LOONGJUMP_TURNSTILE_STDIN:-}" == 1 ]]; then
  IFS= read -r site
  IFS= read -r private_key
  [[ "$site" =~ ^[A-Za-z0-9_-]{12,100}$ && "$private_key" =~ ^[A-Za-z0-9_-]{20,200}$ ]] ||
    { echo "Invalid Turnstile input"; exit 1; }
  (umask 077; printf 'TURNSTILE_SITE_KEY=%s\nTURNSTILE_SECRET_KEY=%s\n' "$site" "$private_key" > "$guard_dir/next")
  unset site private_key
else
  # A manual redeploy must keep the provisioned pair.
  install -m 600 "$guard_file" "$guard_dir/next"
fi
release="$(date -u +%Y%m%dT%H%M%SZ)"
previous_image="$(docker inspect --format '{{.Image}}' loongjump-web)"
docker tag "$previous_image" "loongjump-website:rollback-$release"
if [ -n "${LOONGJUMP_PREBUILT_IMAGE:-}" ]; then
  docker image inspect "$LOONGJUMP_PREBUILT_IMAGE" >/dev/null
  docker tag "$LOONGJUMP_PREBUILT_IMAGE" "loongjump-website:release-$release"
else
  docker build -t "loongjump-website:release-$release" app.new
fi
# No customer traffic or data mounts. Check the key against Cloudflare before
# making any changes to the running service or its credential file.
docker run --rm --network loong-jump-v17_default --env-file "$guard_dir/next" \
  "loongjump-website:release-$release" node scripts/verify-turnstile.mjs
# Each deployment uses a separate backup directory, even within the same day.
docker exec loongjump-web node server/cli.mjs backup --output "/backups/predeploy-$release"
cp compose.yaml "compose.previous-$release.yaml"
if [ -f "$guard_file" ]; then install -m 600 "$guard_file" "$guard_dir/previous"; fi
rollback() {
  echo "Deployment failed; restoring previous application image and source."
  if [ -f "$guard_dir/previous" ]; then
    mv -f "$guard_dir/previous" "$guard_file"
  else
    rm -f "$guard_file"
  fi
  if [ -d app ]; then mv app "app.failed-$release"; fi
  mv "app.previous-$release" app
  cp "compose.previous-$release.yaml" compose.yaml
  docker tag "$previous_image" loongjump-website:current
  printf 'services:\n  web:\n    image: loongjump-website:rollback-%s\n' "$release" > "rollback-$release.yaml"
  docker compose -f compose.yaml -f "rollback-$release.yaml" up -d --no-build
  exit 1
}
mv app "app.previous-$release"
mv app.new app || rollback
cp app/compose.yaml compose.yaml || rollback
mv -f "$guard_dir/next" "$guard_file" || rollback
docker tag "loongjump-website:release-$release" loongjump-website:current || rollback
docker compose up -d --no-build || rollback
healthy=false
for attempt in $(seq 1 45); do
  status="$(docker inspect --format '{{.State.Health.Status}}' loongjump-web 2>/dev/null || true)"
  if [ "$status" = healthy ]; then healthy=true; break; fi
  sleep 4
done
[ "$healthy" = true ] || rollback
if [ -n "${LOONGJUMP_EXPECTED_REVISION:-}" ]; then
  actual_revision="$(docker inspect --format '{{index .Config.Labels "org.opencontainers.image.revision"}}' loongjump-web)"
  [ "$actual_revision" = "$LOONGJUMP_EXPECTED_REVISION" ] || rollback
  echo "Running revision: $actual_revision"
fi
curl -fsS --retry 3 -H 'Cache-Control: no-cache' https://loongjump.com/ |
  docker exec -i loongjump-web node scripts/verify-turnstile.mjs --html || rollback
curl -fsS --retry 3 https://loongjump.com/api/public/content | python3 -c 'import json,sys;d=json.load(sys.stdin);assert isinstance(d["content"],list) and "settings" in d' || rollback
curl -fsS --retry 3 -o /dev/null https://loongjump.com/manage/manifest.webmanifest || rollback
docker exec loongjump-web node scripts/verify-admin-sync.mjs || rollback
echo "Deployment verified: $release; previous source, image and database backup retained."
