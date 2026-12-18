# Çok Kaynaklı İş İlanı ve Haber Tabanlı Kariyer Platformu

Ürün ve Sistem Tasarım Dokümanı doğrultusunda **Faz 1, Faz 2 ve Faz 3** özelliklerinin tamamını içeren modüler web platformu.

## Mimari ve Dizin Yapısı
- `backend/`: Python **FastAPI**, **SQLAlchemy**, **Pydantic**, **pypdf / python-docx** (CV analizi), **feedparser / BeautifulSoup4** (RSS ve haber toplama), **APScheduler** (arka plan uyarı kontrolü).
- `frontend/`: **Next.js 15 (App Router)**, **TypeScript**, **Tailwind CSS**.
- `docker-compose.yml`: İsteğe bağlı **PostgreSQL 16** veritabanı servisi (varsayılan olarak yerel geliştirmede sıfır kurulum için SQLite kullanır).

## Kurulum ve Çalıştırma

### 1. Arka Yüz (FastAPI)
```powershell
cd c:\CV\backend
.\.venv\Scripts\uvicorn.exe app.main:app --reload --port 8000
```
API Dokümantasyonu: `http://localhost:8000/docs`

### 2. Ön Yüz (Next.js)
```powershell
cd c:\CV\frontend
npm.cmd run dev
```
Web Arayüzü: `http://localhost:3000`

### 3. Demo Hesapları (İlk açılışta otomatik yüklenir)
- **Aday:** `aday@kariyer.com` / `Sifre123!`
- **İşveren:** `isveren@teknopark.com` / `Sifre123!`

### 4. Testleri Çalıştırma
```powershell
cd c:\CV\backend
.\.venv\Scripts\python.exe -m pytest -v
```
