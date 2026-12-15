# AutoTest-RL: Reinforcement Learning ile Otomatik TestCase ve Kod Graf Analizörü

> **Ders:** Yazılım Sınama  
> **Proje:** Reinforcement Learning ile Otomatik TestCase Hazırlama  
> **Kapsam Durumu:** Tüm Kullanıcı Hikayeleri (**User Story 1–6**) + Kalite / Test / CI-CD Süreçleri Tamamlandı

AutoTest-RL; Python kaynak kodlarını **Kontrol Akış Grafı (CFG)** ve **Soyut Sözdizim Ağacı (AST)** olarak görselleştiren, **Radon & Halstead** ile 16+ yazılım metriği çıkaran, **LLM kullanmadan Tabular Q-Learning Reinforcement Learning** ajanıyla otomatik test senaryoları üretip **Cover Rate** artıran, **Mutation Score / Test Execution Time / Compilation Rate** ölçen ve **4 farklı benchmark veri seti** üzerinde **Dateleake önleme protokolü** ile toplu test raporu üreten tam yığın (Full-Stack) bir yazılım sınama platformudur.

---

## ✅ Proje Özeti ve Durum Tablosu

| Bileşen / Hikaye | Kapsam | Durum |
|---|---|---|
| **User Story-1** | HumanEval (164 problem) CFG & AST graf görselleştirme, Dagre yerleşimi, Düğüm İnceleyici, Özel Kod & PNG/SVG/JSON dışa aktarım | ✅ Tamamlandı |
| **User Story-2** | Radon & Halstead ile 19 metrik, 5 eksenli Kiviyat (Radar) Grafiği, Blok Histogramı ve JSON karne | ✅ Tamamlandı |
| **User Story-3** | **Tabular Q-Learning RL Ajanı** (LLM olmadan) + `sys.settrace` tabanlı satır bazlı Cover Rate hesabı | ✅ Tamamlandı |
| **User Story-4** | Cover Rate & Test Sayısı KPI kartları, Emma / ReSharper tarzı satır kapsama tablosu ve Q-Tablo görünümü | ✅ Tamamlandı |
| **User Story-5** | AST tabanlı **Mutation Score**, **Test Execution Time (ms)** ve **Compilation Rate (%)** analizi | ✅ Tamamlandı |
| **User Story-6** | 4 veri seti (271 benzersiz görev), 3 aşamalı **Dateleake önleme protokolü**, CSV/JSON toplu değerlendirme | ✅ Tamamlandı |
| **Arayüz (UI/UX)** | Soft Light (varsayılan) & Soft Dark çift tema, duyarlı panel düzeni, klavye kısayolları (`Ctrl+K`, `Ctrl+↵`) | ✅ Tamamlandı |
| **Test & Kalite** | **86 otomatik test** (60 Backend + 26 Frontend), **12 White-Box** (`unittest`), **4 Selenium E2E**, SonarCloud (`main.yml`) & CI (`ci.yml`) | ✅ %95 Backend · %94.53 Frontend |

---

## 🖼️ Ekran Görüntüleri (Arayüz Turu)

### 1. Ana Dashboard — Soft Light Tema & Kontrol Akış Grafiği (CFG)
> HumanEval görev gezgini, renk kodlu CFG düğümleri (`GİRİŞ`, `DÖNGÜ`, `KARAR`, `İŞLEM BLOĞU`, `RETURN`), mini harita ve sağda sözdizimi vurgulu Python kod paneli.

![Ana Dashboard - Soft Light CFG](docs/screenshots/01-dashboard-light-cfg.png)

### 2. Soft Dark Tema & Soyut Sözdizim Ağacı (AST)
> Tek tıkla geçiş yapılabilen göz yormayan **Soft Dark** mod ve fonksiyonun tam hiyerarşik **AST** ağaç görünümü.

![Ana Dashboard - Soft Dark AST](docs/screenshots/02-dashboard-dark-ast.png)

### 3. User Story-2 — Yazılım Metrikleri, Kiviyat (Radar) ve Blok Histogramı
> Bakım İndeksi (MI), Radon McCabe V(G), CFG V(G), Halstead ölçümleri, 5 eksenli Kiviyat radarı, karmaşıklık blok histogramı ve JSON indirme.

![Yazılım Metrikleri Modalı](docs/screenshots/03-metrics-modal.png)

### 4. User Story-3 & Story-4 — RL Cover Rate, Test Sayısı ve Emma / ReSharper Kapsama Görünümü
> LLM kullanılmadan çalıştırılan **Tabular Q-Learning** ajanı, baz vs RL Cover Rate karşılaştırması, toplam test sayısı, satır bazlı kapsama haritası ve Q-Tablo izlemesi.

