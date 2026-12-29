"""Apply the reviewed schema through an already authenticated Workbench editor."""
import json
from pathlib import Path
import grt

ROOT = Path(__file__).resolve().parent.parent
RESULT = ROOT / '.local' / 'mysql-schema-result.json'
EXPECTED = ['quiz', 'question', 'question_option', 'quiz_submission', 'quiz_answer_detail']


def write(**value):
    RESULT.write_text(json.dumps(value), encoding='utf-8')


def main():
    editor = None
    for candidate in grt.root.wb.sqlEditors:
        try:
            result = candidate.executeQuery('SELECT CURRENT_USER()', 1)
            if result.goToFirstRow() and result.stringFieldValue(0) == 'root@localhost':
                editor = candidate
                break
        except Exception:
            continue
    if editor is None:
        write(status='needs_connection')
        return
    # Remove full-line SQL comments, then split these static DDL statements.
    sql = (ROOT / 'database' / '03-create-survey-tables.sql').read_text(encoding='utf-8')
    sql = '\n'.join(line for line in sql.splitlines() if not line.lstrip().startswith('--'))
    statements = [part.strip() for part in sql.split(';') if part.strip()]
    completed = 0
    for statement in statements:
        write(status='running', completed=completed)
        editor.executeManagementCommand(statement, 1)
        completed += 1
    write(status='created', statements=completed, tables=EXPECTED)


try:
    main()
except Exception as error:
    write(status='failed', error=str(error))
