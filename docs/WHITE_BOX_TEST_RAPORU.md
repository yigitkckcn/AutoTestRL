# White-Box Test Raporu

**Proje:** AutoTest-RL — Otomatik TestCase ve Kod Graf Analizörü  
**Kapsam:** Beyaz kutu (white-box) birim testleri + Selenium uçtan uca arayüz testleri  
**Tarih:** 12 Aralık 2026  
**Sonuç:** 60/60 backend testi (%100, backend satır kapsamı **%95**) ve 26/26 frontend testi (%100, frontend satır kapsamı **%94.53**) geçti.

---

## 1. Amaç ve Yaklaşım

Ders notlandırma ölçütündeki

> "White Box – en az 3 adet Selenium veya farklı araç ile NUnit/XUnit/JUnit test case"

maddesi için iki katmanlı bir test paketi hazırlanmıştır:

1. **White-box birim testleri (`tests/test_whitebox.py`)** — Belgedeki C# MSTest
   `HomeController.Register` örneğinde olduğu gibi denetleyiciler (controller) ve
   servisler **HTTP katmanı tamamen atlanarak doğrudan** çağrılır; dönüş değerleri
   ve fırlatılan istisnalar doğrulanır. Python tarafında NUnit/xUnit/JUnit muadili
   olarak standart kütüphanedeki `unittest.TestCase` kullanılmıştır.
2. **Selenium uçtan uca testleri (`tests/test_selenium_ui.py`)** — Gerçek bir
   Uvicorn sunucusu ve headless Chrome ile derlenmiş React arayüzü
   (`frontend/dist`) üzerinde kullanıcı akışları doğrulanır.

White-box testlerinde `TestClient`/`httpx` **kullanılmaz**; bu sayede testler
yalnızca iş mantığını (business logic) sınar, ağ ve HTTP katmanından bağımsızdır.

### Neden `unittest`?

| Ders dokümanı | Bu projedeki karşılığı |
|---|---|
| NUnit `[TestFixture]` / xUnit `class` | `unittest.TestCase` alt sınıfı |
| `[Test]` / `[Fact]` | `test_*` metodu |
| `Assert.AreEqual(...)` | `self.assertEqual(...)` |
| `Assert.Throws<...>(...)` | `self.assertRaises(...)` |
| `HomeController.Register(...)` doğrudan çağrısı | `dataset_controller.get_humaneval_tasks(...)` doğrudan çağrısı |

---

## 2. Test Ortamı

| Bileşen | Sürüm / Değer |
|---|---|
| Python | 3.15.2 (proje sanal ortamı `./venv`) |
| Test çatısı | `pytest 9.2.0` + `unittest` |
| Kapsam aracı | `pytest-cov 7.1.0` (`coverage`) |
| Selenium | `selenium 4.55.0` |
| Tarayıcı | Google Chrome 158 (headless) |
| Web sunucusu | `uvicorn 0.56.0` (test sırasında otomatik başlatılır) |
| İşletim sistemi | Linux |

Selenium veya Chrome kurulu değilse arayüz testleri **hata vermez**, otomatik
olarak `skipped` olur. Sunucu portu işletim sisteminden dinamik olarak alınır,
böylece geliştirme sunucusuyla çakışma yaşanmaz.

---

## 3. White-Box Test Senaryoları (WB-01 … WB-10)

