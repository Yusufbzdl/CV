import io
from pathlib import Path
from docx import Document
from fastapi.testclient import TestClient
import pytest
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker

from app.config import get_settings
from app.database import Base, get_db
from app.main import app


@pytest.fixture()
def client(tmp_path: Path):
    db_file = tmp_path / "test_kariyer.db"
    engine = create_engine(f"sqlite:///{db_file}", connect_args={"check_same_thread": False}, future=True)
    TestingSessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine, future=True)
    Base.metadata.create_all(bind=engine)

    settings = get_settings()
    settings.upload_dir = str(tmp_path / "uploads")
    settings.scheduler_enabled = False

    def override_get_db():
        db = TestingSessionLocal()
        try:
            yield db
        finally:
            db.close()

    app.dependency_overrides[get_db] = override_get_db
    with TestClient(app) as test_client:
        yield test_client
    app.dependency_overrides.clear()


def test_faz1_auth_employer_job_and_application_flow(client: TestClient):
    # Register employer
    emp_res = client.post(
        "/api/auth/register",
        json={
            "ad_soyad": "Mehmet Kaya",
            "eposta": "ik@kayasoft.com",
            "sifre": "Test1234!",
            "rol": "isveren",
            "sirket_adi": "KayaSoft A.Ş.",
        },
    )
    assert emp_res.status_code == 201
    emp_token = emp_res.json()["access_token"]
    emp_headers = {"Authorization": f"Bearer {emp_token}"}

    # Employer creates a verified job
    job_res = client.post(
        "/api/employer/jobs",
        headers=emp_headers,
        json={
            "baslik": "Backend Python Geliştirici",
            "sehir": "İstanbul",
            "ilce": "Kadıköy",
            "calisma_modeli": "hibrit",
            "sektor": "Yazılım",
            "departman": "Mühendislik",
            "deneyim_yili": 2,
            "aciklama": "FastAPI ve PostgreSQL ile ölçeklenebilir servisler geliştirme.",
            "gerekli_beceriler": ["python", "fastapi", "postgresql", "docker"],
            "maas_araligi": "70.000 - 95.000 TL",
        },
    )
    assert job_res.status_code == 201
    job_data = job_res.json()
    assert job_data["dogrulanmis_ilan"] is True
    assert job_data["kaynak_tipi"] == "isveren"
    job_id = job_data["id"]

    # Search with filters
    search_res = client.get("/api/jobs?sehir=İstanbul&calisma_modeli=hibrit&kaynak_tipi=isveren")
    assert search_res.status_code == 200
    assert search_res.json()["total"] == 1

    # Register candidate
    cand_res = client.post(
        "/api/auth/register",
        json={
            "ad_soyad": "Zeynep Ak",
            "eposta": "zeynep@aday.com",
            "sifre": "Test1234!",
            "rol": "aday",
        },
    )
    assert cand_res.status_code == 201
    cand_token = cand_res.json()["access_token"]
    cand_headers = {"Authorization": f"Bearer {cand_token}"}

    # Candidate applies
    apply_res = client.post(
        f"/api/jobs/{job_id}/apply",
        headers=cand_headers,
        json={"notlar": "Python ve FastAPI deneyimim var."},
    )
    assert apply_res.status_code == 201
    app_id = apply_res.json()["id"]
    assert apply_res.json()["durum"] == "Inceleniyor"

    # Employer views and updates status
    apps_list = client.get(f"/api/employer/jobs/{job_id}/applications", headers=emp_headers)
    assert apps_list.status_code == 200
    assert len(apps_list.json()) == 1

    status_res = client.patch(
        f"/api/employer/applications/{app_id}/status",
        headers=emp_headers,
        json={"durum": "Mulakat"},
    )
    assert status_res.status_code == 200
    assert status_res.json()["durum"] == "Mulakat"


