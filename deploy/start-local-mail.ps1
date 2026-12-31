$ErrorActionPreference='Stop'
$root=Split-Path $PSScriptRoot -Parent
$folder=Join-Path $root '.local/mailpit'
New-Item -ItemType Directory -Force $folder | Out-Null
$exe=Join-Path $folder 'mailpit.exe'
$hash='9d2c3cff5066130b4ec441a6d4e8bc53bc291ad9eaaab640ae120f912d708d27'
if(-not(Test-Path $exe)){
    $zip=Join-Path $folder 'mailpit-v1.35.1.zip'
    Invoke-WebRequest 'https://github.com/axllent/mailpit/releases/download/v1.35.1/mailpit-windows-amd64.zip' -OutFile $zip
    if((Get-FileHash $zip -Algorithm SHA256).Hash.ToLowerInvariant() -ne $hash){throw 'Mailpit download checksum failed.'}
    Expand-Archive -LiteralPath $zip -DestinationPath $folder -Force
}
$listener=Get-NetTCPConnection -LocalPort 8025 -State Listen -ErrorAction SilentlyContinue
if($listener){
    if(($listener | Where-Object {$_.LocalAddress -notin @('127.0.0.1','::1')}) -or (Get-Process -Id $listener[0].OwningProcess).Path -ne $exe){throw 'Port 8025 is occupied by another or non-local service; no process was stopped.'}
    Write-Output 'Local test inbox ready: http://localhost:8025';return
}
if(Get-NetTCPConnection -LocalPort 1025 -State Listen -ErrorAction SilentlyContinue){throw 'SMTP port 1025 is occupied; no process was stopped.'}
Start-Process $exe -ArgumentList @('--listen','127.0.0.1:8025','--smtp','127.0.0.1:1025','--allowed-hosts','localhost,127.0.0.1','--disable-version-check','--block-remote-css-and-fonts','--database',('"'+(Join-Path $folder 'mailpit.db')+'"')) -WindowStyle Hidden -WorkingDirectory $folder -RedirectStandardOutput (Join-Path $folder 'output.log') -RedirectStandardError (Join-Path $folder 'error.log')
for($attempt=0;$attempt -lt 20;$attempt++){
    try{Invoke-RestMethod 'http://localhost:8025/api/v1/info' -TimeoutSec 2 | Out-Null;Write-Output 'Local test inbox ready: http://localhost:8025';return}catch{Start-Sleep -Milliseconds 500}
}
throw 'Mailpit did not start; see .local/mailpit/error.log.'
