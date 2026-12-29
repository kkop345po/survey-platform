"""Verify the real MySQL -> Spring Boot query path using temporary fixtures.
Use --keep for browser checks, then --cleanup. Never imports browser demo data.
"""
import argparse
import json
import secrets
import subprocess
import urllib.request
import urllib.parse
import urllib.error
from pathlib import Path

parser=argparse.ArgumentParser()
parser.add_argument('--mysql', default='mysql')
parser.add_argument('--base', default='http://localhost:8081')
parser.add_argument('--keep', action='store_true')
parser.add_argument('--cleanup', action='store_true')
args=parser.parse_args()
fixture_file=Path('.local/query-fixtures.json')

def sql(command):
    run=subprocess.run([args.mysql,'--defaults-extra-file=.local/mysql-client.cnf','--default-character-set=utf8mb4','--connect-timeout=5','--batch','--skip-column-names'],input=command.encode('utf-8'),stdout=subprocess.PIPE,stderr=subprocess.PIPE)
    if run.returncode: raise RuntimeError(run.stderr.decode('utf-8',errors='replace'))
    return run.stdout.decode('utf-8').strip()

def cleanup(fixture):
    ids=[fixture['quizId'],fixture['draftId'],fixture['futureId']]
    scope=','.join(str(int(i)) for i in ids)
    tag=fixture['tag']
    if not tag.isalnum(): raise ValueError('Invalid fixture marker')
    count=sql("SELECT COUNT(*) FROM quiz WHERE id IN (%s) AND title LIKE '%%qa-%s%%';" % (scope,tag))
    if count!='3': raise RuntimeError('Fixture ownership changed; refusing cleanup')
    sql('START TRANSACTION; DELETE FROM quiz_answer_detail WHERE quiz_id IN (%s); DELETE FROM quiz_submission WHERE quiz_id IN (%s); DELETE o FROM question_option o JOIN question q ON o.question_id=q.id WHERE q.quiz_id IN (%s); DELETE FROM question WHERE quiz_id IN (%s); DELETE FROM quiz WHERE id IN (%s); COMMIT;' % (scope,scope,scope,scope,scope))
    fixture_file.unlink()
    print('Temporary query fixtures removed; other data unchanged.')

if args.cleanup:
    cleanup(json.loads(fixture_file.read_text(encoding='utf-8')))
    raise SystemExit(0)
if fixture_file.exists(): raise RuntimeError('Previous fixtures exist; clean them up first')
tag=secrets.token_hex(5)
script="""
START TRANSACTION;
INSERT INTO quiz(title,description,start_date,end_date,is_published) VALUES('MySQL 串接驗證 qa-TAG','自動測試問卷，測試完成後移除',DATE_SUB(CURRENT_DATE,INTERVAL 1 DAY),DATE_ADD(CURRENT_DATE,INTERVAL 2 DAY),1);
SET @quiz=LAST_INSERT_ID();
INSERT INTO quiz(title,description,start_date,end_date,is_published) VALUES('不公開草稿 qa-TAG','測試完成後移除',CURRENT_DATE,DATE_ADD(CURRENT_DATE,INTERVAL 2 DAY),0);
SET @draft=LAST_INSERT_ID();
INSERT INTO quiz(title,description,start_date,end_date,is_published) VALUES('未來問卷 qa-TAG','測試完成後移除',DATE_ADD(CURRENT_DATE,INTERVAL 5 DAY),DATE_ADD(CURRENT_DATE,INTERVAL 10 DAY),1);
SET @future=LAST_INSERT_ID();
INSERT INTO question(quiz_id,question_no,title,type,is_required) VALUES(@quiz,2,'選擇喜歡的內容','MULTIPLE',1);
SET @multiple=LAST_INSERT_ID();
INSERT INTO question(quiz_id,question_no,title,type,is_required) VALUES(@quiz,1,'你是否喜歡這份問卷','SINGLE',1);
SET @single=LAST_INSERT_ID();
INSERT INTO question(quiz_id,question_no,title,type,is_required) VALUES(@quiz,3,'其他建議','TEXT',0);
SET @text=LAST_INSERT_ID();
INSERT INTO question_option(question_id,option_no,option_text) VALUES(@single,2,'普通');
INSERT INTO question_option(question_id,option_no,option_text) VALUES(@single,1,'喜歡');
SET @singleOption=LAST_INSERT_ID();
INSERT INTO question_option(question_id,option_no,option_text) VALUES(@multiple,1,'實作練習');
SET @multiOne=LAST_INSERT_ID();
INSERT INTO question_option(question_id,option_no,option_text) VALUES(@multiple,2,'圖表統計');
SET @multiTwo=LAST_INSERT_ID();
INSERT INTO quiz_submission(quiz_id,name,phone,email) VALUES(@quiz,'自動測試用姓名','0912345678','qa-TAG@example.com');
SET @submission=LAST_INSERT_ID();
INSERT INTO quiz_answer_detail(submission_id,quiz_id,question_id,question_type,selected_option_id,answer_text) VALUES(@submission,@quiz,@single,'SINGLE',@singleOption,NULL),(@submission,@quiz,@multiple,'MULTIPLE',@multiOne,NULL),(@submission,@quiz,@multiple,'MULTIPLE',@multiTwo,NULL),(@submission,@quiz,@text,'TEXT',NULL,'僅供串接驗證的文字回答');
COMMIT;
SELECT JSON_OBJECT('tag','TAG','quizId',@quiz,'draftId',@draft,'futureId',@future);
""".replace('TAG',tag)
fixture=json.loads(sql(script).splitlines()[-1]);fixture_file.write_text(json.dumps(fixture),encoding='utf-8')
checks=0

def get(path,expected=200):
    global checks
    try:
        response=urllib.request.urlopen(args.base+path,timeout=10);status=response.status;value=json.load(response)
    except urllib.error.HTTPError as error:
        status=error.code;value=json.load(error)
    if status!=expected:raise AssertionError('%s expected HTTP %s, got %s'%(path,expected,status))
    checks+=1;return value

try:
    listing=get('/api/quizzes?'+urllib.parse.urlencode({'keyword':'qa-'+tag,'size':1}))
    assert listing['data']['totalElements']==2 and listing['data']['totalPages']==2
    second=get('/api/quizzes?'+urllib.parse.urlencode({'keyword':'qa-'+tag,'size':1,'page':1}))
    assert len(second['data']['content'])==1
    get('/api/quizzes/%s'%fixture['draftId'],404)
    detail=get('/api/quizzes/%s'%fixture['quizId'])['data']
    assert [q['type'] for q in detail['questions']]==['SINGLE','MULTIPLE','TEXT']
    assert detail['questions'][0]['options'][0]['optionText']=='喜歡'
    stats=get('/api/quizzes/%s/statistics'%fixture['quizId'])['data']
    assert stats['submissionCount']==1 and stats['questions'][1]['answeredCount']==1
    assert [o['selectCount'] for o in stats['questions'][1]['options']]==[1,1]
    assert stats['questions'][2]['textAnswers']==['僅供串接驗證的文字回答']
    assert '@example.com' not in json.dumps(stats) and 'respondent' not in json.dumps(stats)
    get('/api/quizzes/%s/statistics'%fixture['futureId'],409)
    get('/api/quizzes?page=-1',400)
    get('/api/quizzes?startDate=not-a-date',400)
    print('PASS: %s real MySQL API requests; publication, pagination, detail order, aggregates, privacy and invalid inputs verified.'%checks)
    print('Fixture IDs: '+json.dumps(fixture))
finally:
    if not args.keep:cleanup(fixture)
