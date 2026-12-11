@echo off
chcp 65001 >nul
cd /d "%~dp0"

where py >nul 2>nul
if %errorlevel%==0 (
    py -3 run.py
    goto :end
)

where python >nul 2>nul
if %errorlevel%==0 (
    python run.py
    goto :end
)

echo [HATA] Python 3 bulunamadi. Lutfen https://www.python.org/downloads/ adresinden Python 3.10+ kurun ve kurulumda "Add Python to PATH" secenegini isaretleyin.
pause
exit /b 1

:end
if not %errorlevel%==0 (
    echo.
    echo Uygulama hata ile sonlandi. Cikis icin bir tusa basin...
    pause
)