![RL Cover Rate Analizi](docs/screenshots/04-rl-coverage-modal.png)

### 5. User Story-5 — Mutation Score, Test Execution Time ve Compilation Rate
> AST mutasyon operatörleriyle yakalanan/yaşayan mutant analizi, kullanıcı/RL test çalıştırma süre profili (ms) ve derlenme oranı.

![Story-5 Mutasyon ve Süre Sekmesi](docs/screenshots/05-story5-quality-tab.png)

### 6. User Story-6 — Toplu Test Modülü & Dateleake Önleme Raporu
> `TestGenEvalLite`, `TestGenEval`, `HumanEval` ve `67_Python_Code_Small_DataSet` veri setlerinin 3 aşamalı veri sızıntısı önleme protokolüyle toplu testi ve CSV/JSON dışa aktarımı.

![Story-6 Toplu Test Modülü](docs/screenshots/06-batch-test-modal.png)

---

## 🎯 Tamamlanan Özellikler ve Kullanıcı Hikayeleri

### User Story-1: HumanEval Kod Çizge Görselleştirmesi
- **HumanEval Entegrasyonu:** `data/humaneval.jsonl` içindeki **164 problem**; zorluk filtreleri (`Tümü`, `Kolay`, `Orta`, `Zor`), anlık arama (`Ctrl+K`) ve kod sekmeleri (`Tam Kod`, `Çözüm`, `Prompt`, `Testler`) ile gezilebilir.
- **Çift Graf Modu:**
  - **CFG (Control Flow Graph):** Temel bloklar, karar düğümleri (`If`), döngüler (`For`, `While`), `True`/`False` dalları, geri dönüş kenarları (`loop-back`) ve çıkış düğümleri (`V(G) = E - N + 2P`).
  - **AST (Abstract Syntax Tree):** Python `ast` modülü tabanlı sözdizimi ağacı.
- **İnteraktif Kanvas (`@xyflow/react` + `dagre`):** Sürükle/bırak, zoom/pan, mini-harita, Dikey (`TB`) / Yatay (`LR`) yerleşim, düğüme tıklayınca satır bazlı kod inceleme (**InspectorPanel**) ve **JSON / SVG / PNG** dışa aktarma.
- **Özel Kod Modu:** Hazır şablonlar (`Not Hesaplama`, `İkili Arama`, `Hesap Makinesi`) veya kullanıcı tarafından yazılan herhangi bir Python kodu için anlık analiz.

### User Story-2: Koddan 10+ Yazılım Metriği Üretimi
`radon` kütüphanesi ve özel CFG hesaplayıcısı üzerinden **19 metrik**, **5 eksenli Kiviyat (Radar) Grafiği** ve **Blok Histogramı (A–F)** üretilir:
- **Satır Metrikleri:** `LOC`, `SLOC`, `LLOC`, `Comments`, `Blank`, `Comment Ratio (%)`
- **Karmaşıklık & Bakım:** `Cyclomatic Complexity V(G)`, `CC Rank (A–F)`, `CFG V(G)`, `Decision Count`, `Loop Count`, `Function Count`, `Maintainability Index (MI)`, `MI Rank`
- **Halstead Metrikleri:** `Vocabulary (η)`, `Length (N)`, `Calculated Length`, `Volume (V)`, `Difficulty (D)`, `Effort (E)`, `Time (T)`, `Estimated Bugs (B = V / 3000)`

### User Story-3 & Story-4: LLM Olmadan RL Tabanlı Cover Rate ve Test Sayısı
- **Tabular Q-Learning RL Ajanı (`backend/services/rl_agent.py`):** Büyük dil modeli (LLM) kullanmaz; AST ve tip çıkarımından elde ettiği girdi uzayında (`ε-greedy` keşif, Q-tablosu güncelleme, kapsanmamış satır ödüllendirme) otomatik test girdileri üretir.
- **Gerçek Yürütme & İzleme (`backend/services/coverage_tracer.py`):** `sys.settrace` tabanlı izleyici ile hem kullanıcının testlerini hem RL ajanının ürettiği testleri çalıştırarak satır kapsama haritasını çıkarır.
- **Görselleştirme:** `Cover Rate` (`%`), `Baz vs RL Kazanım`, `Toplam Test Sayısı` (`Kullanıcı + RL`), Emma / ReSharper tarzı satır bazlı kapsama özeti, test senaryoları listesi ve öğrenme eğrisi / Q-Tablo görünümü.

