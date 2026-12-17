@echo off
rem Shared package integrity check for CHECK.cmd and INSTALL.cmd.
setlocal EnableExtensions DisableDelayedExpansion
if not exist "windows\plugin.txt" exit /b 1
if not exist "windows\plugin.sha256" exit /b 1
set "SYS=%SystemRoot%\System32"
"%SYS%\certutil.exe" -hashfile "windows\plugin.txt" SHA256 | "%SystemRoot%\System32\findstr.exe" /I /L /X /G:"windows\plugin.sha256" >nul
if errorlevel 1 exit /b 1
exit /b 0
