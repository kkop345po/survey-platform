"""建立本機管理金鑰；既有金鑰不變更，也不輸出金鑰。"""
from pathlib import Path
import secrets

root = Path(__file__).resolve().parents[1]
directory = root / '.local'
directory.mkdir(exist_ok=True)
target = directory / 'admin.properties'
if target.exists():
    print('Existing admin key preserved: backend/.local/admin.properties')
else:
    with target.open('x', encoding='utf-8') as stream:
        stream.write('survey.admin.key=' + secrets.token_urlsafe(32) + '\n')
    print('Admin key created: backend/.local/admin.properties (not printed)')
