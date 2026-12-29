"""經管理 API 建立五份中文問卷；保留既有問卷，不新增虛構填答者。"""
import argparse
import datetime as dt
import http.cookiejar
import json
from pathlib import Path
import urllib.error
import urllib.request
from zoneinfo import ZoneInfo

parser=argparse.ArgumentParser()
parser.add_argument('--base',default='http://127.0.0.1:8080')
args=parser.parse_args()
root=Path(__file__).resolve().parents[1]
config=(root/'.local/admin.properties').read_text(encoding='utf-8')
key=next(line.split('=',1)[1].strip() for line in config.splitlines() if line.startswith('survey.admin.key='))
opener=urllib.request.build_opener(urllib.request.HTTPCookieProcessor(http.cookiejar.CookieJar()))
def call(path,body=None,method='GET'):
    request=urllib.request.Request(args.base+path,data=None if body is None else json.dumps(body,ensure_ascii=False).encode('utf-8'),method=method,
        headers={'Content-Type':'application/json','X-Survey-Request':'1'})
    try:
        with opener.open(request,timeout=20) as response: result=json.load(response)
    except urllib.error.HTTPError as error:
        try:message=json.load(error).get('message','API request failed')
        except (ValueError,AttributeError):message='API request failed'
        raise RuntimeError(f'HTTP {error.code}: {message}') from None
    if not result['success']:raise RuntimeError(result['message'])
    return result['data']

samples=json.loads((root/'database/sample-surveys.json').read_text(encoding='utf-8'))
assert len(samples)==5 and all(len(s['questions'])>=5 for s in samples)
call('/api/admin/session',{'key':key},'POST')
try:
    first=call('/api/admin/quizzes?size=100')
    existing=list(first['content'])
    for page in range(1,first['totalPages']):existing+=call(f'/api/admin/quizzes?size=100&page={page}')['content']
    # Java 伺服器與問卷規則都使用 Asia/Taipei；Windows 無 tzdata 時使用同等 UTC+8。
    try:zone=ZoneInfo('Asia/Taipei')
    except Exception:zone=dt.timezone(dt.timedelta(hours=8))
    today=dt.datetime.now(zone).date()
    result=[]
    for index,sample in enumerate(samples):
        previous=next((s for s in existing if s['title']==sample['title']),None)
        if previous:
            saved=previous;state='existing - preserved'
        else:
            saved=call('/api/admin/quizzes',{**sample,'startDate':str(today),'endDate':str(today+dt.timedelta(days=30+index*7)),'published':True,'version':None},'POST')
            state='created and published'
        result.append({'id':saved['id'],'title':saved['title'],'questionCount':len(sample['questions']),'state':state})
    (root/'.local/sample-surveys-result.json').write_text(json.dumps(result,ensure_ascii=False,indent=2),encoding='utf-8')
    print(json.dumps(result,ensure_ascii=False,indent=2))
finally:
    call('/api/admin/session',method='DELETE')
