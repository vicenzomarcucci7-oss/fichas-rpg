@echo off
chcp 65001 >nul
cd /d "%~dp0"
docker compose stop
echo.
echo Fichas RPG desligado. Suas fichas e livros continuam salvos.
pause
