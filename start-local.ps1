$ErrorActionPreference = 'Stop'
Set-Location $PSScriptRoot
foreach($command in @('java','node','npm')) {
    if(-not(Get-Command $command -ErrorAction SilentlyContinue)){throw "Missing $command. Follow docs/local-development.md first."}
}
New-Item -ItemType Directory -Path .local -Force | Out-Null
& (Join-Path $PSScriptRoot 'deploy/start-local-mail.ps1')
function Test-DatabaseHealth([string]$url) {
    try { return (Invoke-RestMethod -Uri $url -TimeoutSec 3).status -eq 'UP' } catch { return $false }
}
if(-not(Test-DatabaseHealth 'http://127.0.0.1:8080/api/health/database')) {
    if(Get-NetTCPConnection -LocalPort 8080 -State Listen -ErrorAction SilentlyContinue) {
        throw 'Port 8080 is occupied but database health is not UP. Check backend/MySQL; no process was stopped.'
    }
    $launcher=Join-Path $PSScriptRoot 'deploy/run-local-backend.ps1'
    Start-Process powershell -ArgumentList @('-NoProfile','-ExecutionPolicy','Bypass','-File',('"'+$launcher+'"')) -WorkingDirectory $PSScriptRoot -WindowStyle Hidden -RedirectStandardOutput .local/dev-backend.log -RedirectStandardError .local/dev-backend-error.log
    Write-Output 'Waiting for backend and MySQL before starting the frontend...'
    $ready=$false
    for($attempt=0;$attempt -lt 60;$attempt++) {
        if(Test-DatabaseHealth 'http://127.0.0.1:8080/api/health/database'){$ready=$true;break}
        Start-Sleep -Seconds 2
    }
    if(-not $ready){throw 'Backend/MySQL did not become ready. Check .local/dev-backend.log and .local/dev-backend-error.log. Existing data was not changed.'}
}
if(-not(Get-NetTCPConnection -LocalPort 4200 -State Listen -ErrorAction SilentlyContinue)) {
    Push-Location DQ
    try {
        if(-not(Test-Path node_modules/@angular/cli/bin/ng.js)){npm ci;if($LASTEXITCODE -ne 0){throw 'npm ci failed'}}
        Start-Process (Get-Command node).Source -ArgumentList @('node_modules/@angular/cli/bin/ng.js','serve','--host','localhost','--port','4200') -WorkingDirectory $PWD -WindowStyle Hidden -RedirectStandardOutput ../.local/dev-frontend.log -RedirectStandardError ../.local/dev-frontend-error.log
    } finally { Pop-Location }
}
for($attempt=0;$attempt -lt 45;$attempt++) {
    if(Test-DatabaseHealth 'http://localhost:4200/api/health/database'){Write-Output 'Ready: http://localhost:4200 (frontend proxy, backend and MySQL UP)';exit 0}
    Start-Sleep -Seconds 2
}
throw 'Frontend proxy not ready. Check .local/dev-frontend.log. Existing processes were not stopped.'
