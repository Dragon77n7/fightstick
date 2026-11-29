@echo off
rem Serwer online na tym komputerze: http://localhost:8080 (inni w tej samej sieci: http://TWOJE-IP:8080)
cd /d "%~dp0"
node tools/build.mjs
start "" http://localhost:8080
node server/server.js
pause
