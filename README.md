# AutoTest-RL: Otomatik TestCase ve Kod Graf Analizörü

> **Ders:** Yazılım Sınama  
> **Proje:** Reinforcement Learning ile Otomatik TestCase Hazırlama  
> **Tamamlanan Aşamalar:**  
> - ✅ **User Story-1:** HumanEval Graph (CFG & AST) Görselleştirme Altyapısı (10 Puan)  
> - ✅ **User Story-2:** Radon & Halstead ile 16+ Kod Metriği, Kiviyat Diyagramı ve Blok Histogramı (10 Puan)  
> - ✅ **User Story-3:** Tabular Q-Learning RL Ajanı ile Cover Rate Hesabı — LLM Kullanmadan (10 Puan)  
> - ✅ **User Story-4:** Cover Rate, Test Sayısı, Emma/ReSharper Kapsama Tablosu ve RL Q-Tablo Gösterimi (10 Puan)  
> - ✅ **Yazılım Kalite & Mimari:** N-Katmanlı Mimari, Singleton/Strategy/Factory/Builder Kalıpları, 51 Otomatik Test (White-Box + Selenium UI)

---

## 📌 Proje Genel Bakışı

Bu proje, Python kaynak kodlarını analiz ederek **Kontrol Akış Grafı (Control Flow Graph - CFG)** ve **Soyut Sözdizim Ağacı (Abstract Syntax Tree - AST)** modellerini çıkaran, döngüsel karmaşıklık ($V(G) = E - N + 2P$) ve en az 10 farklı yazılım metriğini (Radon, Halstead) hesaplayan ve **OpenAI HumanEval (164 problem)** veri setini interaktif bir web arayüzünde görselleştiren modern bir yazılım sınama platformudur.

---

## 🎯 Tamamlanan Kullanıcı Hikayeleri

### User Story-1: HumanEval Kod Çizge Görselleştirmesi (10 Puan)
- **HumanEval Entegrasyonu:** 164 problemin tümü (fonksiyon imzası, prompt/docstring, referans çözüm, test kodları) listelenebilir, filtrelenebilir ve aranabilir.
- **İki Farklı Graf Modu:**
  1. **Control Flow Graph (CFG):** Fonksiyonun temel blokları (Basic Blocks), karar düğümleri (`If`), döngü düğümleri (`For`, `While`), `True` / `False` dal etiketleri, döngü geri dönüşleri (loop-back) ve çıkış düğümleri.
  2. **Abstract Syntax Tree (AST):** Python AST hiyerarşik sözdizimi ağacı.
- **İnteraktif Arayüz (@xyflow/react):**
  - Düğümleri sürükleme, yakınlaştırma/uzaklaştırma (zoom/pan), mini-harita (minimap), otomatik hiyerarşik yerleşim (Dagre).
  - Yukarıdan Aşağıya (`TB`) veya Soldan Sağa (`LR`) yerleşim yönü seçimi.
  - Tıklanan düğümün kaynak kod satırlarını ve kod bloğunu vurgulayan Düğüm İnceleyici paneli.
  - Grafı **JSON, SVG veya PNG** olarak dışa aktarabilme.
- **Özel Kod Alanı (Custom Code Editor):** HumanEval dışındaki herhangi bir Python kodunu yapıştırıp anında grafını ve metriklerini çıkarabilme özelliği.

### User Story-2: Koddan En Az 10 Metrik Üretimi (10 Puan)
Notlandırma belgesindeki *"Koddan en az 10 adet metrik (ölçüt) üretimi. Hazır kütüphane bu iş için kullanılabilir Örnek radon"* maddesine uygun olarak **16 farklı yazılım metriği** üretilmektedir:
1. **LOC (Lines of Code):** Toplam fiziksel kod satırı sayısı.
2. **SLOC (Source LOC):** Boşluk ve yorumlar hariç kaynak kod satırları.
3. **LLOC (Logical LOC):** Yürütülebilir mantıksal ifade sayısı.
4. **Comments (Yorum Satırları):** Belgelendirme ve açıklama satırları.
5. **Comment Ratio (%):** Yorum satırı oranı ($Comments / (SLOC + Comments)$).
6. **Cyclomatic Complexity $V(G)$:** Radon McCabe döngüsel karmaşıklığı.
7. **Cyclomatic Complexity Rank:** A'dan F'ye harf notu.
8. **CFG Cyclomatic Complexity:** Graf tabanlı $E - N + 2P$ karmaşıklığı.
9. **Decision Points Count:** `If`, `Elif` ve koşullu dallanma adedi.
10. **Loop Count:** `For` ve `While` döngü blokları sayısı.
11. **Maintainability Index (MI):** Bakım Yapılabilirlik İndeksi (0 - 100).
12. **Maintainability Rank:** A, B veya C bakım derecesi.
13. **Halstead Program Vocabulary ($\eta = \eta_1 + \eta_2$):** Tekil operatör ve operandların toplamı.
14. **Halstead Program Length ($N = N_1 + N_2$):** Toplam operatör ve operand adedi.
15. **Halstead Volume ($V = N \log_2 \eta$):** Program bilgi hacmi (bit).
16. **Halstead Difficulty ($D = \frac{\eta_1}{2} \cdot \frac{N_2}{\eta_2}$):** Algoritmik zorluk derecesi.
17. **Halstead Effort ($E = D \cdot V$):** Zihinsel çaba katsayısı.
18. **Halstead Time to Program ($T = E / 18$):** Tahmini geliştirme süresi (saniye).
19. **Halstead Delivered Bugs ($B = V / 3000$):** Kod tabanındaki tahmini hata adedi.