### User Story-5: Test Kalitesi Metrikleri
- **Mutation Score (`backend/services/mutation_service.py`):** Karşılaştırma, aritmetik, mantıksal operatör ve sabit değerler üzerinde AST tabanlı mutantlar üreterek öldürülen/yaşayan mutant oranını hesaplar.
- **Test Execution Time (`ms`):** Kullanıcı testleri, RL testleri ve mutasyon çalıştırmaları için toplam, ortalama, min/maks süre profili.
- **Compilation Rate (`%`):** Kaynak kod ve üretilen test birimlerinin sentaks/derlenme başarı oranı.

### User Story-6: Toplu Test Modülü & Dateleake Önleme Protokolü
4 farklı veri seti toplam **271 benzersiz görev** ile tek panelde çalıştırılır:

| Aşama | Veri Seti | Görev Sayısı | Amaç (Dateleake Önleme) |
|---|---|---|---|
| **Aşama 1 · Dev / Tuning** | `TestGenEvalLite` | 16 | RL ödül fonksiyonu ve hiperparametre ayarı |
| **Aşama 2 · Ana Deney** | `TestGenEval` | 24 | Çekirdek Coverage, Mutasyon ve Süre ölçümü |
| **Aşama 3 · Bağımsız Dış Test** | `HumanEval` | 164 | Farklı görev kümesinde genellenebilirlik testi |
| **Aşama 3 · Bağımsız Dış Test** | `67_Python_Code_Small_DataSet` | 67 | İkinci bağımsız küme üzerinde doğrulama |

- **Otomatik Çakışma Denetimi (`BenchmarkDatasetRepository.check_data_leakage`):** Veri setleri arası kod/görev sızıntısı olmadığı doğrulanır ve sonuçlar **CSV / JSON** olarak indirilebilir.

---

## 🛠️ Teknoloji Yığını (Tech Stack)

| Katman | Teknolojiler |
|---|---|
| **Backend** | Python 3.12+, FastAPI, Uvicorn, Pydantic v2, NetworkX, Radon, `sys.settrace`, `ast` |
| **Frontend** | React 19, TypeScript, Vite 8, Tailwind CSS v4, `@xyflow/react`, `dagre`, `axios`, `html-to-image`, `lucide-react` |
| **Test & Kalite** | Pytest, `pytest-cov`, `unittest`, Selenium 4 (Headless Chrome), Vitest, `@testing-library/react`, `@vitest/coverage-v8`, Oxlint |
| **DevOps & CI** | GitHub Actions, SonarCloud, Docker, Docker Compose, Kubernetes |

---

## 🏗️ N-Katmanlı Mimari ve Proje Yapısı

```text
┌──────────────────────────────────────────────────────────────────────┐
│ 1. Sunum Katmanı (frontend/src/)                                     │
│    • React 19 + TypeScript + Soft Light / Soft Dark CSS Değişkenleri│
│    • @xyflow/react + Dagre CFG/AST Kanvası & Düğüm İnceleyici        │
│    • Story 2-6 Modalları (Metrics, Coverage, QualityTab, BatchTest)  │
└──────────────────────────────────┬───────────────────────────────────┘
                                   │ REST API (JSON / CSV)
┌──────────────────────────────────▼───────────────────────────────────┐
│ 2. Denetleyici Katmanı (backend/controllers/)                        │
│    • dataset_controller · graph_controller · metric_controller       │
│    • coverage_controller · quality_controller · batch_controller     │
└──────────────────────────────────┬───────────────────────────────────┘
                                   │
┌──────────────────────────────────▼───────────────────────────────────┐
│ 3. Servis Katmanı (backend/services/)                                │
│    • graph/{CFGGraphGenerator, ASTGraphGenerator, Factory, Builder}  │
│    • MetricService · CoverageService · RLAgent (Q-Learning)          │
│    • MutationService · TestQualityService · BatchTestService         │
└──────────────────────────────────┬───────────────────────────────────┘
                                   │
┌──────────────────────────────────▼───────────────────────────────────┐
│ 4. Veri Erişim Katmanı (backend/repositories/ & data/)               │
│    • HumanEvalRepository (Singleton, Thread-Safe)                    │
│    • BenchmarkDatasetRepository (4 JSONL Veri Seti, 271 Görev)       │
└──────────────────────────────────────────────────────────────────────┘
```

### Tasarım Kalıpları
1. **Singleton Pattern:** `HumanEvalRepository` ve `ConfigManager` uygulama genelinde tekil ve thread-safe erişim sağlar.
2. **Strategy Pattern:** `BaseGraphGenerator` soyutlaması altında `CFGGraphGenerator` ve `ASTGraphGenerator` stratejileri çalışır.
3. **Factory Pattern:** `GraphGeneratorFactory` gelen `cfg` / `ast` isteğine göre uygun stratejiyi üretir.
4. **Builder Pattern:** `CFGBuilder` temel blok, karar/döngü düğümü, kenar ve karmaşıklık hesaplarını adım adım inşa eder.

