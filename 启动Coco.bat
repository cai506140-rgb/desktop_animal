@echo off
cd /d "%~dp0"

where pythonw >nul 2>nul
if %errorlevel%==0 (
  start "" pythonw coco.py
  exit /b
)

where pyw >nul 2>nul
if %errorlevel%==0 (
  start "" pyw coco.py
  exit /b
)

where py >nul 2>nul
if %errorlevel%==0 (
  start "" py coco.py
  exit /b
)

echo Could not find pythonw, pyw, or py. Please install Python and PySide6 first.
pause
