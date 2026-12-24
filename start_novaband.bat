@echo off
title Novaband English Server & Public Tunnel
cd /d "C:\Users\ibrok\.gemini\antigravity\scratch\bandlume-ielts-20"
start "Novaband Node Server" /min cmd /c "node server.mjs"
timeout /t 2 /nobreak >nul
echo Starting Cloudflare Public Tunnel...
"C:\Program Files (x86)\cloudflared\cloudflared.exe" tunnel --protocol http2 --url http://127.0.0.1:4173
pause
