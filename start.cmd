@echo off
setlocal
pushd "%~dp0"
if "%~1"=="" (
  python -I -B -X utf8 serve.py
) else (
  python -I -B -X utf8 serve.py --project "%~f1"
)
if errorlevel 1 pause
popd
endlocal
