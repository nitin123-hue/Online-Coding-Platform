@echo off
setlocal
cd /d "%~dp0"
where node >nul 2>&1 || goto missingnode
where npm >nul 2>&1 || goto missingnode
if exist ".venv\Scripts\python.exe" goto install
where py >nul 2>&1
if errorlevel 1 (
    python -m venv .venv || goto missingpython
) else (
    py -3 -m venv .venv || goto missingpython
)
:install
".venv\Scripts\python.exe" -m pip install -r requirements.txt || goto failed
call npm ci --no-fund --no-audit || goto failed
call npm run build || goto failed
echo Open http://127.0.0.1:8000 once the server starts.
".venv\Scripts\python.exe" -m uvicorn server.main:app --host 127.0.0.1 --port 8000
exit /b %errorlevel%
:missingnode
echo Install Node.js 22.12 or newer with npm, then reopen your terminal.
goto failed
:missingpython
echo Install Python 3.12 with the Windows launcher.
:failed
pause
exit /b 1
