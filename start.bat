@echo off
setlocal
cd /d "%~dp0"
set PORT=8765

echo ========================================================
echo   Simon256px ASCII Art — Studio
echo   Ouverture sur http://localhost:%PORT%/
echo   Ferme cette fenetre pour arreter le serveur local.
echo ========================================================
echo.

where python >nul 2>nul
if %errorlevel%==0 (
  start "" "http://localhost:%PORT%/"
  python -m http.server %PORT%
  goto :eof
)

where py >nul 2>nul
if %errorlevel%==0 (
  start "" "http://localhost:%PORT%/"
  py -m http.server %PORT%
  goto :eof
)

where npx >nul 2>nul
if %errorlevel%==0 (
  start "" "http://localhost:%PORT%/"
  npx --yes serve -l %PORT% .
  goto :eof
)

echo Python et Node.js introuvables, ouverture directe de index.html...
start "" "%~dp0index.html"
