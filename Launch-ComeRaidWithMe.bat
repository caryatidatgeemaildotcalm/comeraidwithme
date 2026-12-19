@echo off
setlocal
title ComeRaidWithMe - Local Server
cd /d "%~dp0"
echo ComeRaidWithMe: http://localhost:8000/
echo Close this window or press Ctrl+C to stop the server.
python "%~dp0serve-crwm.py"
if errorlevel 1 pause
