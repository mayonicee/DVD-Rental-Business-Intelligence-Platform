@echo off
echo ============================================
echo   DVD Rental Analytics - Starting Backend
echo ============================================
echo.

cd /d "%~dp0"

echo [1/3] Checking Python...
python --version
if errorlevel 1 (
    echo ERROR: Python tidak ditemukan!
    pause
    exit /b 1
)

echo.
echo [2/3] Installing dependencies...
pip install -r backend/requirements.txt

echo.
echo [3/3] Starting FastAPI server...
echo.
echo  API akan berjalan di: http://localhost:8000
echo  API Docs (Swagger)  : http://localhost:8000/docs
echo  Dashboard           : http://localhost:8000
echo.
echo  Tekan CTRL+C untuk menghentikan server
echo ============================================

python -m uvicorn backend.main:app --host 0.0.0.0 --port 8000 --reload
pause
