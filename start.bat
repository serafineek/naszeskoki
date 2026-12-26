@echo off
title Nasze Skoki - serwer
cd /d "%~dp0"
if not exist start.js (
  echo.
  echo   Najpierw wypakuj caly plik ZIP, a potem uruchom start.bat z wypakowanego folderu.
  pause
  exit /b 1
)
chcp 65001 >nul
set "NODE=narzedzia\node.exe"
if exist "%NODE%" goto run
node -e "process.exit(+process.versions.node.split('.')[0]>=18?0:1)" >nul 2>nul
if not errorlevel 1 (
  set "NODE=node"
  goto run
)
echo.
echo   Pierwsze uruchomienie: pobieram Node.js z nodejs.org, okolo 90 MB...
if not exist narzedzia mkdir narzedzia
curl.exe -fL --progress-bar -o narzedzia\node.czesc https://nodejs.org/dist/v22.24.0/win-x64/node.exe
if errorlevel 1 (
  echo.
  echo   Nie udalo sie pobrac Node.js. Sprawdz internet i uruchom start.bat jeszcze raz.
  pause
  exit /b 1
)
move /y narzedzia\node.czesc narzedzia\node.exe >nul
:run
"%NODE%" start.js
echo.
pause
