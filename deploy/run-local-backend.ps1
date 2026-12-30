$ErrorActionPreference = 'Stop'
Set-Location (Join-Path (Split-Path $PSScriptRoot -Parent) 'backend')
& .\gradlew.bat bootRun --console=plain
exit $LASTEXITCODE
