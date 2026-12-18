import re
from typing import Any, Optional
from app.services.cv_parser import extract_skills_from_text, tr_lower

EMPLOYMENT_SIGNALS = [
    "personel alımı", "işçi alımı", "memur alımı", "kamu alım duyurusu", "kamu alımı",
    "yeni fabrika yatırımı", "fabrika kuruyor", "istihdam", "işe alım", "kadro açtı",
    "mühendis alımı", "teknisyen alımı", "yazılımcı arıyor", "kariyer fırsatı",
    "başvurular başladı", "eleman alınacak", "personel istihdam",
]

TURKISH_CITIES = [
    "İstanbul", "Ankara", "İzmir", "Bursa", "Kocaeli", "Antalya", "Adana", "Konya",
    "Gaziantep", "Kayseri", "Mersin", "Eskişehir", "Sakarya", "Tekirdağ", "Manisa",
    "Denizli", "Samsun", "Trabzon", "Diyarbakır", "Şanlıurfa", "Malatya", "Erzurum",
    "Balıkesir", "Aydın", "Muğla", "Hatay", "Kahramanmaraş", "Sivas", "Çanakkale",
]

BRANCH_PATTERNS = [
    ("Yazılım Mühendisi / Geliştirici", r"\b(yazılım|yazılımcı|software|geliştirici|developer|bilişim)\b"),
    ("Üretim / Fabrika Operatörü", r"\b(üretim|operatör|fabrika|montaj|imalat|işçi)\b"),
    ("Mühendislik (Makine / Elektrik / Endüstri)", r"\b(mühendis|makine|elektrik|endüstri|otomasyon)\b"),
    ("Tekniker / Teknisyen", r"\b(tekniker|teknisyen|bakım|onarım)\b"),
    ("Kamu Personeli / İdari Uzman", r"\b(memur|kamu|bakanlık|belediye|idari|büro)\b"),
    ("Sağlık Personeli", r"\b(hemşire|doktor|sağlık|eczacı|tıbbi)\b"),
    ("Lojistik ve Depo", r"\b(lojistik|depo|şoför|sevkiyat|tedarik)\b"),
    ("Satış ve Müşteri Hizmetleri", r"\b(satış|pazarlama|müşteri temsilcisi|mağaza)\b"),
]

EDUCATION_PATTERNS = [
    ("Lisans Mezunu", r"\b(lisans|üniversite|mühendislik fakültesi)\b"),
    ("Ön Lisans / MYO Mezunu", r"\b(ön lisans|önlisans|myo|meslek yüksekokulu)\b"),
    ("Lise / Meslek Lisesi", r"\b(lise|meslek lisesi|en az lise)\b"),
    ("KPSS Şartlı", r"\b(kpss)\b"),
]


def analyze_employment_news(title: str, body: str, source_name: str, source_url: str) -> dict[str, Any]:
    combined = f"{title}\n{body}"
    lowered = tr_lower(combined)

    matched_signals = [sig for sig in EMPLOYMENT_SIGNALS if sig in lowered]
    is_relevant = len(matched_signals) > 0

    if not is_relevant:
        return {"is_relevant": False, "matched_signals": []}

    # Extract recruitment count (alım sayısı)
    alim_sayisi: Optional[int] = None
    count_match = re.search(
        r"\b(\d{1,5})\s*(?:kişi|personel|işçi|memur|mühendis|teknisyen|çalışan|uzman|adet\s+personel|yeni\s+istihdam)\b",
        lowered,
    )
    if count_match:
        alim_sayisi = int(count_match.group(1))

    # Extract city
    sehir = "Türkiye Geneli"
    for city in TURKISH_CITIES:
        if re.search(r"\b" + re.escape(tr_lower(city)) + r"\b", lowered):
            sehir = city
            break

    # Extract branch / role
    brans = "Genel İstihdam"
    for branch_label, pattern in BRANCH_PATTERNS:
        if re.search(pattern, lowered):
            brans = branch_label
            break

    # Extract education requirement
    egitim_sarti = "Belirtilmedi"
    for edu_label, pattern in EDUCATION_PATTERNS:
        if re.search(pattern, lowered):
            egitim_sarti = edu_label
            break

    # Extract application URL if mentioned in body, else fallback to source_url
    url_match = re.search(r"(https?://[^\s<>\"']+)", body)
    basvuru_url = url_match.group(1).rstrip(".,;)") if url_match else source_url

    # Extract company / institution name heuristically
    sirket_adi = source_name
    company_match = re.search(
        r"([A-ZÇĞİÖŞÜ][A-Za-zÇĞİÖŞÜçğıöşü0-9&\.\-\s]{2,45}(?:A\.Ş\.|Ltd\.|Holding|Bakanlığı|Belediyesi|Kurumu|Teknoloji|Sanayi))",
        combined,
    )
    if company_match:
        sirket_adi = company_match.group(1).strip()

    # Work model
    calisma_modeli = "ofis"
    if "uzaktan" in lowered or "remote" in lowered:
        calisma_modeli = "uzaktan"
    elif "hibrit" in lowered or "hybrid" in lowered:
        calisma_modeli = "hibrit"

    skills = extract_skills_from_text(combined)

    if alim_sayisi:
        job_title = f"{brans} ({alim_sayisi} Kişi) - Haber Kaynaklı Fırsat"
    else:
        job_title = f"{brans} - Haber Kaynaklı Fırsat"

    return {
        "is_relevant": True,
        "matched_signals": matched_signals,
        "baslik": job_title,
        "sirket_adi": sirket_adi,
        "sehir": sehir,
        "calisma_modeli": calisma_modeli,
        "alim_sayisi": alim_sayisi,
        "brans": brans,
        "egitim_sarti": egitim_sarti,
        "basvuru_url": basvuru_url,
        "gerekli_beceriler": skills,
    }
