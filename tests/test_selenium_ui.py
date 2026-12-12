"""
Selenium Tabanlı Uçtan Uca (E2E) Arayüz Testleri
================================================

Gerçek bir Uvicorn sunucusu ayağa kaldırılır, derlenmiş React arayüzü
(`frontend/dist`) headless Chrome ile açılır ve kullanıcı akışları uçtan uca
doğrulanır. Böylece ders dokümanındaki "Selenium veya farklı bir araçla en az
3 test senaryosu" şartı, NUnit/xUnit muadili `unittest.TestCase` sınıflarıyla
karşılanır.

Senaryolar:
  * UI-01  Ana sayfa yüklenir, backend bağlantısı kurulur ve görev listesi gelir
  * UI-02  "Özel Kod" modunda hazır şablon seçilip graf başarıyla üretilir
  * UI-03  Koyu tema değişimi ve metrikler penceresinin açılıp kapanması
  * UI-04  RL Coverage penceresi açılır ve canlı Cover Rate sonucu görüntülenir

Selenium veya Chrome kurulu değilse testler hata vermek yerine atlanır.
"""

import os
import socket
import subprocess
import sys
import time
import unittest
import urllib.error
import urllib.request
from pathlib import Path

try:
    from selenium import webdriver
    from selenium.webdriver.chrome.options import Options
    from selenium.webdriver.common.by import By
    from selenium.webdriver.support import expected_conditions as EC
    from selenium.webdriver.support.ui import Select, WebDriverWait

    HAS_SELENIUM = True
except ImportError:  # pragma: no cover - ortamda Selenium yoksa
    HAS_SELENIUM = False

ROOT_DIR = Path(__file__).resolve().parent.parent
FRONTEND_INDEX = ROOT_DIR / "frontend" / "dist" / "index.html"
CHROME_BINARY = next(
    (
        path
        for path in (
            os.environ.get("CHROME_BIN"),
            "/usr/bin/google-chrome",
            "/usr/bin/google-chrome-stable",
            "/usr/bin/chromium",
            "/usr/bin/chromium-browser",
        )
        if path and Path(path).exists()
    ),
    None,
)

SKIP_REASON = (
    "Selenium kurulu değil" if not HAS_SELENIUM
    else "Chrome tarayıcı bulunamadı" if CHROME_BINARY is None
    else "frontend/dist derlenmemiş" if not FRONTEND_INDEX.exists()
    else None
)


def _find_free_port() -> int:
    """İşletim sisteminden boş bir TCP portu ister."""
    with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as sock:
        sock.bind(("127.0.0.1", 0))
        return int(sock.getsockname()[1])


def _wait_for_server(url: str, timeout: float = 30.0) -> None:
    """Sunucu /api/health uç noktası yanıt verene kadar bekler."""
    deadline = time.monotonic() + timeout
    last_error: Exception | None = None
    while time.monotonic() < deadline:
        try:
            with urllib.request.urlopen(url, timeout=1.5) as response:
                if response.status == 200:
                    return
        except (urllib.error.URLError, OSError) as exc:
            last_error = exc
        time.sleep(0.2)
    raise RuntimeError(f"Test sunucusu başlatılamadı: {url} ({last_error})")


