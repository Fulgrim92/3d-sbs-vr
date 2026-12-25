@echo off
setlocal
cd /d "%~dp0"
title Skywalk 3D - computer test
echo.
echo  Skywalk 3D: how fast can this computer film?
echo  A small browser window opens by itself. Please leave it open and visible.
echo.
set N=node
where node >nul 2>nul && goto run
set N=%~dp0node\node-v22.24.0-win-x64\node.exe
if exist "%N%" goto run
echo  Fetching Node.js from nodejs.org into this folder (about 35 MB, nothing gets installed) ...
mkdir node 2>nul
curl -L --fail -o node\node.zip https://nodejs.org/dist/v22.24.0/node-v22.24.0-win-x64.zip || goto bad
certutil -hashfile node\node.zip SHA256 | findstr /i 4263b6f719b291ceec663d4416100e745429f3981e76eb97d362409e635e3366 >nul || goto bad
tar -xf node\node.zip -C node || goto bad
del node\node.zip
:run
"%N%" pc.mjs
echo.
echo  Done. Please send the folder "result" (or a photo of this window) to Claude.
pause
exit /b
:bad
echo  Fetching Node.js did not work. Please check the internet connection and start again.
pause
