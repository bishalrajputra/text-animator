@echo off
title Easy Video Editor (keep this window open)
cd /d "%~dp0"
node editor-server.mjs --open
pause
