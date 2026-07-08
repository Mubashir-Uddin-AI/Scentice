# Scentice — Quick Start Script
# Run this in PowerShell from the Scentice project root folder

Write-Host "`n=== Scentice Setup ===" -ForegroundColor Yellow
Write-Host ""

# Step 1: Copy product images to frontend
Write-Host "[1/4] Copying product images..." -ForegroundColor Cyan
$imgSrc = Join-Path $PSScriptRoot "images\generated\*"
$imgDst = Join-Path $PSScriptRoot "frontend\images"
if (-not (Test-Path $imgDst)) { New-Item -ItemType Directory -Force -Path $imgDst | Out-Null }
Copy-Item -Path $imgSrc -Destination $imgDst -Force
Write-Host "  -> Images copied to frontend/images/" -ForegroundColor Green

# Step 2: Install Python dependencies
Write-Host "[2/4] Installing Python dependencies..." -ForegroundColor Cyan
$reqFile = Join-Path $PSScriptRoot "requirements.txt"
python -m pip install -r $reqFile --quiet
Write-Host "  -> Dependencies installed" -ForegroundColor Green

# Step 3: Generate encryption key if .env doesn't exist
$envFile = Join-Path $PSScriptRoot "backend\.env"
if (-not (Test-Path $envFile)) {
    Write-Host "[3/4] Generating .env file with encryption key..." -ForegroundColor Cyan
    $key = python -c "from cryptography.fernet import Fernet; print(Fernet.generate_key().decode())"
    @"
DATABASE_URL=sqlite:///./scentice.db
ENCRYPTION_KEY=$key
ALLOWED_ORIGINS=http://localhost:8000,http://127.0.0.1:8000
"@ | Set-Content $envFile
    Write-Host "  -> .env created with encryption key" -ForegroundColor Green
} else {
    Write-Host "[3/4] .env already exists, skipping" -ForegroundColor Gray
}

# Step 4: Start the server
Write-Host "[4/4] Starting Scentice server..." -ForegroundColor Cyan
Write-Host ""
Write-Host "  Open your browser to: http://localhost:8000" -ForegroundColor Yellow
Write-Host "  Press Ctrl+C to stop the server" -ForegroundColor Gray
Write-Host ""

Set-Location (Join-Path $PSScriptRoot "backend")
python main.py
