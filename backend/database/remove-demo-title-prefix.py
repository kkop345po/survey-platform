"""只移除問卷標題的【展示】前綴，保留問卷編號、題目、狀態及全部作答。可重跑。"""
import json
from pathlib import Path
import subprocess

ROOT = Path(__file__).resolve().parents[1]
PREFIX = '【展示】'

def sql(statement):
    return subprocess.run([
        'C:/Program Files/MySQL/MySQL Server 8.0/bin/mysql.exe',
        '--defaults-extra-file=.local/mysql-client.cnf', '--default-character-set=utf8mb4',
        '--batch', '--skip-column-names', '--database=survey_db'], cwd=ROOT,
        input=statement, encoding='utf-8', capture_output=True, check=True).stdout.strip()

def literal(value):
    return 'CONVERT(0x' + value.encode('utf-8').hex() + ' USING utf8mb4)'

tables = ['question', 'question_option', 'quiz_submission', 'quiz_answer_detail', 'member_account']
before = {name: sql(f'SELECT * FROM {name} ORDER BY id;') for name in tables}
quiz_columns = 'id,description,start_date,end_date,is_published,created_at'
original_quizzes = sql(f'SELECT {quiz_columns} FROM quiz ORDER BY id;')
targets = sql(f"SELECT id,HEX(title) FROM quiz WHERE title LIKE CONCAT({literal(PREFIX)},'%') ORDER BY id;")
changes = []
statements = ['START TRANSACTION;']
for line in targets.splitlines():
    if not line:
        continue
    quiz_id, encoded = line.split('\t')
    old = bytes.fromhex(encoded).decode('utf-8')
    assert old.startswith(PREFIX)
    title = old[len(PREFIX):].strip()
    assert title and int(quiz_id) > 0
    statements.append(f'UPDATE quiz SET title={literal(title)},version=version+1 WHERE id={int(quiz_id)} AND title={literal(old)};')
    changes.append({'id': int(quiz_id), 'title': title})
statements.append('COMMIT;')
sql('\n'.join(statements))
assert original_quizzes == sql(f'SELECT {quiz_columns} FROM quiz ORDER BY id;')
assert all(before[name] == sql(f'SELECT * FROM {name} ORDER BY id;') for name in tables)
assert sql(f"SELECT COUNT(*) FROM quiz WHERE title LIKE CONCAT({literal(PREFIX)},'%');") == '0'
# 同步種子設定，避免將來重跑時依舊標題重複建立。
for name in ['seed-lifecycle-surveys.py', 'seed-ended-responses.py']:
    path = ROOT / 'database' / name
    path.write_text(path.read_text(encoding='utf-8').replace(PREFIX, ''), encoding='utf-8')
for name in ['lifecycle-surveys-result.json', 'ended-responses-result.json']:
    path = ROOT / '.local' / name
    if path.exists():
        rows = json.loads(path.read_text(encoding='utf-8'))
        for row in rows:
            if isinstance(row.get('title'), str) and row['title'].startswith(PREFIX):
                row['title'] = row['title'][len(PREFIX):].strip()
        path.write_text(json.dumps(rows,ensure_ascii=False,indent=2),encoding='utf-8')
print(json.dumps({'renamed': changes, 'questionsAndResponsesUnchanged': True},ensure_ascii=False,indent=2))
