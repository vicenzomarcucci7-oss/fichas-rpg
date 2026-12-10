@echo off
chcp 65001 >nul
title Fichas RPG - exportar dados do Docker
cd /d "%~dp0"

echo.
echo Este arquivo copia suas fichas, livros e contas da versao Docker para uma pasta,
echo para voce levar para o aplicativo do Windows. Nada e apagado nem alterado no Docker.
echo A chave de IA NAO e copiada (cadastre de novo em Configuracoes no aplicativo).
echo.

docker info >nul 2>&1
if errorlevel 1 (
  echo O Docker Desktop nao esta aberto.
  echo Abra o Docker Desktop, espere ele ficar pronto e rode este arquivo de novo.
  echo.
  pause
  exit /b 1
)

echo Ligando o Fichas RPG no Docker (pode levar alguns minutos na primeira vez)...
docker compose up -d --build
if errorlevel 1 goto erro

echo Esperando o site ficar pronto...
:espera
curl -s -o nul http://localhost:3000
if errorlevel 1 (
  timeout /t 3 >nul
  goto espera
)

set "DESTINO=%~dp0dados-exportados"
if exist "%DESTINO%" (
  echo.
  echo Ja existe uma pasta "dados-exportados" aqui. Renomeie ou apague essa pasta e rode de novo.
  echo.
  pause
  exit /b 1
)

echo Exportando...
docker compose exec -T app sh -c "rm -rf /tmp/fichas-exportados && npx tsx scripts/export-all.ts /tmp/fichas-exportados"
if errorlevel 1 goto erro
docker compose cp app:/tmp/fichas-exportados "%DESTINO%"
if errorlevel 1 goto erro
docker compose exec -T app rm -rf /tmp/fichas-exportados

echo.
echo Pronto! Seus dados estao na pasta:
echo   %DESTINO%
echo.
echo No aplicativo Fichas RPG do Windows, use o menu Arquivo ^> "Trazer dados da versao Docker..."
echo e escolha essa pasta.
echo.
start "" "%DESTINO%"
pause
exit /b 0

:erro
echo.
echo Algo deu errado. Copie as mensagens acima e peca ajuda. Seus dados no Docker continuam intactos.
pause
exit /b 1