def test_faz2_news_nlp_extraction_and_deduplication(client: TestClient):
    # Relevant employment news
    res1 = client.post(
        "/api/ingestion/news",
        json={
            "haber_kaynagi": "Sanayi Gazetesi",
            "haber_basligi": "Bursa'da Yeni Fabrika Yatırımı: 120 Personel Alımı",
            "haber_metni": (
                "Anadolu Makine Sanayi A.Ş., Bursa Nilüfer tesisinde 120 personel alımı yapacağını açıkladı. "
                "Makine mühendisi ve üretim operatörü pozisyonları için lisans mezunu adaylar aranıyor."
            ),
            "haber_url": "https://sanayigazetesi.example.com/bursa-120-personel",
        },
    )
    assert res1.status_code == 200
    assert res1.json()["status"] == "created_job"
    job_id = res1.json()["job_id"]

    # Duplicate report of same hiring from another news site -> should merge source
    res2 = client.post(
        "/api/ingestion/news",
        json={
            "haber_kaynagi": "Bölge Haber",
            "haber_basligi": "Bursa'da Yeni Fabrika Yatırımı: 120 Personel Alımı",
            "haber_metni": (
                "Anadolu Makine Sanayi A.Ş., Bursa Nilüfer tesisinde 120 personel alımı yapacağını açıkladı. "
                "Makine mühendisi ve üretim operatörü pozisyonları için lisans mezunu adaylar aranıyor."
            ),
            "haber_url": "https://bolgehaber.example.com/bursa-fabrika-alimi",
        },
    )
    assert res2.status_code == 200
    assert res2.json()["status"] == "merged_duplicate"
    assert res2.json()["job_id"] == job_id

    # Verify merged ek_kaynaklar and haber_etiketleri
    detail = client.get(f"/api/jobs/{job_id}").json()
    assert detail["kaynak_tipi"] == "haber"
    assert detail["haber_etiketleri"]["etiket"] == "Haber Kaynaklı Fırsat"
    assert detail["haber_etiketleri"]["alim_sayisi"] == 120
    assert len(detail["ek_kaynaklar"]) == 1

    # Irrelevant news
    res3 = client.post(
        "/api/ingestion/news",
        json={
            "haber_kaynagi": "Spor Bülteni",
            "haber_basligi": "Hafta Sonu Maç Sonuçları Açıklandı",
            "haber_metni": "Süper Lig'de haftanın maçları tamamlandı ve puan durumu güncellendi.",
            "haber_url": "https://sporbulteni.example.com/mac-sonuclari",
        },
    )
    assert res3.status_code == 200
    assert res3.json()["status"] == "irrelevant"


