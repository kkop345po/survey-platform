"""Exercise real MySQL constraints in one transaction, then roll back all fixtures.

Run from backend with --mysql pointing to mysql.exe if it is not on PATH.
Credentials are read by the MySQL client from the ignored .local directory.
"""
import argparse
import re
import subprocess
import sys

parser = argparse.ArgumentParser()
parser.add_argument('--mysql', default='mysql')
args = parser.parse_args()
lines = []
expected_errors = {}
# MySQL may return the generic or detailed variant of a foreign-key error
# depending on metadata visibility: 1216/1452 and 1217/1451 are equivalent here.


def query(sql, label=None, errors=None):
    if '\n' in sql:
        raise ValueError('Each statement must occupy exactly one line')
    lines.append(sql.rstrip(';') + ';')
    if errors:
        expected_errors[len(lines)] = (label, set(errors))


query('SET NAMES utf8mb4')
query('START TRANSACTION')
query("INSERT INTO quiz(id,title,description,start_date,end_date) VALUES(-1001,'測試問卷甲','交易回復測試',CURRENT_DATE,CURRENT_DATE),(-1002,'測試問卷乙','交易回復測試',CURRENT_DATE,CURRENT_DATE),(-1003,'測試刪除草稿','交易回復測試',CURRENT_DATE,CURRENT_DATE)")
query("INSERT INTO question(id,quiz_id,question_no,title,type,is_required) VALUES(-1101,-1001,1,'單選題','SINGLE',1),(-1102,-1001,2,'複選題','MULTIPLE',1),(-1103,-1001,3,'文字題','TEXT',0),(-1201,-1002,1,'其他問卷題目','SINGLE',1),(-1301,-1003,1,'草稿題目','SINGLE',1)")
query("INSERT INTO question_option(id,question_id,option_no,option_text) VALUES(-2101,-1101,1,'甲'),(-2102,-1101,2,'乙'),(-2201,-1102,1,'甲'),(-2202,-1102,2,'乙'),(-2301,-1201,1,'其他問卷選項'),(-2401,-1301,1,'草稿選項')")
query("INSERT INTO quiz_submission(id,quiz_id,name,phone,email,age) VALUES(-3101,-1001,'測試填寫者','0912345678',' Schema.Test@Example.com ',NULL)")
query("INSERT INTO quiz_answer_detail(id,submission_id,quiz_id,question_id,question_type,selected_option_id,answer_text) VALUES(-4101,-3101,-1001,-1101,'SINGLE',-2101,NULL),(-4102,-3101,-1001,-1102,'MULTIPLE',-2201,NULL),(-4103,-3101,-1001,-1102,'MULTIPLE',-2202,NULL),(-4104,-3101,-1001,-1103,'TEXT',NULL,'中文文字回答')")
query("INSERT INTO quiz(id,title,description,start_date,end_date) VALUES(-9001,'日期測試','日期測試',CURRENT_DATE,DATE_SUB(CURRENT_DATE,INTERVAL 1 DAY))", 'reject reversed dates', [3819])
query("INSERT INTO quiz(id,title,description,start_date,end_date) VALUES(-9002,'   ','空白測試',CURRENT_DATE,CURRENT_DATE)", 'reject blank quiz title', [3819])
query("INSERT INTO question(id,quiz_id,question_no,title,type) VALUES(-9003,-1001,4,'題型測試','UNKNOWN')", 'reject unknown question type', [3819])
query("INSERT INTO question(id,quiz_id,question_no,title,type) VALUES(-9004,-1001,1,'重複順序','SINGLE')", 'reject duplicate question order', [1062])
query("INSERT INTO question_option(id,question_id,option_no,option_text) VALUES(-9005,-1101,1,'重複順序')", 'reject duplicate option order', [1062])
query("INSERT INTO quiz_submission(id,quiz_id,name,phone,email) VALUES(-9006,-1001,'重複填寫','0912345678','schema.test@example.com')", 'normalize email and reject same-quiz duplicate', [1062])
query("INSERT INTO quiz_submission(id,quiz_id,name,phone,email,age) VALUES(-9007,-1001,'年齡測試','0912345678','age@example.com',151)", 'reject invalid age', [3819])
query("INSERT INTO quiz_submission(id,quiz_id,name,phone,email) VALUES(-9008,-1001,'手機測試','123','phone@example.com')", 'reject invalid phone', [3819])
query("INSERT INTO quiz_submission(id,quiz_id,name,phone,email) VALUES(-3102,-1002,'可填其他問卷','0912345678','schema.test@example.com')")
query("INSERT INTO quiz_answer_detail(id,submission_id,quiz_id,question_id,question_type,selected_option_id) VALUES(-9101,-3101,-1001,-1101,'SINGLE',-2102)", 'reject second single-choice answer', [1062])
query("INSERT INTO quiz_answer_detail(id,submission_id,quiz_id,question_id,question_type,selected_option_id) VALUES(-9102,-3101,-1001,-1102,'MULTIPLE',-2201)", 'reject repeated multi-choice option', [1062])
query("INSERT INTO quiz_answer_detail(id,submission_id,quiz_id,question_id,question_type,answer_text) VALUES(-9103,-3101,-1001,-1103,'TEXT','第二份文字回答')", 'reject second text answer', [1062])
query("INSERT INTO quiz_answer_detail(id,submission_id,quiz_id,question_id,question_type,selected_option_id) VALUES(-9104,-3101,-1001,-1102,'MULTIPLE',-2101)", 'reject option belonging to another question', [1216, 1452])
query("INSERT INTO quiz_answer_detail(id,submission_id,quiz_id,question_id,question_type,selected_option_id) VALUES(-9105,-3101,-1001,-1201,'SINGLE',-2301)", 'reject question belonging to another quiz', [1216, 1452])
query("INSERT INTO quiz_answer_detail(id,submission_id,quiz_id,question_id,question_type,selected_option_id) VALUES(-9106,-3102,-1001,-1102,'MULTIPLE',-2201)", 'reject submission belonging to another quiz', [1216, 1452])
query("INSERT INTO quiz_answer_detail(id,submission_id,quiz_id,question_id,question_type,selected_option_id) VALUES(-9107,-3101,-1001,-1102,'SINGLE',-2202)", 'reject answer type mismatch', [1216, 1452])
query("INSERT INTO quiz_answer_detail(id,submission_id,quiz_id,question_id,question_type) VALUES(-9108,-3102,-1002,-1201,'SINGLE')", 'reject choice without selected option', [3819])
query("DELETE FROM quiz WHERE id=-1001", 'protect quiz containing submissions', [1217, 1451])
query("DELETE FROM question WHERE id=-1101", 'protect answered question', [1217, 1451])
query("DELETE FROM question_option WHERE id=-2101", 'protect selected option', [1217, 1451])
query('DELETE FROM quiz WHERE id=-1003')
query("SELECT 'cascade_remaining', (SELECT COUNT(*) FROM question WHERE id=-1301)+(SELECT COUNT(*) FROM question_option WHERE id=-2401)")
query("SELECT 'answer_count',COUNT(*) FROM quiz_answer_detail WHERE submission_id=-3101")
query('ROLLBACK')
query("SELECT 'fixture_remaining',(SELECT COUNT(*) FROM quiz WHERE id IN(-1001,-1002,-1003))+(SELECT COUNT(*) FROM quiz_submission WHERE id IN(-3101,-3102))+(SELECT COUNT(*) FROM quiz_answer_detail WHERE id IN(-4101,-4102,-4103,-4104))")