<details>
<summary>📂 Dizin Ağacı</summary>

```text
AutoTestRL-YazilimSinama/
├── backend/
│   ├── config.py
│   ├── main.py
│   ├── controllers/         # 6 FastAPI router controller
│   ├── models/              # Pydantic istek/yanıt şemaları
│   ├── repositories/        # HumanEval & 4 benchmark veri seti erişimi
│   └── services/            # CFG/AST, Radon/Halstead, RL Q-Learning, Mutation, Batch
├── frontend/
│   ├── src/
│   │   ├── components/      # Header, Sidebar, Canvas, CodePanel, Modals, Nodes, Edges
│   │   ├── services/        # api.ts, dagreLayout.ts, graphParser.ts
│   │   ├── utils/           # exportUtils.ts, pythonHighlight.tsx
│   │   └── App.tsx
│   ├── tests/               # 4 Vitest + RTL test paketi (26 test)
│   └── dist/                # Önceden derlenmiş üretim arayüzü
├── data/                    # humaneval, testgeneval, testgenevallite, 67_python_code_small (.jsonl)
├── tests/                   # Backend Pytest, unittest White-Box & Selenium E2E testleri (60 test)
├── docs/
│   ├── screenshots/         # Arayüz ekran görüntüleri (01..06.png)
│   └── WHITE_BOX_TEST_RAPORU.md
├── scripts/
│   └── quality_audit.py     # Yerel kalite ve kapsam raporu üreticisi
├── .github/workflows/
│   ├── main.yml             # SonarCloud (Backend XML + Frontend LCOV)
│   └── ci.yml               # Derleme, test ve GitHub Step Summary
├── Dockerfile
├── docker-compose.yml
├── k8s/deployment.yaml
├── requirements.txt
└── run.py / run.sh / run.bat
```

</details>

---

## 🔌 REST API Uç Noktaları

Sunucu çalışırken interaktif **Swagger UI** `http://localhost:8000/docs`, **ReDoc** ise `http://localhost:8000/redoc` adresindedir.

| Alan | Metot ve Yol | Açıklama |
|---|---|---|
| **Sistem & Kısayol** | `GET /api/health` | Sunucu sağlık kontrolü ve aktif özellik durumu |
| | `GET /api/tasks`, `GET /api/tasks/{task_id}` | Frontend için zenginleştirilmiş HumanEval görev listesi / detayı |
| | `POST /api/graph/analyze` | React Flow formatında CFG/AST düğüm ve kenar üretimi |
| **Veri Seti** | `GET /api/datasets/humaneval` | Sayfalama ve arama destekli HumanEval listesi |
| | `GET /api/datasets/humaneval/{task_id}` | Tekil HumanEval görevi |
| **Graf** | `POST /api/graph/generate` | Ham kaynak koddan CFG veya AST üretimi |
| | `GET /api/graph/humaneval/{task_id}` | HumanEval görevinin CFG veya AST grafı |
| **Metrikler** | `POST /api/metrics/analyze` | 19 Radon/Halstead metriği + Kiviyat + Blok Histogramı |
| | `GET /api/metrics/humaneval/{task_id}` | HumanEval görevi için kod metrikleri |
| | `GET /api/metrics/dataset/summary` | Tüm HumanEval veri seti özet metrikleri |
| **RL Coverage** | `POST /api/coverage/analyze` | Story 3-4 (+5): Tabular Q-Learning RL Cover Rate & Test Sayısı analizi |
| | `POST /api/coverage/humaneval/{task_id}` | Seçili HumanEval görevi için RL Cover Rate analizi |
| **Mutasyon & Kalite** | `POST /api/quality/analyze` | Story-5: Mutation Score, Execution Time ve Compilation Rate |
| | `POST /api/quality/humaneval/{task_id}` | Seçili HumanEval görevi için kalite metrikleri |
| **Toplu Test** | `GET /api/batch/datasets` | 4 benchmark veri seti ve Dateleake önleme durumu |
| | `GET /api/batch/datasets/{dataset_id}/tasks` | İlgili veri setindeki görev özetleri |
| | `POST /api/batch/run` | 4 veri seti üzerinde toplu deney yürütme |
| | `POST /api/batch/export/csv` | Toplu test raporunu UTF-8 CSV olarak indirme |

---

## 🚀 Kurulum ve Çalıştırma

