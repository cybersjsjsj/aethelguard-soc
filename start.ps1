# AETHELGUARD v5.0 — PowerShell Starter
Write-Host "================================================================" -ForegroundColor Cyan
Write-Host " AETHELGUARD ENTERPRISE CYBER DEFENSE & SOC PLATFORM v5.0" -ForegroundColor Cyan
Write-Host "================================================================" -ForegroundColor Cyan
Write-Host "[*] Backend serveri ise salinir (Port: 3000)..." -ForegroundColor Green
Write-Host "[*] Chrome acilir: http://localhost:3000" -ForegroundColor Yellow

Start-Process "http://localhost:3000"
node server.js
