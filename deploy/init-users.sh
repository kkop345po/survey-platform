#!/bin/sh
(
set -eu
password=$(cat /run/secrets/spring.flyway.password)
case "$password" in *[!A-Za-z0-9+/=]*) echo 'Invalid migration password encoding' >&2; exit 1;; esac
MYSQL_PWD=$(cat /run/secrets/mysql_root_password) mysql --user=root <<SQL
REVOKE ALL PRIVILEGES, GRANT OPTION FROM 'survey_app'@'%';
GRANT SELECT, INSERT, UPDATE, DELETE ON survey_db.* TO 'survey_app'@'%';
CREATE USER 'survey_migrator'@'%' IDENTIFIED BY '$password';
GRANT ALL PRIVILEGES ON survey_db.* TO 'survey_migrator'@'%';
SQL
)
