"""限定兩份已結束展示問卷，各新增十二筆歷史測試作答；可安全重跑。"""
import datetime as dt
import http.cookiejar
import json
from pathlib import Path
import subprocess
import urllib.request

ROOT = Path(__file__).resolve().parents[1]
opener = urllib.request.build_opener(urllib.request.HTTPCookieProcessor(http.cookiejar.CookieJar()))


def api(path, body=None, method='GET'):
    request = urllib.request.Request('http://127.0.0.1:8080' + path, method=method,
        data=None if body is None else json.dumps(body).encode(),
        headers={'Content-Type': 'application/json', 'X-Survey-Request': '1'})
    with opener.open(request, timeout=20) as response:
        result = json.load(response)
    assert result['success'], result['message']
    return result['data']


def sql(statement):
    return subprocess.run([
        'C:/Program Files/MySQL/MySQL Server 8.0/bin/mysql.exe',
        '--defaults-extra-file=.local/mysql-client.cnf', '--default-character-set=utf8mb4',
        '--batch', '--skip-column-names', '--database=survey_db'],
        cwd=ROOT, input=statement, encoding='utf-8', capture_output=True, check=True).stdout.strip()


def literal(value):
    return 'CONVERT(0x' + value.encode('utf-8').hex() + ' USING utf8mb4)'


targets = [
    (40, '上期課程回饋（已結束）', [
        '希望增加 Angular 表單實作。', '完整專案範例很實用。',
        '期待更多除錯教學。', '課後練習讓概念更清楚。',
        '希望增加 API 串接示範。', '教學節奏清楚，容易跟上。']),
    (41, '辦公環境滿意度（已結束）', [
        '希望增加安靜的討論空間。', '工作區採光很舒服。',
        '建議補充共用設備操作說明。', '希望會議能先準備議程。',
        '休息區有助於團隊交流。', '清楚分工讓合作更順暢。']),
]
quizzes = []
for quiz_id, title, comments in targets:
    quiz = api(f'/api/quizzes/{quiz_id}')
    assert quiz['title'] == title and quiz['status'] == '已結束'
    assert quiz['description'].startswith('[生命週期展示 v1]')
    assert len(quiz['questions']) == 6
    quizzes.append((quiz, comments))

before = sql('SELECT q.id,COUNT(s.id) FROM quiz q LEFT JOIN quiz_submission s '
             'ON s.quiz_id=q.id WHERE q.id NOT IN (40,41) GROUP BY q.id;')
statements = ['START TRANSACTION;']
created = {}
for quiz, comments in quizzes:
    quiz_id = int(quiz['id'])
    # 鎖定主檔，與正式送出作答及編輯流程使用相同鎖定順序。
    statements.append(f'SELECT id FROM quiz WHERE id={quiz_id} FOR UPDATE;')
    created[quiz_id] = 0
    for index in range(12):
        email = f'dq-ended-demo-q{quiz_id}-{index+1:02d}@example.com'
        name = f'歷史測試填答者 {index+1:02d}（虛構）'
        exists = sql(f'SELECT name FROM quiz_submission WHERE quiz_id={quiz_id} AND email_normalized={literal(email)} COLLATE utf8mb4_0900_as_cs;')
        if exists:
            assert exists == name, '測試 Email 已由其他資料使用，停止新增'
            continue
        day = dt.date.fromisoformat(quiz['endDate']) - dt.timedelta(days=11-index)
        assert day >= dt.date.fromisoformat(quiz['startDate'])
        statements.append(f'INSERT INTO quiz_submission(quiz_id,name,phone,email,age,submit_time) '
            f'VALUES({quiz_id},{literal(name)},\'0900000000\',{literal(email)},'
            f'{"NULL" if index % 4 == 0 else 22+index*2},\'{day} 10:{index*4:02d}:00\');')
        statements.append('SET @demo_submission_id=LAST_INSERT_ID();')
        for question_index, question in enumerate(quiz['questions']):
            question_id = int(question['id'])
            kind = question['type']
            if kind == 'TEXT':
                if not question['isRequired'] and index % 4 == 0:
                    continue
                values = [(None, '[測試資料／歷史展示] '+comments[index % len(comments)])]
            else:
                options = question['options']
                if kind == 'SINGLE':
                    weighted = [0,0,1,0,2,1,3,0,1,2,0,4]
                    indices = [(weighted[index]+question_index) % len(options)]
                else:
                    indices = [(index+question_index+offset) % len(options)
                               for offset in range(1+index % min(3,len(options)))]
                values = [(int(options[position]['id']), None) for position in indices]
            for option_id, text in values:
                statements.append('INSERT INTO quiz_answer_detail(submission_id,quiz_id,question_id,'
                    'question_type,selected_option_id,answer_text) VALUES('
                    f'@demo_submission_id,{quiz_id},{question_id},\'{kind}\','
                    f'{"NULL" if option_id is None else option_id},{"NULL" if text is None else literal(text)});')
        created[quiz_id] += 1
statements.append('COMMIT;')
# 同一交易寫入基本資料與所有答案；任何失敗均不提交。
sql('\n'.join(statements))
assert before == sql('SELECT q.id,COUNT(s.id) FROM quiz q LEFT JOIN quiz_submission s '
    'ON s.quiz_id=q.id WHERE q.id NOT IN (40,41) GROUP BY q.id;')

config = (ROOT/'.local/admin.properties').read_text(encoding='utf-8')
key = next(line.split('=',1)[1].strip() for line in config.splitlines()
           if line.startswith('survey.admin.key='))
api('/api/admin/session', {'key':key}, 'POST')
try:
    results = []
    for quiz, _ in quizzes:
        quiz_id = quiz['id']
        current = api(f'/api/quizzes/{quiz_id}')
        assert current == quiz, '問卷主檔不應變動'
        statistics = api(f'/api/quizzes/{quiz_id}/statistics')
        listing = api(f'/api/admin/quizzes/{quiz_id}/submissions?size=100')
        tests = [row for row in listing['content'] if row['email'].startswith(f'dq-ended-demo-q{quiz_id}-')]
        assert len(tests) == 12 and statistics['submissionCount'] >= 12
        for row in tests:
            detail = api(f'/api/admin/quizzes/{quiz_id}/submissions/{row["id"]}')
            assert detail['answers'] and detail['respondent']['name'].endswith('（虛構）')
        results.append({'quizId':quiz_id,'title':quiz['title'],'created':created[quiz_id],
                        'testResponses':len(tests),'totalResponses':statistics['submissionCount'],
                        'status':current['status']})
    (ROOT/'.local/ended-responses-result.json').write_text(
        json.dumps(results,ensure_ascii=False,indent=2),encoding='utf-8')
    print(json.dumps(results,ensure_ascii=False,indent=2))
finally:
    api('/api/admin/session',method='DELETE')