| No | Test Adı | Çağrılan Birim | Girdi | Beklenen Sonuç | Durum |
|---|---|---|---|---|---|
| WB-01 | `test_wb01_default_pagination` | `dataset_controller.get_humaneval_tasks` | `page=1, page_size=20` | `total=164`, `total_pages=9`, 20 öğe, kimlik `HumanEval/*` | ✅ |
| WB-02 | `test_wb02_search_filter` | `dataset_controller.get_humaneval_tasks` | `search="has_close_elements"` | En az 1 sonuç; sonuçlardan biri `has_close_elements` içerir | ✅ |
| WB-03 | `test_wb03_unknown_task_raises_404` | `dataset_controller.get_humaneval_task` | `"HumanEval/99999"` ve `"HumanEval/0"` | Bilinmeyen kimlikte `HTTPException(404)`; geçerli kimlikte tam kod | ✅ |
| WB-04 | `test_wb04_blank_code_rejected` | `graph_controller.generate_graph` | Yalnızca boşluk içeren kod | `HTTPException(400)` | ✅ |
| WB-05 | `test_wb05_cfg_if_else_branches` | `graph_controller.generate_graph` | `if/else` içeren fonksiyon, `graph_type=cfg` | McCabe `V(G)=2`; `entry`, `condition`, `exit` düğümleri; `True`/`False` kenarları | ✅ |
| WB-06 | `test_wb06_ast_contains_assignment` | `graph_controller.generate_graph` | `x = 42` / `y = x + 1`, `graph_type=ast` | AST grafı; `Assign` düğümü; düğüm sayısı > 0 | ✅ |
| WB-07 | `test_wb07_blank_code_rejected` | `metric_controller.analyze_metrics` | Boş kod | `HTTPException(400)` | ✅ |
| WB-08 | `test_wb08_line_and_complexity_metrics` | `metric_controller.analyze_metrics` | `def add(a, b): return a + b` | `LOC ≥ 2`, `SLOC ≥ 2`, `CC=1`, derece `A`, 5 Kiviyat ekseni, ≥ 10 metrik kartı | ✅ |
| WB-09 | `test_wb09_coverage_rate_is_consistent` | `coverage_controller.analyze_coverage` | `add` fonksiyonu + `assert add(1, 2) == 3` | `cover_rate ∈ [0, 100]`; `covered + uncovered == total_executable`; `total_tests ≥ 1` | ✅ |
| WB-10 | `test_wb10_quality_metrics_within_bounds` | `quality_controller.analyze_test_quality` | Aynı kaynak + test, `max_mutants=5` | `mutation_score` ve `compilation_rate` ∈ `[0, 100]`; `test_quality` dolu | ✅ |
| WB-11 | `test_wb11_rl_coverage_qlearning_executes` | `coverage_controller.analyze_coverage` | `if/else` (`sign`), `use_rl=True`, `rl_episodes=10` | `rl_enabled=True`, `rl_episodes_run ≥ 1`, `cover_rate ≥ baseline_cover_rate`, satır toplamı tutarlı | ✅ |
| WB-12 | `test_wb12_batch_datasets_and_unknown_404` | `batch_controller.list_benchmark_datasets` & `list_dataset_tasks` | `list_benchmark_datasets()` ve `"olmayan_veri_seti"` | 4 veri seti + Dateleake denetimi; bilinmeyen veri setinde `HTTPException(404)` | ✅ |

### Testlerin kapsadığı katmanlar

- **Controller katmanı (6/6):** `dataset_controller`, `graph_controller`,
  `metric_controller`, `coverage_controller`, `quality_controller`,
  `batch_controller`
- **Service katmanı:** `DatasetService`, `MetricService`, `CoverageService`,
  `TestQualityService`, `MutationService`
- **Repository / model katmanı:** dolaylı olarak (DTO alanları ve sayfalama
  doğrulamaları üzerinden)
- **Hata yolları:** boş girdi (400) ve bulunamayan kayıt (404) senaryoları

---

## 4. Selenium Uçtan Uca Testleri (UI-01 … UI-03)

| No | Test Adı | Akış | Doğrulananlar | Durum |
|---|---|---|---|---|
| UI-01 | `test_ui01_homepage_loads_and_backend_connects` | Ana sayfayı aç | Sayfa başlığı `AutoTest-RL`; marka görünür; `API` bağlantı göstergesi; `has_close_elements` görev düğmesi backend'den yüklendi | ✅ |
| UI-02 | `test_ui02_preset_selection_generates_graph` | "Özel Kod" sekmesi → "İkili Arama (Binary Search)" şablonu → "Grafiği Oluştur" | Metin alanında `def binary_search` ve `while left <= right`; React Flow `.react-flow__node` düğümleri oluştu | ✅ |
| UI-03 | `test_ui03_theme_toggle_and_metrics_modal` | "Koyu" tema → "Metrikler" → "Kapat" | `html[data-theme="dark"]`; `metrics-modal-title` başlıklı dialog; başlık metni; kapatınca dialog kaybolur | ✅ |
| UI-04 | `test_ui04_rl_coverage_modal_displays_cover_rate` | Ana sayfa → "RL Coverage" → "Kapat" | `coverage-modal-title` başlıklı dialog açılır; canlı `"RL Cover Rate"`, `"Cover Rate"` ve `"Test Sayısı"` metinleri görünür; kapatınca kaybolur | ✅ |

Selenium testleri; gerçek sunucu, gerçek tarayıcı ve gerçek API çağrıları
kullandığı için entegrasyon katmanını da uçtan uca doğrular.

---

## 5. Çalıştırma

