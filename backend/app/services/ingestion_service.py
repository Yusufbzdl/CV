from typing import Any, Optional
import feedparser
from bs4 import BeautifulSoup
from sqlalchemy.orm import Session

from app.models import Job, NewsRaw
from app.services.cv_parser import extract_skills_from_text
from app.services.dedup import find_duplicate_job, merge_duplicate_source
from app.services.nlp_extractor import analyze_employment_news


def _clean_html(raw_html: str) -> str:
    if not raw_html:
        return ""
    return BeautifulSoup(raw_html, "html.parser").get_text(" ", strip=True)


def ingest_news_article(
    db: Session,
    haber_kaynagi: str,
    haber_basligi: str,
    haber_metni: str,
    haber_url: str,
) -> dict[str, Any]:
    existing_news = db.query(NewsRaw).filter(NewsRaw.haber_url == haber_url).first()
    if existing_news:
        return {
            "status": "skipped_existing",
            "news_id": existing_news.id,
            "job_id": existing_news.iliskili_ilan_id,
        }

    analysis = analyze_employment_news(haber_basligi, haber_metni, haber_kaynagi, haber_url)

    news_row = NewsRaw(
        haber_kaynagi=haber_kaynagi,
        haber_basligi=haber_basligi,
        haber_metni=haber_metni,
        haber_url=haber_url,
        cikarilan_veri=analysis,
        analiz_durumu="alakasiz" if not analysis["is_relevant"] else "islendi",
    )
    db.add(news_row)
    db.commit()
    db.refresh(news_row)

    if not analysis["is_relevant"]:
        return {"status": "irrelevant", "news_id": news_row.id, "job_id": None}

    dup = find_duplicate_job(
        db,
        baslik=analysis["baslik"],
        sirket_adi=analysis["sirket_adi"],
        sehir=analysis["sehir"],
        kaynak_url=haber_url,
    )
    if dup:
        merged = merge_duplicate_source(db, dup, "haber", haber_kaynagi, haber_url)
        news_row.analiz_durumu = "ilan_olusturuldu"
        news_row.iliskili_ilan_id = merged.id
        db.commit()
        return {"status": "merged_duplicate", "news_id": news_row.id, "job_id": merged.id}

    job = Job(
        baslik=analysis["baslik"],
        sirket_adi=analysis["sirket_adi"],
        sehir=analysis["sehir"],
        calisma_modeli=analysis["calisma_modeli"],
        sektor="Haber Kaynaklı İstihdam",
        deneyim_yili=0,
        aciklama=f"{haber_basligi}\n\n{haber_metni[:1200]}",
        aranan_nitelikler=f"Eğitim Şartı: {analysis['egitim_sarti']} | Branş: {analysis['brans']}",
        gerekli_beceriler=analysis["gerekli_beceriler"],
        basvuru_yontemi=f"Kaynak habere yönlendirme: {analysis['basvuru_url']}",
        kaynak_tipi="haber",
        kaynak_adi=haber_kaynagi,
        kaynak_url=haber_url,
        dogrulanmis_ilan=False,
        haber_etiketleri={
            "etiket": "Haber Kaynaklı Fırsat",
            "alim_sayisi": analysis["alim_sayisi"],
            "brans": analysis["brans"],
            "egitim_sarti": analysis["egitim_sarti"],
            "sinyaller": analysis["matched_signals"],
        },
        durum="aktif",
    )
    db.add(job)
    db.commit()
    db.refresh(job)

    news_row.analiz_durumu = "ilan_olusturuldu"
    news_row.iliskili_ilan_id = job.id
    db.commit()

    return {"status": "created_job", "news_id": news_row.id, "job_id": job.id}


def ingest_rss_feed(
    db: Session,
    kaynak_adi: str,
    feed_url: str,
    tip: str = "rss",
    max_items: int = 20,
) -> dict[str, int]:
    parsed = feedparser.parse(feed_url)
    created = 0
    merged = 0
    skipped = 0

    for entry in parsed.entries[:max_items]:
        title = getattr(entry, "title", "").strip()
        link = getattr(entry, "link", "").strip()
        summary = _clean_html(getattr(entry, "summary", "") or getattr(entry, "description", ""))
        if not title or not link:
            skipped += 1
            continue

        if tip == "haber_rss":
            res = ingest_news_article(db, kaynak_adi, title, summary or title, link)
            if res["status"] == "created_job":
                created += 1
            elif res["status"] == "merged_duplicate":
                merged += 1
            else:
                skipped += 1
            continue

        # Standard job site RSS
        company = getattr(entry, "author", "") or kaynak_adi
        city = "Türkiye"
        work_model = "ofis"
        lowered = f"{title} {summary}".lower()
        if "uzaktan" in lowered or "remote" in lowered:
            work_model = "uzaktan"
        elif "hibrit" in lowered or "hybrid" in lowered:
            work_model = "hibrit"

        dup = find_duplicate_job(db, title, company, city, link)
        if dup:
            merge_duplicate_source(db, dup, "site", kaynak_adi, link)
            merged += 1
            continue

        job = Job(
            baslik=title[:255],
            sirket_adi=company[:200],
            sehir=city,
            calisma_modeli=work_model,
            aciklama=summary or title,
            gerekli_beceriler=extract_skills_from_text(f"{title} {summary}"),
            basvuru_yontemi=f"Kaynak siteden başvuru: {link}",
            kaynak_tipi="site",
            kaynak_adi=kaynak_adi,
            kaynak_url=link,
            dogrulanmis_ilan=False,
            durum="aktif",
        )
        db.add(job)
        db.commit()
        created += 1

    return {"created": created, "merged": merged, "skipped": skipped}
