@echo off
pushd "%~dp0"
set PYTHONUTF8=1
python.exe -B serve.py --stop
if errorlevel 1 pause
popd
