"""新增六份生命週期展示問卷；重跑不重複建立，也不修改既有問卷。"""
import datetime as dt
import http.cookiejar
import json
from pathlib import Path
import subprocess
import urllib.request

ROOT = Path(__file__).resolve().parents[1]
BASE = 'http://127.0.0.1:8080'
MARKER = '[生命週期展示 v1]'
opener = urllib.request.build_opener(
    urllib.request.HTTPCookieProcessor(http.cookiejar.CookieJar()))


def call(path, body=None, method='GET'):
    req = urllib.request.Request(BASE + path, method=method,
        data=None if body is None else json.dumps(body, ensure_ascii=False).encode(),
        headers={'Content-Type': 'application/json', 'X-Survey-Request': '1'})
    with opener.open(req, timeout=25) as response:
        result = json.load(response)
    if not result['success']:
        raise RuntimeError(result['message'])
    return result['data']


def mysql(sql):
    result = subprocess.run([
        r'C:/Program Files/MySQL/MySQL Server 8.0/bin/mysql.exe',
        '--defaults-extra-file=.local/mysql-client.cnf',
        '--default-character-set=utf8mb4', '--batch', '--skip-column-names',
        '--database=survey_db'], cwd=ROOT, input=sql, encoding='utf-8',
        capture_output=True, check=True)
    return result.stdout.strip()


def rows():
    first = call('/api/admin/quizzes?size=100')
    result = list(first['content'])
    for page in range(1, first['totalPages']):
        result.extend(call(f'/api/admin/quizzes?size=100&page={page}')['content'])
    return result


config = (ROOT / '.local/admin.properties').read_text(encoding='utf-8')
key = next(line.split('=', 1)[1].strip() for line in config.splitlines()
           if line.startswith('survey.admin.key='))
today = dt.datetime.now(dt.timezone(dt.timedelta(hours=8))).date()
samples = json.loads((ROOT / 'database/sample-surveys.json').read_text(encoding='utf-8'))
# 使用既有六題的完整內容，展示單選、複選與文字題。
specs = [
    ('新進同仁學習需求（草稿）', 0, 'draft', 0, 30),
    ('團隊旅遊提案（草稿）', 1, 'draft', 14, 45),
    ('春季活動預告（尚未開始）', 2, 'scheduled', 14, 35),
    ('網站改版意見募集（尚未開始）', 3, 'scheduled', 30, 60),
    ('上期課程回饋（已結束）', 0, 'ended', -45, -15),
    ('辦公環境滿意度（已結束）', 4, 'ended', -30, -7),
]

call('/api/admin/session', {'key': key}, 'POST')
try:
    before = mysql('SELECT q.id, COUNT(s.id) FROM quiz q LEFT JOIN quiz_submission s '
                   'ON s.quiz_id=q.id GROUP BY q.id;')
    existing = rows()
    output = []
    for title, sample_index, state, start, end in specs:
        previous = next((row for row in existing if row['title'] == title), None)
        if previous:
            output.append({'id': previous['id'], 'title': title, 'action': 'preserved'})
            continue
        sample = samples[sample_index]
        description = (f'{MARKER} 本問卷為展示資料，展示'
                       + {'draft': '未發布草稿，僅管理端可見，可編輯與刪除。',
                          'scheduled': '已發布但尚未開放，開始日期前不能填寫。',
                          'ended': '填寫期間已結束，可檢視題目與統計，不能新增作答。'}[state]
                       + '\n\n' + sample['description'])
        saved = call('/api/admin/quizzes', {
            'title': title, 'description': description, 'questions': sample['questions'],
            'startDate': str(today + dt.timedelta(days=max(start, 0))),
            'endDate': str(today + dt.timedelta(days=max(end, 0))),
            'published': state == 'scheduled', 'version': None}, 'POST')
        if state == 'ended':
            # 正常 API 保留「開始日期不得在過去」的規則。
            # 僅將這次新建、無作答且含展示標記的草稿轉為歷史展示資料。
            title_hex = title.encode().hex()
            marker_hex = MARKER.encode().hex()
            changed = mysql(f"UPDATE quiz SET start_date='{today + dt.timedelta(days=start)}', "
                f"end_date='{today + dt.timedelta(days=end)}', is_published=1, version=version+1 "
                f"WHERE id={int(saved['id'])} AND is_published=0 "
                f"AND title=CONVERT(0x{title_hex} USING utf8mb4) "
                f"AND description LIKE CONCAT(CONVERT(0x{marker_hex} USING utf8mb4),'%') "
                f"AND NOT EXISTS(SELECT 1 FROM quiz_submission WHERE quiz_id={int(saved['id'])}); "
                'SELECT ROW_COUNT();')
            if changed != '1':
                raise RuntimeError('歷史展示問卷的限定更新未成功')
        output.append({'id': saved['id'], 'title': title, 'state': state,
                       'questionCount': len(sample['questions']), 'action': 'created'})
    after = mysql('SELECT q.id, COUNT(s.id) FROM quiz q LEFT JOIN quiz_submission s '
                  'ON s.quiz_id=q.id GROUP BY q.id;')
    after_lines = set(after.splitlines())
    assert all(line in after_lines for line in before.splitlines()), '既有作答筆數出現差異'
    (ROOT / '.local/lifecycle-surveys-result.json').write_text(
        json.dumps(output, ensure_ascii=False, indent=2), encoding='utf-8')
    print(json.dumps(output, ensure_ascii=False, indent=2))
    print('Existing survey response counts preserved.')
finally:
    call('/api/admin/session', method='DELETE')