def test_faz3_cv_upload_matching_and_smart_alerts(client: TestClient):
    # Register employer & post two contrasting jobs
    emp = client.post(
        "/api/auth/register",
        json={
            "ad_soyad": "Selin Yılmaz",
            "eposta": "hr@tech.com",
            "sifre": "Test1234!",
            "rol": "isveren",
            "sirket_adi": "TechCorp",
        },
    ).json()
    emp_headers = {"Authorization": f"Bearer {emp['access_token']}"}

    client.post(
        "/api/employer/jobs",
        headers=emp_headers,
        json={
            "baslik": "Muhasebe Uzmanı",
            "sehir": "Ankara",
            "calisma_modeli": "ofis",
            "deneyim_yili": 5,
            "aciklama": "Genel muhasebe, vergi beyannameleri ve SAP finans süreçleri.",
            "gerekli_beceriler": ["muhasebe", "finans", "sap", "excel"],
        },
    )
    client.post(
        "/api/employer/jobs",
        headers=emp_headers,
        json={
            "baslik": "Python & React Full Stack Geliştirici",
            "sehir": "İstanbul",
            "calisma_modeli": "uzaktan",
            "deneyim_yili": 3,
            "aciklama": "Python, FastAPI, React, TypeScript ve PostgreSQL ile web uygulamaları geliştirme.",
            "gerekli_beceriler": ["python", "fastapi", "react", "typescript", "postgresql"],
        },
    )

    # Register candidate
    cand = client.post(
        "/api/auth/register",
        json={
            "ad_soyad": "Can Öztürk",
            "eposta": "can@dev.com",
            "sifre": "Test1234!",
            "rol": "aday",
        },
    ).json()
    cand_headers = {"Authorization": f"Bearer {cand['access_token']}"}

    # Create in-memory DOCX CV
    doc = Document()
    doc.add_paragraph("Can Öztürk - Software Developer")
    doc.add_paragraph("4 yıl deneyim. Lisans mezunu. İngilizce biliyorum.")
    doc.add_paragraph("Beceriler: Python, FastAPI, React, TypeScript, PostgreSQL, Docker, Git")
    buf = io.BytesIO()
    doc.save(buf)
    buf.seek(0)

    upload_res = client.post(
        "/api/resumes/upload",
        headers=cand_headers,
        files={"file": ("can_cv.docx", buf.getvalue(), "application/vnd.openxmlformats-officedocument.wordprocessingml.document")},
    )
    assert upload_res.status_code == 201
    cv_data = upload_res.json()
    assert "python" in cv_data["cikarilan_beceriler"]
    assert "react" in cv_data["cikarilan_beceriler"]
    assert "İngilizce" in cv_data["yabanci_diller"]
    assert cv_data["deneyim_yili"] == 4.0

    # Search jobs sorted by CV match
    matched = client.get("/api/jobs?use_cv=true", headers=cand_headers).json()
    assert matched["total"] == 2
    assert matched["items"][0]["baslik"] == "Python & React Full Stack Geliştirici"
    assert matched["items"][0]["uyum_skoru"] > matched["items"][1]["uyum_skoru"]

    # Create smart alert and run check
    alert_res = client.post(
        "/api/alerts",
        headers=cand_headers,
        json={
            "ad": "Uzaktan Python İlanları",
            "filtre_json": {"calisma_modeli": "uzaktan"},
            "cv_eslesme_aktif": True,
            "min_uyum_skoru": 60.0,
        },
    )
    assert alert_res.status_code == 201

    check_res = client.post("/api/alerts/check", headers=cand_headers)
    assert check_res.status_code == 200
    logs = check_res.json()
    assert len(logs) == 1
    assert logs[0]["eslesen_ilan_sayisi"] == 1

    # Second alert check should not produce duplicate notifications for same job
    check_res2 = client.post("/api/alerts/check", headers=cand_headers)
    assert check_res2.status_code == 200
    assert len(check_res2.json()) == 0

    # Candidate can delete uploaded resume
    del_cv = client.delete(f"/api/resumes/{cv_data['id']}", headers=cand_headers)
    assert del_cv.status_code == 200


