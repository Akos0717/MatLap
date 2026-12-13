@echo off
setlocal
set "APP_URL=file:///%~dp0index.html"
set "APP_URL=%APP_URL:\=/%"

:: Try Microsoft Edge in standalone desktop app window mode
where msedge >nul 2>&1
if %errorlevel%==0 (
  start "" msedge --app="%APP_URL%" --window-size=1280,840
  exit /b 0
)

if exist "%ProgramFiles(x86)%\Microsoft\Edge\Application\msedge.exe" (
  start "" "%ProgramFiles(x86)%\Microsoft\Edge\Application\msedge.exe" --app="%APP_URL%" --window-size=1280,840
  exit /b 0
)

:: Try Google Chrome in standalone desktop app window mode
if exist "%ProgramFiles%\Google\Chrome\Application\chrome.exe" (
  start "" "%ProgramFiles%\Google\Chrome\Application\chrome.exe" --app="%APP_URL%" --window-size=1280,840
  exit /b 0
)

:: Fallback to default browser
start "" "%~dp0index.html"
