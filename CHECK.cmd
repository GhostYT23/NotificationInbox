@echo off
rem NotificationInbox by GhostYT23 - MIT License
setlocal EnableExtensions DisableDelayedExpansion
title NotificationInbox - Vencord check - GhostYT23
echo NotificationInbox by GhostYT23
echo Checking compatibility only. Discord will stay open.
echo Solo verifica. Discord rimane aperto.
pushd "%~dp0" || exit /b 1
"%SystemRoot%\System32\cscript.exe" //nologo //E:JScript "windows\setup.js" check
set "RESULT=%errorlevel%"
popd
echo.
echo Hide personal paths before sharing errors.
echo Oscura i percorsi personali prima di condividere gli errori.
pause
exit /b %RESULT%