### 1. Hızlı Başlatma (Önerilen)
Önceden derlenmiş arayüz (`frontend/dist`) repoda mevcuttur; yalnızca Python 3.10+ gereklidir.

- **Linux / macOS:**
  ```bash
  ./run.sh
  # veya
  python3 run.py
  ```
- **Windows:**
  `run.bat` dosyasına çift tıklayın veya:
  ```bat
  python run.py
  ```

Betik otomatik olarak sanal ortamı (`venv`), bağımlılıkları ve FastAPI sunucusunu (`http://localhost:8000`) hazırlayıp tarayıcınızı açar.

### 2. Geliştirici Modu (Backend + Frontend Ayrı)
```bash
# Backend
./venv/bin/python -m uvicorn backend.main:app --reload --port 8000

# Frontend (ayrı terminalde)
cd frontend
npm install
npm run dev
```

Üretim paketi derlemek için:
```bash
cd frontend && npm run build
```

### 3. Docker & Kubernetes
```bash
# Docker Compose ile başlatma
docker compose up --build

# Kubernetes kümesine dağıtma
kubectl apply -f k8s/deployment.yaml
```
`livenessProbe` ve `readinessProbe` kontrolleri `/api/health` uç noktasına bağlıdır.

---

## 🧪 Testler, White-Box, Selenium E2E ve Kod Kapsamı

Projede toplam **86 otomatik test** yer almaktadır:

### Backend Testleri (60 Test — %95 Kapsam)
- **`tests/test_whitebox.py` (`12/12` — `WB-01` … `WB-12`):** `unittest.TestCase` ile **HTTP katmanı tamamen atlanarak** 6 controller (`dataset`, `graph`, `metric`, `coverage`, `quality`, `batch`) doğrudan çağrılır; iş mantığı ve `HTTPException` hata yolları doğrulanır.
- **`tests/test_selenium_ui.py` (`4/4` — `UI-01` … `UI-04`):** Canlı Uvicorn + headless Google Chrome üzerinde 4 E2E senaryosu (ana sayfa & API bağlantısı, özel kod/şablonla graf üretimi, koyu tema & metrikler modalı, RL Coverage & canlı Cover Rate akışı). Chrome/Selenium yoksa testler güvenli biçimde `skipped` olur.
- **Modül & Story Testleri:** `test_api.py`, `test_dataset.py`, `test_graph.py`, `test_metrics.py`, `test_coverage_rl.py`, `test_story5_quality.py`, `test_story6_batch.py`, `test_backend_coverage_boost.py`.

```bash
# Tüm backend testleri ve kapsam raporu (60 test, %95 kapsam)
./venv/bin/python -m pytest --cov=backend --cov-report=term tests/ -v

# Yalnızca White-Box testleri (xUnit/unittest tarzı ve pytest)
./venv/bin/python -m unittest tests.test_whitebox -v
./venv/bin/python -m pytest tests/test_whitebox.py -v

# Yalnızca Selenium E2E arayüz testleri
./venv/bin/python -m pytest tests/test_selenium_ui.py -v
```

### Frontend Testleri (26 Test — %94.53 Satır Kapsamı)
`tests/layoutAndPanels.test.tsx`, `tests/modals.test.tsx`, `tests/nodesAndCanvas.test.tsx`, `tests/services.test.ts` dosyaları Vitest + React Testing Library + `@vitest/coverage-v8` ile çalışır:

```bash
cd frontend
npm run test:coverage   # 4 test dosyası, 26 test, %94.53 Lines kapsamı + lcov.info
npm run lint            # oxlint src (0 hata, 0 uyarı)
```

Ayrıntılı White-Box ve Selenium test matrisi: [`docs/WHITE_BOX_TEST_RAPORU.md`](docs/WHITE_BOX_TEST_RAPORU.md)

---

## 🛡️ CI/CD, SonarCloud ve Yerel Kalite Denetimi

- **SonarCloud Hattı (`.github/workflows/main.yml`):** Backend için `coverage.xml`, frontend için `frontend/coverage/lcov.info` üretip SonarCloud analizine gönderir (**Overall Coverage %90.5+**, **Security A**, **Reliability A**, **Maintainability A**, **0 açık sorun**).
- **CI Kalite Hattı (`.github/workflows/ci.yml`):** Frontend derlemesi, backend test kapsamı ve Step Summary kalite karnesini üretir.
- **Yerel Denetim CLI:**
  ```bash
  ./venv/bin/python scripts/quality_audit.py
  ```
  Tarayıcıda açılabilen görsel kalite raporunu `reports/quality_audit_report.html` dosyasına yazar.
