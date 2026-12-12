#!/usr/bin/env python3
"""
AutoTest-RL: Otomatik TestCase ve Kod Graf Analizörü
Tek Komutla Çalıştırma Betiği (Launcher Script)
"""
import os
import sys
import subprocess
import webbrowser
import time
from pathlib import Path

BASE_DIR = Path(__file__).resolve().parent
VENV_DIR = BASE_DIR / "venv"
FRONTEND_DIR = BASE_DIR / "frontend"
DIST_DIR = FRONTEND_DIR / "dist"

IS_WINDOWS = sys.platform.startswith("win")
if IS_WINDOWS:
    os.system("")
PYTHON_EXE = VENV_DIR / ("Scripts/python.exe" if IS_WINDOWS else "bin/python")
PIP_EXE = VENV_DIR / ("Scripts/pip.exe" if IS_WINDOWS else "bin/pip")


def step(msg: str):
    print(f"\n\033[1;36m==>\033[0m \033[1m{msg}\033[0m")


def error(msg: str):
    print(f"\n\033[1;31m[HATA]\033[0m {msg}")
    sys.exit(1)


def check_and_setup_venv():
    """Python sanal ortamını ve bağımlılıkları kontrol eder"""
    if not VENV_DIR.exists():
        step("Python sanal ortamı (venv) oluşturuluyor...")
        subprocess.check_call([sys.executable, "-m", "venv", str(VENV_DIR)])

    step("Python bağımlılıkları kontrol ediliyor...")
    req_file = BASE_DIR / "requirements.txt"
    if req_file.exists():
        subprocess.check_call([str(PYTHON_EXE), "-m", "pip", "install", "-q", "--only-binary", ":all:", "-r", str(req_file)])


def check_and_build_frontend():
    """Frontend derlemesini kontrol eder, gerekirse derler"""
    if not (DIST_DIR / "index.html").exists():
        step("Frontend uygulaması ilk kez derleniyor...")
        if not (FRONTEND_DIR / "node_modules").exists():
            step("Node paketleri kuruluyor (npm install)...")
            subprocess.check_call(["npm", "install", "--ignore-scripts"], cwd=str(FRONTEND_DIR), shell=IS_WINDOWS)
        step("Vite derlemesi yapılıyor (npm run build)...")
        subprocess.check_call(["npm", "run", "build"], cwd=str(FRONTEND_DIR), shell=IS_WINDOWS)


def start_server():
    """Uvicorn sunucusunu başlatır ve tarayıcıyı açar"""
    step("AutoTest-RL Platformu başlatılıyor...")
    print("\033[32m" + "=" * 60)
    print("  AutoTest-RL: HumanEval Graph & Test Analiz Platformu")
    print("  Erişim Adresi: http://localhost:8000")
    print("  API Dokümantasyonu: http://localhost:8000/docs")
    print("  Durdurmak için: Ctrl + C")
    print("=" * 60 + "\033[0m\n")

    # Tarayıcıyı 1 saniye sonra aç
    def open_browser():
        time.sleep(1.2)
        try:
            webbrowser.open("http://localhost:8000")
        except Exception:
            pass

    import threading
    threading.Thread(target=open_browser, daemon=True).start()

    # Uvicorn'u sanal ortam üzerinden çalıştır
    env = os.environ.copy()
    env["PYTHONPATH"] = str(BASE_DIR)
    try:
        subprocess.run(
            [str(PYTHON_EXE), "-m", "uvicorn", "backend.main:app", "--host", "0.0.0.0", "--port", "8000"],
            cwd=str(BASE_DIR),
            env=env
        )
    except KeyboardInterrupt:
        print("\n\033[33mUygulama kullanıcı tarafından durduruldu. İyi çalışmalar!\033[0m")


if __name__ == "__main__":
    check_and_setup_venv()
    check_and_build_frontend()
    start_server()
