@echo off
chcp 65001 > nul
title AETHELGUARD v5.0 — SOC BACKEND SERVER

echo ================================================================
echo  AETHELGUARD ENTERPRISE CYBER DEFENSE & SOC PLATFORM v5.0
echo ================================================================
echo [*] Backend serveri ise salinir (Port: 3000)...
echo [*] Brauzer (Google Chrome) avtomatik acilir: http://localhost:3000
echo ================================================================

start "" "http://localhost:3000"
node server.js

pause
