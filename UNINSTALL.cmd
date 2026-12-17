@echo off
rem NotificationInbox by GhostYT23 - MIT License
setlocal EnableExtensions DisableDelayedExpansion
call "%~dp0INSTALL.cmd" uninstall
exit /b %errorlevel%
