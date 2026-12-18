from sqlalchemy.orm import Session

from app.auth import hash_password
from app.models import Job, User
from app.services.ingestion_service import ingest_news_article


def seed_initial_data(db: Session) -> None:
    if db.query(User).count() > 0:
        return

    employer = User(
        ad_soyad="Ahmet Yılmaz",
        eposta="isveren@teknopark.com",
        sifre_ozeti=hash_password("Sifre123!"),
        rol="isveren",
        sirket_adi="Anadolu Bulut Teknoloji A.Ş.",
        sirket_aciklamasi="Kurumsal yapay zeka ve bulut çözümleri geliştiren teknoloji şirketi.",
        sirket_web="https://anadolubulut.example.com",
    )
    candidate = User(
        ad_soyad="Elif Demir",
        eposta="aday@kariyer.com",
        sifre_ozeti=hash_password("Sifre123!"),
        rol="aday",
    )
    db.add_all([employer, candidate])
    db.commit()
    db.refresh(employer)

    direct_jobs = [
        Job(
            baslik="Kıdemli Python & FastAPI Backend Geliştirici",
            sirket_adi="Anadolu Bulut Teknoloji A.Ş.",
            sehir="İstanbul",
            ilce="Ataşehir",
            calisma_modeli="hibrit",
            sektor="Bilgi Teknolojileri",
            departman="Yazılım Mühendisliği",
            deneyim_yili=3,
            aciklama="Mikroservis mimarisinde yüksek trafikli API'ler geliştirecek, PostgreSQL ve Docker tecrübesine sahip takım arkadaşı arıyoruz.",
            aranan_nitelikler="Python, FastAPI, SQL, PostgreSQL, Docker, Git, CI/CD",
            gerekli_beceriler=["python", "fastapi", "sql", "postgresql", "docker", "git", "ci/cd"],
            maas_araligi="85.000 - 115.000 TL",
            basvuru_yontemi="Platform üzerinden doğrudan başvuru",
            kaynak_tipi="isveren",
            kaynak_adi="Anadolu Bulut Teknoloji A.Ş.",
            dogrulanmis_ilan=True,
            isveren_id=employer.id,
            durum="aktif",
        ),
        Job(
            baslik="Frontend Geliştirici (React / Next.js)",
            sirket_adi="Anadolu Bulut Teknoloji A.Ş.",
            sehir="Ankara",
            ilce="Çankaya",
            calisma_modeli="uzaktan",
            sektor="Bilgi Teknolojileri",
            departman="Ürün Geliştirme",
            deneyim_yili=2,
            aciklama="Modern web arayüzleri tasarlayacak, TypeScript ve Tailwind CSS konusunda deneyimli frontend geliştirici arıyoruz.",
            aranan_nitelikler="React, Next.js, TypeScript, JavaScript, Tailwind, HTML, CSS",
            gerekli_beceriler=["react", "next.js", "typescript", "javascript", "tailwind", "html", "css"],
            maas_araligi="65.000 - 90.000 TL",
            basvuru_yontemi="Platform üzerinden doğrudan başvuru",
            kaynak_tipi="isveren",
            kaynak_adi="Anadolu Bulut Teknoloji A.Ş.",
            dogrulanmis_ilan=True,
            isveren_id=employer.id,
            durum="aktif",
        ),
    ]

    site_jobs = [
        Job(
            baslik="Veri Analisti ve İş Zekası Uzmanı",
            sirket_adi="Ege Lojistik ve Ticaret A.Ş.",
            sehir="İzmir",
            ilce="Bornova",
            calisma_modeli="ofis",
            sektor="Lojistik",
            departman="Veri ve Raporlama",
            deneyim_yili=2,
            aciklama="Operasyonel verilerin analizi, Power BI dashboard geliştirme ve SQL sorgu optimizasyonu süreçlerinden sorumlu olacak uzman aranmaktadır.",
            aranan_nitelikler="SQL, Power BI, Excel, Python, Pandas",
            gerekli_beceriler=["sql", "power bi", "excel", "python", "pandas"],
            basvuru_yontemi="Kaynak siteden başvuru",
            kaynak_tipi="site",
            kaynak_adi="Açık Kariyer Portalı",
            kaynak_url="https://ornek-kariyer.example.com/ilan/veri-analisti",
            dogrulanmis_ilan=False,
            durum="aktif",
        ),
    ]

    db.add_all(direct_jobs + site_jobs)
    db.commit()

    # Sample employment news articles (Faz 2)
    sample_news = [
        {
            "haber_kaynagi": "Ekonomi Gündemi",
            "haber_basligi": "Kocaeli'de Yeni Fabrika Yatırımı: 250 Personel Alımı Yapılacak",
            "haber_metni": (
                "Marmara Otomotiv Sanayi A.Ş., Kocaeli Gebze Organize Sanayi Bölgesi'nde kuracağı yeni "
                "elektrikli araç batarya tesisi için 250 personel alımı yapacağını duyurdu. "
                "Üretim operatörü, makine mühendisi ve PLC otomasyon teknisyeni kadroları için "
                "lisans ve meslek lisesi mezunu adaylar başvurabilecek. Başvuru adresi: "
                "https://ekonomigundemi.example.com/kocaeli-fabrika-250-personel"
            ),
            "haber_url": "https://ekonomigundemi.example.com/kocaeli-fabrika-250-personel",
        },
        {
            "haber_kaynagi": "Kamu Bülteni",
            "haber_basligi": "Ankara'da Kamu Alım Duyurusu: 45 Bilişim Uzmanı ve Mühendis İstihdamı",
            "haber_metni": (
                "Teknoloji ve Dijital Dönüşüm Kurumu, Ankara merkez teşkilatında görevlendirilmek üzere "
                "45 bilişim personeli alımı için kamu alım duyurusu yayımladı. Python, Java, Linux, "
                "PostgreSQL ve siber güvenlik alanlarında lisans mezunu adaylar için başvurular başladı."
            ),
            "haber_url": "https://kamubulteni.example.com/ankara-45-bilisim-uzmani",
        },
    ]
    for item in sample_news:
        ingest_news_article(db, **item)
