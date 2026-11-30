@echo off
rem Checks the song sheets, then serves the piano on http://localhost:3000 and opens it.
cd /d "%~dp0"
call npm test || (echo Tests failed, not starting. & pause & exit /b 1)
start "" http://localhost:3000
npx --yes serve -l 3000 .
