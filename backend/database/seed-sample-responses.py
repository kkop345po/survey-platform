"""為既有五份中文問卷各保留 12 筆可辨識的虛構作答；重跑不重複新增。"""
import argparse
import http.cookiejar
import json
from pathlib import Path
import urllib.error
import urllib.parse
import urllib.request

parser = argparse.ArgumentParser()
parser.add_argument('--base', default='http://127.0.0.1:8080')
args = parser.parse_args()
root = Path(__file__).resolve().parents[1]
targets = json.loads((root / '.local/sample-surveys-result.json').read_text(encoding='utf-8'))
if len(targets) != 5 or len({row['id'] for row in targets}) != 5:
    raise RuntimeError('Expected five distinct sample questionnaires')
config = (root / '.local/admin.properties').read_text(encoding='utf-8')
key = next(line.split('=', 1)[1].strip() for line in config.splitlines() if line.startswith('survey.admin.key='))
opener = urllib.request.build_opener(urllib.request.HTTPCookieProcessor(http.cookiejar.CookieJar()))

def call(path, body=None, method='GET'):
    request = urllib.request.Request(args.base + path, method=method,
        data=None if body is None else json.dumps(body, ensure_ascii=False).encode('utf-8'),
        headers={'Content-Type': 'application/json', 'X-Survey-Request': '1'})
    try:
        with opener.open(request, timeout=20) as response:
            result = json.load(response)
    except urllib.error.HTTPError as error:
        try:
            message = json.load(error).get('message', 'API request failed')
        except (ValueError, AttributeError):
            message = 'API request failed'
        raise RuntimeError(f'HTTP {error.code}: {message}') from None
    if not result['success']:
        raise RuntimeError(result['message'])
    return result['data']

comments = [
    ['希望增加 Angular 表單與 API 串接的練習。', '範例清楚，期待更多完整專案示範。',
     '希望每個章節都附上課後練習題。', '想學習如何閱讀錯誤訊息與除錯。',
     '手機版排版與 CSS 練習很有幫助。', '希望能有程式碼討論與提問時間。'],
    ['希望保留自由活動時間，讓行程更輕鬆。', '推薦安排海邊景點與在地美食。',
     '希望交通時間不要太長。', '兩天一夜很適合，住宿附近方便散步最好。',
     '希望有輕鬆與進階兩種活動可以選擇。', '期待文化導覽與手作體驗。'],
    ['希望每季安排一次輕鬆的團隊交流。', '桌遊與解謎活動很有吸引力。',
     '建議提前公布日期，方便安排時間。', '想參加戶外踏青或公益活動。',
     '希望活動地點靠近大眾運輸。', '小型分組活動比較容易認識新朋友。'],
    ['即時搜尋很方便，希望保留這個功能。', '送出前確認內容讓人比較安心。',
     '希望手機上的按鈕再大一點。', '統計圖表清楚，想看到更多比較方式。',
     '錯誤提示若能指出欄位位置會更容易修正。', '整體流程順暢，版面閱讀很舒服。'],
    ['希望整理共用文件與新手操作指南。', '明確的工作分工能減少重複溝通。',
     '建議會議先列議程並控制時間。', '希望休息區可以提供更多交流空間。',
     '定期同步進度能幫助跨團隊合作。', '清楚的需求與驗收條件對協作很有幫助。'],
]

# 先確認全部目標仍是原本的問卷，且目前能作答，再開始寫入。
quizzes = []
for target in targets:
    quiz = call(f"/api/quizzes/{int(target['id'])}")
    if quiz['title'] != target['title'] or quiz['status'] != '進行中' or len(quiz['questions']) < 5:
        raise RuntimeError(f"問卷 {target['id']} 已變更或未開放，請先確認後再產生測試作答。")
    quizzes.append(quiz)

result = []
call('/api/admin/session', {'key': key}, 'POST')
try:
    for quiz_index, quiz in enumerate(quizzes):
        quiz_id = quiz['id']
        prefix = f'dq-sample-q{quiz_id}-'
        search = urllib.parse.urlencode({'keyword': prefix, 'size': 100})
        listing = call(f'/api/admin/quizzes/{quiz_id}/submissions?{search}')
        existing_rows = list(listing['content'])
        for page in range(1, listing['totalPages']):
            existing_rows.extend(call(f'/api/admin/quizzes/{quiz_id}/submissions?{search}&page={page}')['content'])
        existing = {row['email'].lower(): row for row in existing_rows}
        created = 0
        kept = 0
        ids = []
        for index in range(12):
            email = f'{prefix}{index + 1:02d}@example.com'
            name = f'測試填答者 {index + 1:02d}（虛構）'
            if email in existing:
                if existing[email]['name'] != name:
                    raise RuntimeError('測試 Email 已被其他紀錄使用，保留原資料並停止。')
                ids.append(existing[email]['id'])
                kept += 1
                continue
            answers = []
            for question_index, question in enumerate(quiz['questions']):
                answer = {'questionId': question['id']}
                if question['type'] == 'TEXT':
                    # 保留部分選填題空白，讓詳情與圖表也能展示未作答的狀況。
                    if question['isRequired'] or index % 4 != 0:
                        answer['text'] = '[測試資料] ' + comments[quiz_index][(index + question_index) % 6]
                    else:
                        continue
                else:
                    options = question['options']
                    if question['type'] == 'SINGLE':
                        weighted = [0, 0, 1, 0, 2, 1, 3, 0, 1, 2, 0, 4]
                        selected = [(weighted[index] + question_index + quiz_index) % len(options)]
                    else:
                        amount = 1 + index % min(3, len(options))
                        start = (index + question_index + quiz_index) % len(options)
                        selected = [(start + offset) % len(options) for offset in range(amount)]
                    answer['optionIds'] = [options[value]['id'] for value in selected]
                answers.append(answer)
            receipt = call(f'/api/quizzes/{quiz_id}/submissions', {
                'version': quiz['version'], 'name': name, 'phone': '0900000000',
                'email': email, 'age': None if index % 4 == 0 else 20 + index * 3,
                'answers': answers,
            }, 'POST')
            ids.append(receipt['submissionId'])
            created += 1
        stats = call(f'/api/quizzes/{quiz_id}/statistics')
        details = call(f'/api/admin/quizzes/{quiz_id}/submissions/{ids[-1]}')
        if details['respondent']['name'] != '測試填答者 12（虛構）' or not details['answers']:
            raise RuntimeError('作答詳情驗證失敗')
        result.append({'quizId': quiz_id, 'title': quiz['title'], 'created': created,
            'existingTestResponses': kept, 'testResponseCount': len(ids),
            'totalSubmissionCount': stats['submissionCount'], 'submissionIds': ids})
        print(f"{quiz['title']}: 新增 {created} 筆，保留既有測試 {kept} 筆，目前共 {stats['submissionCount']} 筆作答")
    (root / '.local/sample-responses-result.json').write_text(json.dumps(result, ensure_ascii=False, indent=2), encoding='utf-8')
finally:
    call('/api/admin/session', method='DELETE')
