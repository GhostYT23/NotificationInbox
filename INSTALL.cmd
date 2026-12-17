@echo off
setlocal EnableExtensions DisableDelayedExpansion
title NotificationInbox - Vencord
color 0B
echo.
echo  =============================================================
echo                NotificationInbox  -  Vencord
echo  =============================================================
echo.
echo  Save your work first. This script closes Discord and ends calls.
echo  Salva il lavoro. Lo script chiude Discord e interrompe le chiamate.
echo.
set "ACTION=install"
if /I "%~1"=="uninstall" set "ACTION=uninstall"
pushd "%~dp0" || goto :failed
set "SYS=%SystemRoot%\System32"
if not exist "windows\setup.js" goto :incomplete
if not exist "%SYS%\cscript.exe" goto :missing_host
if not defined APPDATA goto :missing_vencord
if not defined LOCALAPPDATA goto :missing_vencord
for %%F in (renderer.js renderer.css patcher.js preload.js) do (
    if not exist "%APPDATA%\Vencord\dist\%%F" goto :missing_vencord
)
echo  [1/5] Checking %ACTION% files and your Vencord build...
if /I "%ACTION%"=="uninstall" goto :run
if not exist "windows\plugin.txt" goto :incomplete
if not exist "windows\plugin.sha256" goto :incomplete
"%SYS%\certutil.exe" -hashfile "windows\plugin.txt" SHA256 | "%SystemRoot%\System32\findstr.exe" /I /L /X /G:"windows\plugin.sha256" >nul
if errorlevel 1 goto :incomplete

:run
"%SYS%\cscript.exe" //nologo //E:JScript "windows\setup.js" "%ACTION%"
if errorlevel 1 goto :failed
popd
color 0A
echo.
echo  [5/5] Done!
if /I "%ACTION%"=="uninstall" goto :removed
echo  Open the bell below Home or press Alt + Shift + N.
echo  If previously disabled, enable NotificationInbox in Vencord Plugins.
echo  Italiano: Impostazioni - Vencord - Plugin - NotificationInbox - Language.
goto :end
:removed
echo  NotificationInbox removed. Your settings and saved inbox were kept.
:end
echo.
pause
exit /b 0

:incomplete
echo  Package incomplete or modified. Extract the entire ZIP and try again.
goto :failed
:missing_host
echo  Windows Script Host is unavailable. Use the source build instructions.
goto :failed
:missing_vencord
echo  Missing Vencord desktop files under %%APPDATA%%\Vencord\dist.
echo  This script requires an existing Vencord desktop installation.
:failed
color 0C
echo.
echo  Operation not completed. See the message above.
echo  Operazione non completata. Controlla il messaggio qui sopra.
pause
exit /b 1
