@echo off
pushd "%~dp0"
set PYTHONUTF8=1
python.exe -B launch.py
if errorlevel 1 pause
popd
