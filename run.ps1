$ErrorActionPreference = 'Stop'

$Root = Split-Path -Parent $MyInvocation.MyCommand.Path
Set-Location $Root

Write-Host "Starting Vestra.ai..." -ForegroundColor Cyan

function Test-Command {
    param([string]$Name)

    return $null -ne (Get-Command $Name -ErrorAction SilentlyContinue)
}

if (-not (Test-Command 'node')) {
    throw 'Node.js is required. Install Node.js 24 or later and reopen PowerShell.'
}

if (-not (Test-Command 'npm')) {
    throw 'npm is required. Install Node.js 24 or later.'
}

if (-not (Test-Command 'docker')) {
    throw 'Docker is required. Install Docker Desktop and start its engine.'
}

docker info *> $null
if ($LASTEXITCODE -ne 0) {
    Write-Host 'Starting Docker Desktop...' -ForegroundColor Yellow

    $DockerDesktop = 'C:\Program Files\Docker\Docker\Docker Desktop.exe'
    if (Test-Path $DockerDesktop) {
        Start-Process $DockerDesktop
    } else {
        throw 'Docker Desktop was not found. Start Docker Desktop manually.'
    }

    for ($i = 0; $i -lt 60; $i++) {
        Start-Sleep -Seconds 2
        docker info *> $null
        if ($LASTEXITCODE -eq 0) {
            break
        }
    }

    docker info *> $null
    if ($LASTEXITCODE -ne 0) {
        throw 'Docker engine did not become ready. Open Docker Desktop and try again.'
    }
}

Write-Host 'Starting PostgreSQL...' -ForegroundColor Cyan
docker compose up -d postgres
if ($LASTEXITCODE -ne 0) {
    throw 'PostgreSQL could not be started.'
}

Write-Host 'Installing dependencies...' -ForegroundColor Cyan
if (-not (Test-Path 'api/node_modules')) {
    npm install --prefix api
}
if (-not (Test-Path 'web/node_modules')) {
    npm install --prefix web
}

if (-not (Test-Path 'api/.env')) {
    if (Test-Path 'api/.env.example') {
        Copy-Item 'api/.env.example' 'api/.env'
    }
    Write-Warning 'Created api/.env from api/.env.example. Configure JWT_SECRET and GEMINI_API_KEY.'
}

$DatabaseUrl = 'postgresql://vestra:vestra@localhost:5432/vestra_ai'
$previousDatabaseUrl = $env:DATABASE_URL
$env:DATABASE_URL = $DatabaseUrl

Write-Host 'Generating Prisma client...' -ForegroundColor Cyan
npm run db:generate --prefix api

Write-Host 'Applying database migrations...' -ForegroundColor Cyan
npm run db:deploy --prefix api

$ApiProcess = $null
$WebProcess = $null

try {
    Write-Host 'Starting API at http://localhost:3000...' -ForegroundColor Cyan
    $ApiProcess = Start-Process -FilePath 'node.exe' `
        -ArgumentList 'node_modules\tsx\dist\cli.mjs', 'watch', 'src\index.ts' `
        -WorkingDirectory (Join-Path $Root 'api') `
        -PassThru

    Write-Host 'Starting web app at http://localhost:5173...' -ForegroundColor Cyan
    $WebProcess = Start-Process -FilePath 'node.exe' `
        -ArgumentList 'node_modules\vite\bin\vite.js', '--host', '127.0.0.1' `
        -WorkingDirectory (Join-Path $Root 'web') `
        -PassThru

    Start-Sleep -Seconds 3
    Start-Process 'http://localhost:5173'

    Write-Host ''
    Write-Host 'Vestra.ai is running.' -ForegroundColor Green
    Write-Host 'Web: http://localhost:5173'
    Write-Host 'API: http://localhost:3000'
    Write-Host 'Press Enter to stop the API and web app.'
    Read-Host
} finally {
    $env:DATABASE_URL = $previousDatabaseUrl

    if ($ApiProcess -and -not $ApiProcess.HasExited) {
        Stop-Process -Id $ApiProcess.Id -Force
    }
    if ($WebProcess -and -not $WebProcess.HasExited) {
        Stop-Process -Id $WebProcess.Id -Force
    }

    Write-Host 'Vestra.ai processes stopped.' -ForegroundColor Yellow
}
