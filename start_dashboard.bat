@echo off
cd /d "%~dp0"
set "CTS_PYTHON=%LOCALAPPDATA%\Programs\Python\Python312-32\python.exe"
if not exist "%CTS_PYTHON%" (
  echo Python 3.12 32-bit was not found at %CTS_PYTHON%
  pause
  exit /b 1
)
"%CTS_PYTHON%" dashboard.py
pause
