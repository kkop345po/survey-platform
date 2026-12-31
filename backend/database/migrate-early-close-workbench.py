"""Add the early-close timestamp using an authenticated Workbench editor."""
import json
from pathlib import Path
import grt
root=Path(__file__).resolve().parents[1]
target=root/'.local/early-close-schema-result.json'
def write(**value):target.write_text(json.dumps(value),encoding='utf-8')
def main():
    editor=None
    for candidate in grt.root.wb.sqlEditors:
        try:
            result=candidate.executeQuery('SELECT CURRENT_USER()',1)
            if result.goToFirstRow() and result.stringFieldValue(0)=='root@localhost':editor=candidate;break
        except Exception:continue
    if editor is None:write(status='needs_connection');return
    def scalar(sql):
        result=editor.executeQuery(sql,1)
        if not result.goToFirstRow():raise RuntimeError('Expected scalar query')
        return result.stringFieldValue(0)
    def count(sql):return int(scalar(sql))
    def snapshot():return {table:count('SELECT CAST(COUNT(*) AS CHAR) FROM survey_db.'+table) for table in ['quiz','question','question_option','quiz_submission','quiz_answer_detail','member_account','member_quiz']}
    before=snapshot();write(status='running',before=before)
    exists=count("SELECT CAST(COUNT(*) AS CHAR) FROM information_schema.columns WHERE table_schema='survey_db' AND table_name='member_quiz' AND column_name='closed_at'")
    if not exists:editor.executeManagementCommand('ALTER TABLE survey_db.member_quiz ADD COLUMN closed_at DATETIME NULL',1)
    after=snapshot()
    if before!=after:raise RuntimeError('Existing data counts changed; review required')
    write(status='complete',before=before,after=after)
try:main()
except Exception as error:write(status='failed',error=str(error))
