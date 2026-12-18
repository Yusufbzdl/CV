import re
from typing import Any

from app.models import Job, Resume
from app.services.cv_parser import extract_skills_from_text, tr_lower


def _tokenize(text: str) -> set[str]:
    return set(re.findall(r"[a-z0-9ğüşıöç+#.]{2,}", tr_lower(text or "")))


def compute_job_match(resume: Resume, job: Job) -> dict[str, Any]:
    job_skills = [s.lower().strip() for s in (job.gerekli_beceriler or []) if s.strip()]
    if not job_skills:
        combined_job_text = f"{job.baslik} {job.aciklama} {job.aranan_nitelikler or ''}"
        job_skills = extract_skills_from_text(combined_job_text)

    cv_skills = {s.lower().strip() for s in (resume.cikarilan_beceriler or []) if s.strip()}

    matched_skills: list[str] = []
    missing_skills: list[str] = []
    for skill in job_skills:
        if skill in cv_skills:
            matched_skills.append(skill)
        else:
            missing_skills.append(skill)

    # 1. Skill overlap score (60%)
    if job_skills:
        skill_score = (len(matched_skills) / len(job_skills)) * 60.0
    else:
        skill_score = 30.0  # neutral base if no explicit skills extracted

    # 2. Text similarity / keyword overlap (25%)
    cv_tokens = _tokenize(resume.ham_metin or "") | cv_skills
    job_tokens = _tokenize(f"{job.baslik} {job.aciklama} {job.aranan_nitelikler or ''}")
    if job_tokens and cv_tokens:
        overlap = len(cv_tokens & job_tokens) / max(1, min(len(job_tokens), 40))
        text_score = min(1.0, overlap) * 25.0
    else:
        text_score = 0.0

    # 3. Experience alignment (15%)
    req_exp = job.deneyim_yili or 0
    cand_exp = resume.deneyim_yili or 0.0
    if req_exp <= 0:
        exp_score = 15.0
    elif cand_exp >= req_exp:
        exp_score = 15.0
    else:
        exp_score = max(0.0, (cand_exp / req_exp) * 15.0)

    total_score = round(min(100.0, skill_score + text_score + exp_score), 1)
    return {
        "uyum_skoru": total_score,
        "eslesen_beceriler": matched_skills,
        "eksik_beceriler": missing_skills,
    }
