@echo off
rem NotificationInbox by GhostYT23 - MIT License
setlocal EnableExtensions DisableDelayedExpansion
title NotificationInbox - Vencord check - GhostYT23
echo NotificationInbox by GhostYT23
echo Checking compatibility only. Discord will stay open.
echo Solo verifica. Discord rimane aperto.
pushd "%~dp0" || exit /b 1
if not exist "windows\setup.js" goto :incomplete
if not exist "windows\verify.cmd" goto :incomplete
call "windows\verify.cmd"
if errorlevel 1 goto :incomplete
"%SystemRoot%\System32\cscript.exe" //nologo //E:JScript "windows\setup.js" check
set "RESULT=%errorlevel%"
goto :finish
:incomplete
echo Package incomplete or modified. Extract the entire ZIP and try again.
echo Pacchetto incompleto o modificato. Estrai tutto lo ZIP e riprova.
set "RESULT=1"
:finish
popd
echo.
echo Hide personal paths before sharing errors.
echo Oscura i percorsi personali prima di condividere gli errori.
pause
exit /b %RESULT%
