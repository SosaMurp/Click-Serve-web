@echo off
rem Inicia el servicio de comparacion de rostro en http://127.0.0.1:8000 (lo usa el backend).
cd /d "%~dp0"
if not exist .venv\Scripts\python.exe (
  echo Falta instalar. Ver README.md, seccion "Instalacion en Windows".
  exit /b 1
)
.venv\Scripts\python -m uvicorn main:app --host 127.0.0.1 --port 8000
