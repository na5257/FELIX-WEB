@echo off
REM Double-click this file to open the FELIX website preview in your browser.
REM Nothing is uploaded anywhere. The site runs only on your own computer.

set PORT=8765
set URL=http://localhost:%PORT%/index.html

echo Starting the FELIX preview...
echo Opening: %URL%
echo.
echo Keep this window open while you browse. Close it to stop.

start "" "%URL%"

cd /d "%~dp0site"

REM Try the Windows Python launcher first, then python.
py -3 -m http.server %PORT% 2>nul || python -m http.server %PORT%
