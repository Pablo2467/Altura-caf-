
$ErrorActionPreference = "Stop"

$root = $PSScriptRoot

$backend = Join-Path $root "backend"
$frontend = Join-Path $root "frontend"

$timer = [System.Diagnostics.Stopwatch]::StartNew()

function Write-Section {
    param([string]$title)

    Write-Host ""
    Write-Host "========================================" -ForegroundColor Cyan
    Write-Host $title -ForegroundColor Cyan
    Write-Host "========================================" -ForegroundColor Cyan
}

function Invoke-QualityStep {
    param(
        [string]$name,
        [string]$command,
        [string[]]$arguments
    )

    Write-Host ""
    Write-Host "[RUNNING] $name" -ForegroundColor Yellow

    & $command @arguments

    if ($LASTEXITCODE -ne 0) {
        throw "$name failed with exit code $LASTEXITCODE"
    }

    Write-Host "[PASSED] $name" -ForegroundColor Green
}

Push-Location $root

try {
    Write-Section "KODELIA GASTRO - QUALITY CHECK"

    if (-not (Test-Path $backend -PathType Container)) {
        throw "Backend directory not found"
    }

    if (-not (Test-Path $frontend -PathType Container)) {
        throw "Frontend directory not found"
    }

    # ========================================
    # BACKEND
    # ========================================

    Write-Section "BACKEND VALIDATION"

    Set-Location $backend

    Invoke-QualityStep `
        -name "Prisma schema validation" `
        -command "npx.cmd" `
        -arguments @("prisma", "validate")

    Invoke-QualityStep `
        -name "Prisma client generation" `
        -command "npx.cmd" `
        -arguments @("prisma", "generate")

    Invoke-QualityStep `
        -name "Backend unit tests" `
        -command "npx.cmd" `
        -arguments @("vitest", "run")

    Invoke-QualityStep `
        -name "Backend production build" `
        -command "npm.cmd" `
        -arguments @("run", "build")

    # ========================================
    # FRONTEND
    # ========================================

    Write-Section "FRONTEND VALIDATION"

    Set-Location $frontend

    Invoke-QualityStep `
        -name "Frontend unit tests" `
        -command "npx.cmd" `
        -arguments @("vitest", "run")

    Invoke-QualityStep `
        -name "Frontend TypeScript validation" `
        -command "npx.cmd" `
        -arguments @("tsc", "-b")

    Invoke-QualityStep `
        -name "Frontend ESLint validation" `
        -command "npm.cmd" `
        -arguments @("run", "lint")

    Invoke-QualityStep `
        -name "Frontend production build" `
        -command "npm.cmd" `
        -arguments @("run", "build")

    # ========================================
    # FINAL REPORT
    # ========================================

    $timer.Stop()

    Write-Section "QUALITY CHECK COMPLETED"

    Write-Host "Backend: PASSED" -ForegroundColor Green
    Write-Host "Frontend: PASSED" -ForegroundColor Green
    Write-Host "Prisma: PASSED" -ForegroundColor Green
    Write-Host "TypeScript: PASSED" -ForegroundColor Green
    Write-Host "ESLint (frontend): PASSED" -ForegroundColor Green
    Write-Host "Tests: PASSED" -ForegroundColor Green

    Write-Host ""
    Write-Host "Total seconds: $([math]::Round($timer.Elapsed.TotalSeconds, 2))"
    Write-Host ""
    Write-Host "KODELIA GASTRO - ALL CHECKS PASSED" -ForegroundColor Green

    exit 0
}
catch {
    $timer.Stop()

    Write-Host ""
    Write-Host "QUALITY CHECK FAILED" -ForegroundColor Red
    Write-Host $_.Exception.Message -ForegroundColor Red

    exit 1
}
finally {
    Pop-Location
}