@unittest.skipIf(SKIP_REASON is not None, SKIP_REASON or "")
class SeleniumUITest(unittest.TestCase):
    """UI-01..UI-03: Canlı sunucu + headless Chrome ile arayüz testleri."""

    @classmethod
    def setUpClass(cls) -> None:
        cls.port = _find_free_port()
        cls.base_url = f"http://127.0.0.1:{cls.port}"
        env = os.environ.copy()
        env["PYTHONPATH"] = str(ROOT_DIR)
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
            cwd=str(ROOT_DIR),
            env=env,
            stdout=subprocess.DEVNULL,
            stderr=subprocess.DEVNULL,
        )
        try:
            _wait_for_server(f"{cls.base_url}/api/health")
        except Exception:
            cls.server.terminate()
            cls.server.wait(timeout=10)
            raise

    @classmethod
    def tearDownClass(cls) -> None:
        cls.server.terminate()
        try:
            cls.server.wait(timeout=10)
        except subprocess.TimeoutExpired:  # pragma: no cover - beklenmeyen durum
            cls.server.kill()
            cls.server.wait(timeout=10)

    def setUp(self) -> None:
        options = Options()
        options.add_argument("--headless=new")
        options.add_argument("--no-sandbox")
        options.add_argument("--disable-dev-shm-usage")
        options.add_argument("--disable-gpu")
        options.add_argument("--window-size=1440,1000")
        if CHROME_BINARY:
            options.binary_location = CHROME_BINARY

        self.driver = webdriver.Chrome(options=options)
        self.driver.set_page_load_timeout(30)
        self.wait = WebDriverWait(self.driver, 20)

    def tearDown(self) -> None:
        self.driver.quit()

    def test_ui01_homepage_loads_and_backend_connects(self):
        """UI-01: Ana sayfa açılmalı, API bağlantısı ve görev listesi görünmeli."""
        self.driver.get(self.base_url)

        self.assertIn("AutoTest-RL", self.driver.title)
        self.assertTrue(
            self.driver.find_element(By.XPATH, "//span[text()='AutoTest-RL']").is_displayed()
        )

        # Backend sağlık kontrolü tamamlanınca bağlantı göstergesi "API" olur
        self.wait.until(
            EC.presence_of_element_located(
                (By.CSS_SELECTOR, "span[title='FastAPI analiz sunucusu bağlı']")
            )
        )

        # HumanEval görev listesi backend'den yüklenmeli (HumanEval/0)
        task_button = self.wait.until(
            EC.presence_of_element_located(
                (By.XPATH, "//button[contains(., 'has_close_elements')]")
            )
        )
        self.assertIn("has_close_elements", task_button.text)

    def test_ui02_preset_selection_generates_graph(self):
        """UI-02: Hazır şablon seçilip "Grafiği Oluştur" ile graf üretilmeli."""
        self.driver.get(self.base_url)

        custom_tab = self.wait.until(
            EC.element_to_be_clickable(
                (By.XPATH, "//button[@role='tab'][.//span[text()='Özel Kod']]")
            )
        )
        custom_tab.click()

        preset = Select(
            self.wait.until(EC.element_to_be_clickable((By.ID, "preset-select")))
        )
        preset.select_by_visible_text("İkili Arama (Binary Search)")

        editor = self.driver.find_element(By.ID, "custom-code-editor")
        self.wait.until(lambda _: "def binary_search" in editor.get_attribute("value"))
        self.assertIn("while left <= right", editor.get_attribute("value"))

        analyze_button = self.wait.until(
            EC.element_to_be_clickable(
                (By.XPATH, "//button[.//span[text()='Grafiği Oluştur']]")
            )
        )
        analyze_button.click()

        # React Flow, her düğüm için .react-flow__node üretir
        self.wait.until(
            lambda driver: len(driver.find_elements(By.CSS_SELECTOR, ".react-flow__node")) > 0
        )
        self.assertGreater(
            len(self.driver.find_elements(By.CSS_SELECTOR, ".react-flow__node")), 0
        )

    def test_ui03_theme_toggle_and_metrics_modal(self):
        """UI-03: Koyu tema uygulanmalı ve metrikler penceresi açılıp kapanmalı."""
        self.driver.get(self.base_url)

        dark_button = self.wait.until(
            EC.element_to_be_clickable(
                (By.CSS_SELECTOR, "button[title='Koyu tema (Soft Dark)']")
            )
        )
        dark_button.click()
        self.wait.until(
            lambda driver: driver.find_element(By.TAG_NAME, "html").get_attribute(
                "data-theme"
            )
            == "dark"
        )

        metrics_button = self.wait.until(
            EC.element_to_be_clickable(
                (By.XPATH, "//button[contains(., 'Metrikler')]")
            )
        )
        metrics_button.click()

        dialog = self.wait.until(
            EC.visibility_of_element_located(
                (
                    By.CSS_SELECTOR,
                    "div[role='dialog'][aria-labelledby='metrics-modal-title']",
                )
            )
        )
        self.assertIn("Yazılım Metrikleri", dialog.text)

        close_button = dialog.find_element(By.CSS_SELECTOR, "button[aria-label='Kapat']")
        close_button.click()
        self.wait.until(EC.invisibility_of_element(dialog))

    def test_ui04_rl_coverage_modal_displays_cover_rate(self):
        """UI-04: RL Coverage penceresi açılmalı, Cover Rate sonucunu göstermeli ve kapanmalı."""
        self.driver.get(self.base_url)

        self.wait.until(
            EC.presence_of_element_located(
                (By.XPATH, "//button[contains(., 'has_close_elements')]")
            )
        )

        rl_button = self.wait.until(
            EC.element_to_be_clickable(
                (By.XPATH, "//button[contains(., 'RL Coverage')]")
            )
        )
        rl_button.click()

        dialog = self.wait.until(
            EC.visibility_of_element_located(
                (
                    By.CSS_SELECTOR,
                    "div[role='dialog'][aria-labelledby='coverage-modal-title']",
                )
            )
        )
        self.wait.until(
            lambda _: (
                "RL Cover Rate" in dialog.text
                and "Cover Rate" in dialog.text
                and "Test Sayısı" in dialog.text
            )
        )
        self.assertIn("Cover Rate", dialog.text)
        self.assertIn("Test Sayısı", dialog.text)

        close_button = dialog.find_element(By.CSS_SELECTOR, "button[aria-label='Kapat']")
        close_button.click()
        self.wait.until(EC.invisibility_of_element(dialog))


if __name__ == "__main__":
    unittest.main()
