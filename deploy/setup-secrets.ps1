$ErrorActionPreference = 'Stop'
$directory = Join-Path (Split-Path $PSScriptRoot -Parent) '.local/container-secrets'
New-Item -ItemType Directory -Path $directory -Force | Out-Null
foreach ($name in @('mysql_root_password','spring.datasource.password','spring.flyway.password','survey.admin.key')) {
    $target = Join-Path $directory $name
    if (Test-Path -LiteralPath $target) {
        if ((Get-Item -LiteralPath $target).Length -eq 0) { throw 'An empty secret file exists. Restore the private secret backup before starting.' }
        continue
    }
    $bytes = New-Object byte[] 32
    $generator = [Security.Cryptography.RandomNumberGenerator]::Create()
    try { $generator.GetBytes($bytes) } finally { $generator.Dispose() }
    $stream = [IO.File]::Open($target,[IO.FileMode]::CreateNew)
    try {
        $content = [Text.Encoding]::ASCII.GetBytes([Convert]::ToBase64String($bytes))
        $stream.Write($content,0,$content.Length)
    } finally { $stream.Dispose() }
}
Write-Output 'Container secret files prepared; existing values preserved. No secrets printed.'
