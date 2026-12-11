# Scentice — Quick Start Script
# Run this in PowerShell from the Scentice project root folder

Write-Host "`n=== Scentice Setup ===" -ForegroundColor Yellow
Write-Host ""

# Product and static images live directly in frontend/images/

# Step 1: Install Python dependencies
Write-Host "[1/3] Installing Python dependencies..." -ForegroundColor Cyan
$reqFile = Join-Path $PSScriptRoot "requirements.txt"
python -m pip install -r $reqFile --quiet
Write-Host "  -> Dependencies installed" -ForegroundColor Green

# Step 2: Generate encryption key if .env doesn't exist
$envFile = Join-Path $PSScriptRoot "backend\.env"
if (-not (Test-Path $envFile)) {
    Write-Host "[2/3] Generating .env file with encryption key..." -ForegroundColor Cyan
    $key = python -c "from cryptography.fernet import Fernet; print(Fernet.generate_key().decode())"
    @"
DATABASE_URL=sqlite:///./scentice.db
ENCRYPTION_KEY=$key
ALLOWED_ORIGINS=http://localhost:8080,http://127.0.0.1:8080
"@ | Set-Content $envFile
    Write-Host "  -> .env created with encryption key" -ForegroundColor Green
} else {
    Write-Host "[2/3] .env already exists, skipping" -ForegroundColor Gray
}

# Step 3: Start the server
Write-Host "[3/3] Starting Scentice server..." -ForegroundColor Cyan
Write-Host ""
Write-Host "  Open your browser to: http://localhost:8080" -ForegroundColor Yellow
Write-Host "  Press Ctrl+C to stop the server" -ForegroundColor Gray
Write-Host ""

Set-Location (Join-Path $PSScriptRoot "backend")
python main.py