#### 📊 Source Monitor & SonarQube Kriterleri (Kiviyat & Blok Histogram)
Notlandırma belgesindeki kalite kriterlerini karşılamak amacıyla:
- **Kiviyat (Radar) Grafiği:** Bakım İndeksi, Basitlik, Yorum Yoğunluğu, Anlaşılabilirlik ve Kontrol Akışı Dengesi olmak üzere 5 eksende görselleştirilir.
- **Blok Histogramı:** Fonksiyon bloklarının karmaşıklık derecelerine (A: 1-5, B: 6-10, C: 11-20, D: 21-30, E: 31-40, F: 41+) göre dağılım çubuğu.
- **Metrik Karnesi İndirme:** Tüm metrikler tek tıkla JSON formatında indirilebilir.

---

## 🏗️ N-Katmanlı Mimari (N-Tier Architecture)

```
┌─────────────────────────────────────────────────────────────┐
│ 1. Sunum Katmanı (Presentation Layer)                       │
│    • Modern Web Dashboard (React 19 + TypeScript + Tailwind)│
│    • İnteraktif Çizge Motoru (@xyflow/react / Dagre)        │
│    • Story-2 Metrik Modalı (16+ Metrik, Kiviyat, Histogram) │
└──────────────────────────────┬──────────────────────────────┘
                               │ REST API (JSON)
┌──────────────────────────────▼──────────────────────────────┐
│ 2. API / Denetleyici Katmanı (Controller Layer)             │
│    • FastAPI REST API Uç Noktaları                          │
│    • /api/datasets/humaneval, /api/graph/generate           │
│    • /api/metrics/analyze, /api/metrics/dataset/summary     │
└──────────────────────────────┬──────────────────────────────┘
                               │
┌──────────────────────────────▼──────────────────────────────┐
│ 3. İş Mantığı / Servis Katmanı (Service Layer)              │
│    • CFGGraphGenerator & ASTGraphGenerator                 │
│    • MetricService (Radon, Halstead, Kiviyat & Histogram)   │
│    • DatasetService (Görev yönetimi ve tam kod üretimi)     │
└──────────────────────────────┬──────────────────────────────┘
                               │
┌──────────────────────────────▼──────────────────────────────┐
│ 4. Veri Erişim Katmanı (Repository Layer)                   │
│    • HumanEvalRepository (Singleton, Thread-Safe JSONL)     │
│    • data/humaneval.jsonl (164 problem)                     │
└─────────────────────────────────────────────────────────────┘
```

---

## 🧩 Kullanılan Tasarım Kalıpları (Design Patterns)

1. **Singleton Pattern:**
   - `HumanEvalRepository`: 164 HumanEval görevini belleğe bir kez yükler ve thread-safe çift kilit mekanizmasıyla yönetir.
   - `AppConfig / ConfigManager`: Uygulama genelinde merkezi konfigürasyon sağlar.
2. **Strategy Pattern:**
   - `BaseGraphGenerator`: Graf üretim algoritması arayüzü.
   - `CFGGraphGenerator` ve `ASTGraphGenerator`: Somut graf üretim stratejileri.
3. **Factory Pattern:**
   - `GraphGeneratorFactory`: İstenen graf türüne (`cfg` veya `ast`) göre doğru üretici stratejisini dinamik olarak oluşturur.
4. **Builder Pattern:**
   - `CFGBuilder`: Düğümleri, temel blokları, kenarları ve döngüsel karmaşıklığı adım adım inşa eder.

---

## 🚀 Kurulum ve Çalıştırma

**Gereksinim:** Python 3.10+ (önceden derlenmiş arayüz repoda yer aldığı için Node.js kurulumu gerekmez).

- **Windows:** `run.bat` dosyasına çift tıklayın veya terminalde aşağıdaki komutu çalıştırın:
  ```bat
  python run.py
  ```
- **macOS / Linux:**
  ```bash
  ./run.sh
  ```
  veya
  ```bash
  python3 run.py
  ```

