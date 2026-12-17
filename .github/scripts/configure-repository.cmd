@echo off
setlocal
title NotificationInbox - GitHub repository settings
rem Maintainer only. Requires GitHub CLI authenticated as a repository admin.
rem Solo per chi amministra la repo. Richiede GitHub CLI con accesso amministrativo.
set "REPO=GhostYT23/NotificationInbox"
echo NotificationInbox by GhostYT23 - GitHub About, topics and private vulnerability reporting
echo This changes only GitHub settings for %REPO%.
echo Questo script modifica solo le impostazioni GitHub di %REPO%.
where gh >nul 2>nul
if errorlevel 1 (
    echo Install GitHub CLI / Installa GitHub CLI - https://cli.github.com/
    goto failed
)
gh auth status --hostname github.com >nul 2>nul
if errorlevel 1 (
    echo Sign in first / Prima accedi con gh auth login --hostname github.com
    goto failed
)
set "GH_HOST=github.com"
gh repo edit "%REPO%" --description "Find the Discord ping you missed. A Vencord plugin with searchable local history, direct links to messages and synced read status. Available in English and Italian." --homepage "https://github.com/GhostYT23/NotificationInbox/releases/latest"
if errorlevel 1 goto failed
gh repo edit "%REPO%" --add-topic discord --add-topic vencord --add-topic vencord-plugin --add-topic vencord-userplugin --add-topic notifications --add-topic notification-history --add-topic typescript --add-topic react
if errorlevel 1 goto failed
gh api -X PUT "repos/%REPO%/private-vulnerability-reporting"
if errorlevel 1 goto failed
gh api "repos/%REPO%" --jq "{description,homepage,topics}"
if errorlevel 1 goto failed
gh api "repos/%REPO%/private-vulnerability-reporting"
if errorlevel 1 goto failed
echo Done. / Operazione completata.
pause
exit /b 0

:failed
echo Setup incomplete. Check your GitHub admin permissions and the message above.
echo Configurazione incompleta. Controlla i permessi di amministratore e il messaggio qui sopra.
pause
exit /b 1
