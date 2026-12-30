$ErrorActionPreference = 'Stop'
# Run from any directory. Existing credentials are never overwritten.
$directory = Join-Path $PSScriptRoot '.local'
New-Item -ItemType Directory -Path $directory -Force | Out-Null
$database = Join-Path $directory 'mysql.properties'
if (-not (Test-Path -LiteralPath $database)) {
    Copy-Item -LiteralPath (Join-Path $PSScriptRoot '.local.example/mysql.properties') -Destination $database
    Write-Output 'Created .local/mysql.properties. Edit the database password locally before starting.'
} else {
    Write-Output 'Existing MySQL configuration preserved.'
}
$admin = Join-Path $directory 'admin.properties'
if (-not (Test-Path -LiteralPath $admin)) {
    $bytes = New-Object byte[] 32
    $generator = [Security.Cryptography.RandomNumberGenerator]::Create()
    try { $generator.GetBytes($bytes) } finally { $generator.Dispose() }
    $key = [Convert]::ToBase64String($bytes)
    $stream = [IO.File]::Open($admin, [IO.FileMode]::CreateNew)
    try {
        $content = [Text.Encoding]::UTF8.GetBytes("survey.admin.key=$key`n")
        $stream.Write($content, 0, $content.Length)
    } finally { $stream.Dispose() }
    Write-Output 'Created .local/admin.properties. Key is not printed.'
} else {
    Write-Output 'Existing administrator key preserved.'
}
