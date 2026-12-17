@echo off
setlocal EnableExtensions DisableDelayedExpansion
call "%~dp0INSTALL.cmd" uninstall
exit /b %errorlevel%
