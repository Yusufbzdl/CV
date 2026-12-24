<div align="center">

# 🧭 KariyerRadar — Çok Kaynaklı İş İlanı, Haber NLP ve Akıllı CV Eşleştirme Platformu

**Farklı kaynaklardaki iş ilanlarını ve sektörel haberleri toplayan, PDF/DOCX özgeçmişleri analiz ederek aday-ilan uyumluluğunu puanlayan modüler FastAPI (Python) & Next.js kariyer platformu.**

![Python](https://img.shields.io/badge/Python-FastAPI-3776AB?style=flat-square&logo=python&logoColor=white)
![Next.js](https://img.shields.io/badge/Next.js-15-000000?style=flat-square&logo=nextdotjs&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-5-3178C6?style=flat-square&logo=typescript&logoColor=white)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-16-4169E1?style=flat-square&logo=postgresql&logoColor=white)
![Docker](https://img.shields.io/badge/Docker-Compose-2496ED?style=flat-square&logo=docker&logoColor=white)

</div>

---

## ✨ Öne Çıkan Özellikler

- **📄 Otomatik CV Ayrıştırma & Eşleştirme:** `pypdf` ve `python-docx` ile özgeçmiş metinlerini işleyerek yetkinlik çıkarımı ve iş ilanlarıyla uyumluluk skorlaması.
- **📰 Sektörel Haber & İlan Tarama:** `feedparser` ve `BeautifulSoup4` ile çoklu RSS/web kaynaklarından güncel istihdam haberleri ve ilan toplama.
- **⏰ Zamanlanmış Akıllı Uyarılar:** `APScheduler` arka plan görevleriyle adayın kriterlerine uygun yeni ilan ve şirket haberlerini bildirme.
- **👥 Çift Rol Desteği (Aday & İşveren):** İlan yayınlama, başvuru takibi, aday havuzu filtreleme ve kişisel kariyer radarı ekranları.

---

## 🗂️ Mimari ve Dizin Yapısı

- `backend/` — **Python**, **FastAPI**, **SQLAlchemy**, **Pydantic**, **APScheduler**, **Pytest**
- `frontend/` — **Next.js 15 (App Router)**, **TypeScript**, **Tailwind CSS**
- `docker-compose.yml` — **PostgreSQL 16** veritabanı servisi *(yerel geliştirmede sıfır kurulum için otomatik SQLite desteği)*

---

## 🚀 Kurulum ve Çalıştırma

### 1. Backend (FastAPI)
```bash
cd backend
python -m venv .venv
# Windows: .venv\Scripts\activate | Linux/macOS: source .venv/bin/activate
pip install -r requirements.txt
uvicorn app.main:app --reload --port 8000
```
API Dokümantasyonu (Swagger UI): `http://localhost:8000/docs`

### 2. Frontend (Next.js)
```bash
cd frontend
npm install
npm run dev
```
Web Arayüzü: `http://localhost:3000`

### 3. Otomatik Testler
```bash
cd backend
pytest -v
```
