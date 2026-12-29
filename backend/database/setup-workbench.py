"""Run with MySQL Workbench --run-script, reusing an existing root SQL editor.

Creates only survey_db and a dedicated DML account. Never resets an existing
account's password. Generated credentials stay in the ignored .local directory.
"""
import json
import secrets
from pathlib import Path

import grt

ROOT = Path(__file__).resolve().parent.parent
LOCAL = ROOT / ".local"
LOCAL.mkdir(exist_ok=True)
RESULT = LOCAL / "mysql-setup-result.json"
PROPERTIES = LOCAL / "mysql.properties"
CLIENT = LOCAL / "mysql-client.cnf"


def report(**values):
    RESULT.write_text(json.dumps(values, ensure_ascii=False), encoding="utf-8")


def scalar(editor, sql):
    result = editor.executeQuery(sql, 1)
    return result.stringFieldValue(0) if result.goToFirstRow() else None


def account_exists(editor, username):
    return scalar(editor, "SELECT COUNT(*) FROM mysql.user WHERE User = '%s' AND Host = 'localhost'" % username) != "0"


def main():
    report(status="running", stage="find_connection")
    editor = None
    for candidate in grt.root.wb.sqlEditors:
        try:
            if scalar(candidate, "SELECT CURRENT_USER()") == "root@localhost":
                editor = candidate
                break
        except Exception:
            continue
    if editor is None:
        report(status="needs_connection", message="Open the existing local root SQL editor first.")
        return

    # If this script has already set up a credential, preserve it.
    username = "survey_app"
    password = None
    if PROPERTIES.exists():
        values = dict(line.split("=", 1) for line in PROPERTIES.read_text(encoding="utf-8").splitlines() if "=" in line and not line.startswith("#"))
        username = values.get("spring.datasource.username", "survey_app")
        password = values.get("spring.datasource.password")
        if not username.replace("_", "").isalnum():
            raise ValueError("Unexpected local account name")
    else:
        suffix = 1
        while account_exists(editor, username):
            username = "survey_app_%d" % suffix
            suffix += 1

    if not password:
        password = "Sv9!" + secrets.token_urlsafe(30)

    report(status="running", stage="create_database")
    database_existed = scalar(editor, "SELECT COUNT(*) FROM information_schema.SCHEMATA WHERE SCHEMA_NAME = 'survey_db'") != "0"
    editor.executeManagementCommand("CREATE DATABASE IF NOT EXISTS survey_db CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci", 1)

    created_account = not account_exists(editor, username)
    if created_account:
        report(status="running", stage="create_account")
        # Generated passwords contain no SQL quote or backslash characters.
        if "'" in password or "\\" in password or "\n" in password:
            raise ValueError("Unexpected password characters")
        editor.executeManagementCommand("CREATE USER '%s'@'localhost' IDENTIFIED BY '%s'" % (username, password), 1)

    report(status="running", stage="grant_database_permissions")
    editor.executeManagementCommand("GRANT SELECT, INSERT, UPDATE, DELETE ON survey_db.* TO '%s'@'localhost'" % username, 1)

    PROPERTIES.write_text(
        "# Local-only generated credentials. Do not commit or share.\n"
        "spring.datasource.username=%s\n"
        "spring.datasource.password=%s\n" % (username, password), encoding="utf-8")
    CLIENT.write_text(
        "[client]\nhost=localhost\nport=3306\nuser=%s\npassword=%s\ndatabase=survey_db\n" % (username, password), encoding="utf-8")
    report(status="configured", database="survey_db", username=username,
           database_created=not database_existed, account_created=created_account)


try:
    main()
except Exception as error:
    # Never put a password or SQL statement containing credentials into output.
    report(status="failed", error_type=type(error).__name__)
