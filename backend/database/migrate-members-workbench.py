"""Add member accounts without changing existing surveys or answer records."""
import json
from pathlib import Path
import grt
root=Path(__file__).resolve().parents[1]
target=root/'.local/member-schema-result.json'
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
    def snapshot():return {table:count('SELECT CAST(COUNT(*) AS CHAR) FROM survey_db.'+table) for table in ['quiz','question','question_option','quiz_submission','quiz_answer_detail']}
    before=snapshot();write(status='running',before=before)
    sql=(root/'database/04-member-account.sql').read_text(encoding='utf-8')
    sql='\n'.join(line for line in sql.splitlines() if not line.lstrip().startswith('--'))
    for statement in sql.split(';'):
        if statement.strip():editor.executeManagementCommand(statement.strip(),1)
    if not count("SELECT CAST(COUNT(*) AS CHAR) FROM information_schema.COLUMNS WHERE TABLE_SCHEMA='survey_db' AND TABLE_NAME='quiz_submission' AND COLUMN_NAME='member_id'"):
        editor.executeManagementCommand('ALTER TABLE survey_db.quiz_submission ADD COLUMN member_id BIGINT NULL AFTER quiz_id',1)
    if not count("SELECT CAST(COUNT(*) AS CHAR) FROM information_schema.STATISTICS WHERE TABLE_SCHEMA='survey_db' AND TABLE_NAME='quiz_submission' AND INDEX_NAME='idx_submission_member'"):
        editor.executeManagementCommand('ALTER TABLE survey_db.quiz_submission ADD INDEX idx_submission_member(member_id,id)',1)
    if not count("SELECT CAST(COUNT(*) AS CHAR) FROM information_schema.TABLE_CONSTRAINTS WHERE CONSTRAINT_SCHEMA='survey_db' AND TABLE_NAME='quiz_submission' AND CONSTRAINT_NAME='fk_submission_member'"):
        editor.executeManagementCommand('ALTER TABLE survey_db.quiz_submission ADD CONSTRAINT fk_submission_member FOREIGN KEY(member_id) REFERENCES survey_db.member_account(id) ON DELETE RESTRICT',1)
    after=snapshot()
    if before!=after:raise RuntimeError('Existing data counts changed; review required')
    write(status='complete',before=before,after=after)
try:main()
except Exception as error:write(status='failed',error=str(error))