command = [args.mysql, '--defaults-extra-file=.local/mysql-client.cnf', '--default-character-set=utf8mb4', '--connect-timeout=5', '--force', '--batch', '--skip-column-names']
result = subprocess.run(command, input='\n'.join(lines).encode('utf-8'), stdout=subprocess.PIPE, stderr=subprocess.PIPE)
errors = result.stderr.decode('utf-8', errors='replace')
observed = {}
for code, line in re.findall(r'ERROR (\d+) .*?at line (\d+):', errors):
    observed[int(line)] = int(code)

problems = []
for line, (label, codes) in expected_errors.items():
    if observed.get(line) not in codes:
        problems.append('%s: expected error %s, got %s' % (label, sorted(codes), observed.get(line)))
    else:
        print('PASS: %s' % label)
for line, code in observed.items():
    if line not in expected_errors:
        problems.append('Unexpected error %d on fixture statement line %d' % (code, line))

output = result.stdout.decode('utf-8', errors='replace')
for label, value in [('cascade_remaining', '0'), ('answer_count', '4'), ('fixture_remaining', '0')]:
    if '%s\t%s' % (label, value) not in output.splitlines():
        problems.append('%s did not match %s' % (label, value))
    else:
        print('PASS: %s = %s' % (label, value))

if result.returncode or problems or len(observed) != len(expected_errors):
    print('Schema verification failed:')
    print('\n'.join(problems))
    if result.returncode and not observed:
        print(errors)
    sys.exit(1)
print('ALL %d SCHEMA CHECKS PASSED; fixtures rolled back.' % (len(expected_errors) + 3))
