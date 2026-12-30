$ErrorActionPreference = 'Stop'
if (-not (Get-Command docker -ErrorAction SilentlyContinue)) { throw 'Install Docker Desktop with Linux containers first.' }
& (Join-Path $PSScriptRoot 'setup-secrets.ps1')
Push-Location (Split-Path $PSScriptRoot -Parent)
try { docker compose up --build -d; if ($LASTEXITCODE -ne 0) { throw 'Docker Compose startup failed.' } }
finally { Pop-Location }
