"""
Selenium UI (Kara Kutu / Uçtan Uca) Testleri — White-Box paketinin tamamlayıcısı.

Notlandırma belgesindeki "Selenium yada Farklı Bir Araç" seçeneği için
gerçek tarayıcı üzerinde 3 adet uçtan uca test çalıştırır.

Çalıştırma:
    ./venv/bin/python -m pytest tests/test_selenium_ui.py -v

Selenium veya Chrome bulunamazsa testler hata vermek yerine otomatik
olarak `skipped` işaretlenir; böylece CI ortamını kırmaz.
"""
import socket
import subprocess
import sys
import time
import unittest
import urllib.error
import urllib.request
from pathlib import Path

PROJECT_ROOT = Path(__file__).resolve().parents[1]

skip_reason = None
try:
    from selenium import webdriver
    from selenium.webdriver.chrome.options import Options
    from selenium.webdriver.common.by import By
    from selenium.webdriver.support import expected_conditions as EC
    from selenium.webdriver.support.ui import Select, WebDriverWait
except ImportError:  # pragma: no cover - ortam bağımlı
    webdriver = None  # type: ignore
    skip_reason = "selenium kurulu değil (pip install selenium)"


def _free_port() -> int:
    with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as s:
        s.bind(("127.0.0.1", 0))
        return int(s.getsockname()[1])


def _wait_for_health(url: str, timeout: float = 40.0) -> bool:
    deadline = time.time() + timeout
    while time.time() < deadline:
        try:
            with urllib.request.urlopen(url, timeout=2) as resp:
                if resp.status == 200:
                    return True
        except (urllib.error.URLError, ConnectionError, TimeoutError):
            time.sleep(0.4)
    return False


@unittest.skipIf(webdriver is None, skip_reason or "selenium yok")
class SeleniumUITests(unittest.TestCase):
    """Gerçek tarayıcıda 3 temel kullanıcı akışını doğrular."""

    @classmethod
    def setUpClass(cls) -> None:
        cls.port = _free_port()
        cls.base_url = f"http://127.0.0.1:{cls.port}"

        cls.server = subprocess.Popen(
            [
                sys.executable,
                "-m",
                "uvicorn",
                "backend.main:app",
                "--host",
                "127.0.0.1",
                "--port",
                str(cls.port),
                "--log-level",
                "warning",
            ],
            cwd=str(PROJECT_ROOT),
            stdout=subprocess.DEVNULL,
            stderr=subprocess.DEVNULL,
        )

        if not _wait_for_health(f"{cls.base_url}/api/health"):
            cls.server.terminate()
            raise unittest.SkipTest("FastAPI sunucusu test için başlatılamadı")

        options = Options()
        chrome_bin = Path("/usr/bin/google-chrome")
        if chrome_bin.exists():
            options.binary_location = str(chrome_bin)
        for arg in ("--headless=new", "--no-sandbox", "--disable-dev-shm-usage",
                    "--disable-gpu", "--window-size=1440,900"):
            options.add_argument(arg)

        try:
            cls.driver = webdriver.Chrome(options=options)
        except Exception as exc:  # pragma: no cover - ortam bağımlı
            cls.server.terminate()
            raise unittest.SkipTest(f"Chrome/ChromeDriver başlatılamadı: {exc}")

        cls.driver.set_page_load_timeout(30)
        cls.wait = WebDriverWait(cls.driver, 20)

    @classmethod
    def tearDownClass(cls) -> None:
        if getattr(cls, "driver", None):
            cls.driver.quit()
        if getattr(cls, "server", None):
            cls.server.terminate()
            try:
                cls.server.wait(timeout=5)
            except subprocess.TimeoutExpired:  # pragma: no cover
                cls.server.kill()

    def _open_home(self) -> None:
        self.driver.get(self.base_url)
        self.wait.until(EC.presence_of_element_located((By.CSS_SELECTOR, "#root")))

    # ------------------------------------------------------------------
    # TC-SEL-01: Ana sayfa açılışı, marka ve görev paneli
    # ------------------------------------------------------------------
    def test_01_home_page_loads_with_brand_and_task_panel(self):
        self._open_home()

        self.assertIn("AutoTest-RL", self.driver.title)

        brand = self.wait.until(
            EC.visibility_of_element_located(
                (By.XPATH, "//span[normalize-space(text())='AutoTest-RL']")
            )
        )
        self.assertTrue(brand.is_displayed())

        sidebar = self.driver.find_element(
            By.CSS_SELECTOR, "aside[aria-label='Görev ve Kod Seçimi']"
        )
        self.assertTrue(sidebar.is_displayed())

        # HumanEval görev listesi asenkron yüklenir; "problem" sayacı beklenir.
        self.wait.until(
            lambda d: "problem" in d.find_element(
                By.CSS_SELECTOR, "aside[aria-label='Görev ve Kod Seçimi']"
            ).text
        )

    # ------------------------------------------------------------------
    # TC-SEL-02: Özel Kod sekmesi ve hazır şablon seçimi
    # ------------------------------------------------------------------
    def test_02_custom_code_tab_and_preset_selection(self):
        self._open_home()

        custom_tab = self.wait.until(
            EC.element_to_be_clickable(
                (By.XPATH, "//button[@role='tab'][.//span[normalize-space()='Özel Kod']]")
            )
        )
        custom_tab.click()

        editor = self.wait.until(
            EC.visibility_of_element_located((By.ID, "custom-code-editor"))
        )
        self.assertTrue(editor.is_displayed())

        preset = Select(self.driver.find_element(By.ID, "preset-select"))
        preset.select_by_visible_text("İkili Arama (Binary Search)")  # preset #1

        self.wait.until(
            lambda d: "binary_search"
            in d.find_element(By.ID, "custom-code-editor").get_attribute("value")
        )

    # ------------------------------------------------------------------
    # TC-SEL-03: Arama filtresi ve metrik modalı (Radon/Halstead)
    # ------------------------------------------------------------------
    def test_03_search_filter_and_metrics_modal(self):
        self._open_home()

        search = self.wait.until(
            EC.visibility_of_element_located(
                (By.CSS_SELECTOR, "input[aria-label='Fonksiyon veya görev ara']")
            )
        )
        search.clear()
        search.send_keys("has_close_elements")

        # "1 / 164 eşleşme" benzeri filtre sayacı görünmeli.
        self.wait.until(
            lambda d: "eşleşme"
            in d.find_element(
                By.CSS_SELECTOR, "aside[aria-label='Görev ve Kod Seçimi']"
            ).text
        )

        metrics_button = self.wait.until(
            EC.element_to_be_clickable(
                (By.CSS_SELECTOR, "button[title*='Radon & Halstead']")
            )
        )
        metrics_button.click()

        dialog = self.wait.until(
            EC.visibility_of_element_located(
                (By.CSS_SELECTOR, "[role='dialog'][aria-labelledby='metrics-modal-title']")
            )
        )
        self.assertIn("Yazılım Metrikleri", dialog.text)
        self.assertIn("Kiviyat", dialog.text)


if __name__ == "__main__":
    unittest.main(verbosity=2)