```bash
# Tüm testler (birim + entegrasyon + Selenium UI)
./venv/bin/python -m pytest tests/ -q

# Kapsam raporuyla
./venv/bin/python -m pytest --cov=backend --cov-report=term tests/ -q

# Yalnızca white-box testleri (pytest)
./venv/bin/python -m pytest tests/test_whitebox.py -v

# Yalnızca white-box testleri (xUnit tarzı, unittest)
./venv/bin/python -m unittest tests.test_whitebox -v

# Yalnızca Selenium UI testleri
./venv/bin/python -m pytest tests/test_selenium_ui.py -v
```

---

## 6. Sonuçlar

```text
$ ./venv/bin/python -m pytest tests/ -q
60 passed, 1 warning in ~12s

$ ./venv/bin/python -m pytest --cov=backend --cov-report=term tests/ -q
TOTAL   2381   129   95%

$ cd frontend && npm run test:coverage
Test Files  4 passed (4) · Tests  26 passed (26) · Lines: %94.53
```

| Metrik | Değer |
|---|---|
| Toplam backend testi | 60 |
| Geçen backend testi | 60 (%100) |
| White-box testi | 12 (`WB-01` … `WB-12`) |
| Selenium UI testi | 4 (`UI-01` … `UI-04`) |
| Backend satır kapsamı | %95 (2381 ifadeden 2252'si) |
| Toplam frontend testi (Vitest) | 26 (4/4 dosya geçti, %94.53 satır kapsamı) |
| Ortalama backend çalışma süresi | ~12 saniye |

### Öne çıkan kapsam değerleri

| Modül | Kapsam |
|---|---|
| `controllers/dataset_controller.py` | %100 |
| `services/dataset_service.py` | %100 |
| `services/metric_service.py` | %100 |
| `services/rl_agent.py` | %98 |
| `services/graph/cfg_generator.py` | %98 |
| `services/graph/ast_generator.py` | %97 |
| `services/batch_test_service.py` | %94 |
| `services/coverage_service.py` | %94 |
| `controllers/batch_controller.py` | %93 |
| `services/mutation_service.py` | %92 |
| `services/test_quality_service.py` | %88 |
| `repositories/benchmark_repository.py` | %86 |

> Not: Tek uyarı, üçüncü taraf `starlette.testclient` bileşeninden gelen
> `httpx` deprecation uyarısıdır; proje koduna ait değildir.

---

## 7. Test Tasarım Notları

1. **HTTP katmanı atlanıyor:** White-box testleri `TestClient` yerine denetleyici
   fonksiyonlarını doğrudan çağırır. Böylece ağ, serileştirme ve yönlendirme
   katmanı devre dışı kalır; yalnızca iş mantığı sınanır.
2. **Varsayılan parametreler açıkça veriliyor:** FastAPI'nin `Query(...)`
   varsayılanları doğrudan fonksiyon çağrısında `Query` nesnesi olarak
   geçeceği için testlerde `page`, `page_size` ve `search` değerleri bilinçli
   olarak açıkça belirtilir.
3. **İki farklı karmaşıklık değeri:** Özel CFG üreticisi `V(G) = E - N + 2`
   formülünü, Radon ise kendi McCabe hesabını kullanır. Bu nedenle WB-05 CFG
   değerini, WB-08 ise Radon değerini ayrı ayrı doğrular.
4. **Dinamik port:** Selenium testleri Uvicorn'u işletim sisteminden alınan boş
   bir portta başlatır; sabit `8000` portu kullanılmaz, böylece yerel geliştirme
   sunucusuyla çakışma olmaz.
5. **Pytest toplama uyarısı:** `TestQualityAnalyzeRequest` sınıfı `Test` ön eki
   taşıdığı için pytest onu test sınıfı sanıyordu; import takma adı
   (`QualityAnalyzeRequest`) ile uyarı giderildi.

---

## 8. Değerlendirme

- Ölçütte istenen **en az 3 test case** şartı, 12 white-box + 4 Selenium
  senaryosuyla fazlasıyla karşılanmıştır.
- White-box testleri denetleyici ve servisleri doğrudan çağırarak HTTP
  katmanından bağımsız, hızlı ve deterministik çalışır.
- Selenium testleri gerçek tarayıcıda gerçek kullanıcı akışlarını doğrulayarak
  arayüz regresyonlarını yakalar.
- Test paketi CI hatlarına (`.github/workflows/ci.yml` ve `.github/workflows/main.yml`)
  bağlıdır; her push ve pull request'te otomatik çalışır, backend + frontend
  kapsam raporlarını üretir ve SonarCloud analizini besler.
