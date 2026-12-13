param(
    [string]$Python = (Join-Path $PSScriptRoot '.venv\Scripts\python.exe'),
    [ValidateRange(1024,65535)][int]$Port = 8049
)
$ErrorActionPreference = 'Stop'
if ($Port -in 8018, 8021, 8031, 8032, 8033, 8034, 8035, 8036, 8037, 8038, 8039, 8040, 8041, 8042, 8043, 8044, 8045, 8046, 8047, 8048) { throw 'Ports 8018, 8021, 8031, 8032, 8033, 8034, 8035, 8036, 8037, 8038, 8039, 8040, 8041, 8042, 8043, 8044, 8045, 8046, 8047 and 8048 are reserved for the existing demos.' }
if (!(Test-Path -LiteralPath $Python -PathType Leaf)) { throw 'Pass the existing virtual environment Python with -Python.' }
$dataDir = Join-Path (Split-Path -Parent $PSScriptRoot) 'HisabBol-V9-Acceptance-native-data'
[void][System.IO.Directory]::CreateDirectory($dataDir)
$previousPath = $env:HISABBOL_DB_PATH
$previousMode = $env:HISABBOL_DEMO_MODE
$previousToken = $env:HISABBOL_ADMIN_TOKEN
Push-Location -LiteralPath $PSScriptRoot
try {
    $env:HISABBOL_DB_PATH = Join-Path $dataDir 'fictional.db'
    $env:HISABBOL_DEMO_MODE = 'public'
    $env:HISABBOL_ADMIN_TOKEN = ''
    & $Python -B -m uvicorn app:app --host 127.0.0.1 --port $Port
    if ($LASTEXITCODE) { throw "HisabCore exited with code $LASTEXITCODE." }
}
finally {
    $env:HISABBOL_DB_PATH = $previousPath
    $env:HISABBOL_DEMO_MODE = $previousMode
    $env:HISABBOL_ADMIN_TOKEN = $previousToken
    Pop-Location
}
