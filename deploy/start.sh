#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
command -v docker >/dev/null || { echo 'Install Docker Engine and Compose first.' >&2; exit 1; }
command -v openssl >/dev/null || { echo 'Install OpenSSL for first-time secret generation.' >&2; exit 1; }
umask 077
mkdir -p .local/container-secrets
chmod 700 .local/container-secrets
for name in mysql_root_password spring.datasource.password spring.flyway.password survey.admin.key; do
    target=".local/container-secrets/$name"
    if [ ! -e "$target" ]; then
        (set -C; openssl rand -base64 32 | tr -d '\n' > "$target")
    fi
    test -s "$target" || { echo 'An empty secret file exists; restore the private secret backup.' >&2; exit 1; }
    # Compose file-backed secrets retain host permissions. The private parent
    # prevents other host users traversing; non-root containers can read mounts.
    chmod 444 "$target"
done
docker compose up --build -d