Bu betik otomatik olarak:
1. Python sanal ortamını (`venv`) ve bağımlılıkları kontrol eder,
2. Derlenmiş frontend'i hazır eder,
3. FastAPI sunucusunu ayağa kaldırır (`http://localhost:8000`),
4. Varsayılan tarayıcınızı otomatik olarak açar.

API Dokümantasyonuna (Swagger UI) `http://localhost:8000/docs` adresinden erişebilirsiniz.

---

## 🧪 Birim Testler & Kod Kapsamı (White-Box Testing)

Notlandırma kriterlerinde yer alan White-Box test gereksinimine uygun olarak kapsamlı bir birim test paketi hazırlanmıştır:

```bash
./venv/bin/python -m pytest --cov=backend tests/ -v
```

Toplam **51 adet birim, entegrasyon ve UI testi** (%100 Başarı, **%86 Kod Kapsamı**):
- `test_whitebox.py`: **xUnit/NUnit/JUnit muadili `unittest` sınıfları** ile 10 adet saf white-box testi. Belgedeki `HomeController.Register` örneğinde olduğu gibi denetleyiciler ve servisler **HTTP katmanı atlanarak doğrudan** çağrılır (WB-01 … WB-10).
- `test_selenium_ui.py`: Gerçek Chrome üzerinde **3 adet Selenium uçtan uca testi** (ana sayfa + backend bağlantısı, hazır şablonla graf üretimi, koyu tema + metrikler penceresi). Selenium/Chrome yoksa testler otomatik `skipped` olur.
- `test_api.py`: Tüm FastAPI uç noktaları (Health, Dataset, Graph, Metrics).
- `test_dataset.py`: Singleton repository, görev arama ve sayfalama.
- `test_graph.py`: Factory, Strategy, CFG koşul dallanmaları (`True`/`False`), döngüler ve AST doğruluk testleri.
- `test_metrics.py`: En az 10 metrik üretimi doğrulaması, Radon satır metrikleri, karmaşıklık, Halstead formülleri, Kiviyat ve Blok Histogram testleri.
- `test_coverage_rl.py`, `test_story5_quality.py`, `test_story6_batch.py`: Story-3 – Story-6 RL, mutasyon ve toplu test senaryoları.

White-Box test paketi tek başına şu komutlarla da çalıştırılabilir:

```bash
./venv/bin/python -m pytest tests/test_whitebox.py -v      # 10 test
./venv/bin/python -m unittest tests.test_whitebox -v       # xUnit tarzı
./venv/bin/python -m pytest tests/test_selenium_ui.py -v   # 3 Selenium testi
```

Ayrıntılı test case tablosu ve sonuç raporu: [`docs/WHITE_BOX_TEST_RAPORU.md`](docs/WHITE_BOX_TEST_RAPORU.md)

---

## 🛡️ Otomasyonlar, CI/CD ve Kalite Denetimi (SonarQube & Kubernetes)

### 1. Otomatik Test Skoru ve Kalite Denetimi CLI
Hocaya veya jüriye tek komutla SonarQube & Source Monitor kalite skorunu göstermek için:

```bash
./scripts/quality_audit.py
```
Bu betik:
- Testleri ve test kapsamını (%85.6) ölçer,
- Radon CC ve MI değerlerini çıkarır,
- SonarQube kalite skorunu hesaplar (**81.8 / 100 - Grade B**),
- Tarayıcıda açılmaya hazır görsel **`reports/quality_audit_report.html`** paneli üretir.

### 2. GitHub Actions CI/CD Pipeline
- `.github/workflows/ci.yml`: GitHub'a her push ve PR yapıldığında testleri otomatik çalıştırır, frontend'i derler, coverage raporunu çıkarır ve GitHub Step Summary alanına kalite tablosunu basar.

### 3. Docker & Kubernetes (Containerization)
Projeyi konteyner ortamında çalıştırmak için:

```bash
# Docker Compose ile başlatma
docker compose up --build

# Kubernetes kümesine dağıtma
kubectl apply -f k8s/deployment.yaml
```
Liveness ve readiness probları `/api/health` uç noktasına bağlıdır.

---

## 📈 Gelecek Aşamalar (Story 3 - 6 Entegrasyonu)

- **Story-3 & 4 (RL ile Test Case & Coverage):** CFG grafımız, RL ajanı için durum (state) ve ödül (reward) hesaplama matrisine doğrudan bağlanacaktır.
- **Story-5 (Mutasyon & Süre):** Test çalıştırma ve mutasyon motoru servise eklenecek.
- **Story-6 (Toplu Test Modülü):** Repository katmanı `67_Python_Code_Small` ve `TestGenEval` gibi veri setlerini de destekleyecek şekilde genişleyecek.
