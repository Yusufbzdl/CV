import re
from pathlib import Path
from typing import Any
from docx import Document
from pypdf import PdfReader

KNOWN_SKILLS = [
    "python", "java", "javascript", "typescript", "react", "next.js", "nextjs", "node.js", "nodejs",
    "fastapi", "django", "flask", "spring boot", "c#", ".net", "go", "golang", "rust", "php", "laravel",
    "sql", "postgresql", "mysql", "mongodb", "redis", "elasticsearch", "docker", "kubernetes", "aws",
    "azure", "gcp", "terraform", "linux", "git", "ci/cd", "html", "css", "tailwind", "graphql",
    "rest api", "machine learning", "deep learning", "nlp", "pytorch", "tensorflow", "pandas",
    "numpy", "scikit-learn", "power bi", "tableau", "excel", "sap", "autocad", "solidworks",
    "plc", "scada", "muhasebe", "finans", "insan kaynakları", "satış", "pazarlama", "seo",
    "proje yönetimi", "agile", "scrum", "jira", "figma", "ui/ux", "siber güvenlik", "ağ yönetimi",
]

LANGUAGE_PATTERNS = {
    "İngilizce": r"\b(ingilizce|english|toefl|ielts|yds|yökdil)\b",
    "Almanca": r"\b(almanca|german|deutsch|goethe)\b",
    "Fransızca": r"\b(fransızca|french|français|delf)\b",
    "İspanyolca": r"\b(ispanyolca|spanish|español)\b",
    "Rusça": r"\b(rusça|russian)\b",
    "Arapça": r"\b(arapça|arabic)\b",
}

EDUCATION_LEVELS = [
    ("Doktora", r"\b(doktora|ph\.?d\.?|doctorate)\b"),
    ("Yüksek Lisans", r"\b(yüksek lisans|master|m\.?sc\.?|mba)\b"),
    ("Lisans", r"\b(lisans|bachelor|b\.?sc\.?|mühendislik|fakülte|üniversite)\b"),
    ("Ön Lisans", r"\b(ön lisans|önlisans|meslek yüksekokulu|myo)\b"),
    ("Lise", r"\b(lise|meslek lisesi|anadolu lisesi)\b"),
]

TITLE_KEYWORDS = [
    "yazılım geliştirici", "software developer", "software engineer", "backend developer",
    "frontend developer", "full stack developer", "veri bilimci", "data scientist",
    "veri analisti", "data analyst", "devops engineer", "sistem yöneticisi",
    "proje yöneticisi", "project manager", "ürün yöneticisi", "product manager",
    "insan kaynakları uzmanı", "ik uzmanı", "muhasebe uzmanı", "makine mühendisi",
    "elektrik mühendisi", "endüstri mühendisi", "üretim mühendisi", "satış temsilcisi",
    "pazarlama uzmanı", "teknisyen", "operatör", "takım lideri", "team lead",
]


def extract_text_from_file(file_path: Path) -> str:
    suffix = file_path.suffix.lower()
    if suffix == ".pdf":
        reader = PdfReader(str(file_path))
        pages = [page.extract_text() or "" for page in reader.pages]
        return "\n".join(pages).strip()
    if suffix == ".docx":
        doc = Document(str(file_path))
        paragraphs = [p.text for p in doc.paragraphs if p.text.strip()]
        for table in doc.tables:
            for row in table.rows:
                row_text = " ".join(cell.text.strip() for cell in row.cells if cell.text.strip())
                if row_text:
                    paragraphs.append(row_text)
        return "\n".join(paragraphs).strip()
    if suffix == ".txt":
        return file_path.read_text(encoding="utf-8", errors="ignore").strip()
    raise ValueError("Desteklenmeyen dosya formatı. Yalnızca PDF, DOCX veya TXT yükleyebilirsiniz.")


def tr_lower(text: str) -> str:
    return text.replace("İ", "i").replace("I", "ı").lower()


def extract_skills_from_text(text: str) -> list[str]:
    lowered = tr_lower(text)
    found = []
    for skill in KNOWN_SKILLS:
        pattern = r"(?<![a-z0-9ğüşıöç])" + re.escape(skill) + r"(?![a-z0-9ğüşıöç])"
        if re.search(pattern, lowered):
            found.append(skill)
    return sorted(set(found))


def parse_cv_text(text: str) -> dict[str, Any]:
    lowered = tr_lower(text)

    skills = extract_skills_from_text(text)

    languages = []
    for lang_name, pattern in LANGUAGE_PATTERNS.items():
        if re.search(pattern, lowered):
            languages.append(lang_name)

    education = None
    for level_name, pattern in EDUCATION_LEVELS:
        if re.search(pattern, lowered):
            education = level_name
            break

    titles = []
    for title in TITLE_KEYWORDS:
        if title in lowered:
            titles.append(title.title())

    exp_years = 0.0
    exp_matches = re.findall(r"(\d+(?:[.,]\d+)?)\s*(?:\+)?\s*(?:yıl|yil|sene|years?)\s*(?:deneyim|tecrübe|experience)?", lowered)
    if exp_matches:
        parsed_nums = []
        for m in exp_matches:
            try:
                val = float(m.replace(",", "."))
                if 0 < val <= 45:
                    parsed_nums.append(val)
            except ValueError:
                pass
        if parsed_nums:
            exp_years = max(parsed_nums)

    return {
        "cikarilan_beceriler": skills,
        "yabanci_diller": languages,
        "egitim_duzeyi": education,
        "gecmis_unvanlar": sorted(set(titles)),
        "deneyim_yili": exp_years,
    }