def test_employer_edit_reactivate_auto_skills_and_validation(client: TestClient):
    emp = client.post(
        "/api/auth/register",
        json={
            "ad_soyad": "Ali Veli",
            "eposta": "ali@firma.com",
            "sifre": "Test1234!",
            "rol": "isveren",
            "sirket_adi": "Firma A.Ş.",
        },
    ).json()
    emp_headers = {"Authorization": f"Bearer {emp['access_token']}"}

    # Auto skill extraction when gerekli_beceriler is omitted
    job = client.post(
        "/api/employer/jobs",
        headers=emp_headers,
        json={
            "baslik": "DevOps Mühendisi",
            "sehir": "İzmir",
            "calisma_modeli": "uzaktan",
            "deneyim_yili": 2,
            "aciklama": "Docker, Kubernetes, Linux ve AWS üzerinde CI/CD süreçleri.",
        },
    ).json()
    assert "docker" in job["gerekli_beceriler"]
    assert "kubernetes" in job["gerekli_beceriler"]

    # Edit job & deactivate & reactivate
    upd = client.put(
        f"/api/employer/jobs/{job['id']}",
        headers=emp_headers,
        json={"baslik": "Kıdemli DevOps Mühendisi"},
    )
    assert upd.status_code == 200
    assert upd.json()["baslik"] == "Kıdemli DevOps Mühendisi"

    client.delete(f"/api/employer/jobs/{job['id']}", headers=emp_headers)
    reactivate = client.put(
        f"/api/employer/jobs/{job['id']}",
        headers=emp_headers,
        json={"durum": "aktif"},
    )
    assert reactivate.status_code == 200
    assert reactivate.json()["durum"] == "aktif"

    # Company profile update
    comp = client.put(
        "/api/auth/company-profile",
        headers=emp_headers,
        json={"sirket_adi": "Yeni Firma A.Ş.", "sirket_web": "https://yenifirma.com"},
    )
    assert comp.status_code == 200
    assert comp.json()["sirket_adi"] == "Yeni Firma A.Ş."

    # Invalid experience range returns 400
    bad_filter = client.get("/api/jobs?min_deneyim=5&max_deneyim=2")
    assert bad_filter.status_code == 400

    # Sorting options work
    assert client.get("/api/jobs?sirala=deneyim_artan").status_code == 200
    assert client.get("/api/jobs?sirala=deneyim_azalan").status_code == 200


def test_saved_jobs_feed_sources_and_platform_stats(client: TestClient):
    # Create employer + job
    emp = client.post(
        "/api/auth/register",
        json={
            "ad_soyad": "Deniz Arslan",
            "eposta": "deniz@firma.com",
            "sifre": "Test1234!",
            "rol": "isveren",
            "sirket_adi": "Arslan Tech",
        },
    ).json()
    emp_headers = {"Authorization": f"Bearer {emp['access_token']}"}
    job = client.post(
        "/api/employer/jobs",
        headers=emp_headers,
        json={
            "baslik": "Veri Bilimci",
            "sehir": "İstanbul",
            "calisma_modeli": "hibrit",
            "deneyim_yili": 1,
            "aciklama": "Python ve machine learning modelleri geliştirme.",
        },
    ).json()

    # Candidate saves & unsaves job
    cand = client.post(
        "/api/auth/register",
        json={
            "ad_soyad": "Ece Yıldız",
            "eposta": "ece@aday.com",
            "sifre": "Test1234!",
            "rol": "aday",
        },
    ).json()
    cand_headers = {"Authorization": f"Bearer {cand['access_token']}"}

    save_res = client.post(f"/api/jobs/{job['id']}/save", headers=cand_headers)
    assert save_res.status_code == 201
    saved_list = client.get("/api/jobs/my/saved", headers=cand_headers).json()
    assert len(saved_list) == 1
    assert saved_list[0]["id"] == job["id"]

    unsave_res = client.delete(f"/api/jobs/{job['id']}/save", headers=cand_headers)
    assert unsave_res.status_code == 200
    assert len(client.get("/api/jobs/my/saved", headers=cand_headers).json()) == 0

    # FeedSource CRUD
    src_res = client.post(
        "/api/ingestion/sources",
        json={"kaynak_adi": "Örnek Ekonomi RSS", "url": "https://example.com/rss.xml", "tip": "haber_rss"},
    )
    assert src_res.status_code == 201
    src_id = src_res.json()["id"]
    toggle_res = client.patch(f"/api/ingestion/sources/{src_id}/toggle")
    assert toggle_res.status_code == 200
    assert toggle_res.json()["aktif"] is False
    assert client.delete(f"/api/ingestion/sources/{src_id}").status_code == 200

    # Platform stats
    stats = client.get("/api/stats").json()
    assert stats["toplam_aktif_ilan"] == 1
    assert stats["kaynak_dagilimi"]["isveren"] == 1
    assert any(s["beceri"] == "python" for s in stats["populer_beceriler"])
