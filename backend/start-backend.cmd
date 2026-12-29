@echo off
setlocal
cd /d "%~dp0"
if not exist ".local\mysql.properties" (
  echo Local MySQL configuration was not found. Complete database setup first.
  exit /b 1
)
call gradlew.bat bootRun --console=plain
