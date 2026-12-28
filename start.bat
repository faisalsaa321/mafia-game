@echo off
chcp 65001 >nul
cd /d "%~dp0"
set "NODE=node"
if exist "node.exe" set "NODE=%~dp0node.exe"
"%NODE%" server.js
pause
