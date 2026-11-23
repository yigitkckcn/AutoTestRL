# AutoTest-RL: Otomatik TestCase ve Kod Graf Analizörü

> **Ders:** Yazılım Sınama  
> **Proje:** Reinforcement Learning ile Otomatik TestCase Hazırlama  
> **Tamamlanan Aşama:** User Story-1 (HumanEval Graph Görselleştirme Altyapısı)

---

## 📌 Proje Genel Bakışı

Bu proje, Python kaynak kodlarını analiz ederek **Kontrol Akış Grafı (Control Flow Graph - CFG)** ve **Soyut Sözdizim Ağacı (Abstract Syntax Tree - AST)** modellerini çıkaran, döngüsel karmaşıklık ($V(G) = E - N + 2P$) ve en az 10 farklı yazılım metriğini (Radon, Halstead) hesaplayan ve **OpenAI HumanEval (164 problem)** veri setini interaktif bir web arayüzünde görselleştiren modern bir yazılım sınama platformudur.

---

## 🎯 User Story-1 Kapsamı

> **User Story-1:** *HumanEval veri setinden alınan bir kodun program içerisinde Graph olarak gösterimi. Hazır kütüphane kullanılabilir.*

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

---

## 🏗️ N-Katmanlı Mimari (N-Tier Architecture)

Notlandırma belgesinde belirtilen **N-Katmanlı Mimari** ve **Tasarım Kalıpları** ilkelerine tam uyumlu olarak geliştirilmiştir:

```
┌─────────────────────────────────────────────────────────────┐
│ 1. Sunum Katmanı (Presentation Layer)                       │
│    • Modern Web Dashboard (React + TypeScript + Tailwind)   │
│    • İnteraktif Çizge Motoru (@xyflow/react / Dagre)        │
│    • Düğüm İnceleyici ve Kod Görüntüleme Paneli             │
└──────────────────────────────┬──────────────────────────────┘
                               │ REST API (JSON)
┌──────────────────────────────▼──────────────────────────────┐
│ 2. API / Denetleyici Katmanı (Controller Layer)             │
│    • FastAPI REST API Uç Noktaları                          │
│    • /api/datasets/humaneval, /api/graph/generate, /metrics │
└──────────────────────────────┬──────────────────────────────┘
                               │
┌──────────────────────────────▼──────────────────────────────┐
│ 3. İş Mantığı / Servis Katmanı (Service Layer)              │
│    • CFGGraphGenerator & ASTGraphGenerator                 │
│    • DatasetService (Görev yönetimi ve biçimlendirme)       │
│    • MetricService (Radon & Halstead analizi)               │
└──────────────────────────────┬──────────────────────────────┘
                               │
┌──────────────────────────────▼──────────────────────────────┐
│ 4. Veri Erişim Katmanı (Repository Layer)                   │
│    • HumanEvalRepository (JSONL veri seti yöneticisi)       │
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

Projeyi tek bir komutla başlatabilirsiniz:

```bash
python3 run.py
```
veya
```bash
./run.sh
```

Bu betik otomatik olarak:
1. Python sanal ortamını (`venv`) ve bağımlılıkları kontrol eder,
2. Derlenmiş frontend'i hazır eder,
3. FastAPI sunucusunu ayağa kaldırır (`http://localhost:8000`),
4. Varsayılan tarayıcınızı otomatik olarak açar.

API Dokümantasyonuna (Swagger UI) `http://localhost:8000/docs` adresinden erişebilirsiniz.

---

## 🧪 Birim Testler (White-Box Testing)

Notlandırma kriterlerinde yer alan White-Box test gereksinimine uygun olarak kapsamlı bir birim test paketi hazırlanmıştır:

```bash
./venv/bin/python -m pytest tests/ -v
```

Test Kapsamı:
- `test_api.py`: Tüm FastAPI uç noktaları (Health, Dataset, Graph, Metrics).
- `test_dataset.py`: Singleton repository, görev arama ve sayfalama.
- `test_graph.py`: Factory, Strategy, CFG koşullu dallanma, döngü geri dönüşleri, AST sözdizim ağacı.
- `test_metrics.py`: Radon satır metrikleri, döngüsel karmaşıklık ve Halstead metrikleri.

---

## 📈 Gelecek Aşamalar (Story 2 - 6 Entegrasyonu)

- **Story-2 (10 Metrik):** Radon & Halstead metrik motoru (`MetricService`) hazırlandı.
- **Story-3 & 4 (RL ile Test Case & Coverage):** CFG grafımız, RL ajanı için durum (state) ve ödül (reward) hesaplama matrisine doğrudan bağlanacaktır.
- **Story-5 & 6 (Mutasyon ve Toplu Test):** Modüler repository katmanı diğer veri setlerini (`TestGenEval`, `67_Python_Code_Small`) kolayca ekleyecek şekilde genişletilebilir.
