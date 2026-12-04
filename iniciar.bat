@echo off
chcp 65001 >nul
title Fichas RPG
cd /d "%~dp0"

docker info >nul 2>&1
if errorlevel 1 (
  echo.
  echo O Docker Desktop nao esta aberto.
  echo Abra o Docker Desktop, espere ele ficar pronto e rode este arquivo de novo.
  echo.
  pause
  exit /b 1
)

echo Iniciando o Fichas RPG. Na primeira vez isso leva alguns minutos...
docker compose up -d --build
if errorlevel 1 (
  echo.
  echo Algo deu errado. Copie as mensagens acima e peca ajuda.
  pause
  exit /b 1
)

echo Esperando o site ficar pronto...
:espera
curl -s -o nul http://localhost:3000
if errorlevel 1 (
  timeout /t 3 >nul
  goto espera
)

start http://localhost:3000
echo.
echo Pronto! O site abriu no navegador: http://localhost:3000
echo Para desligar, use parar.bat.
echo.
pause
