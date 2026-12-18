"use client";

import React, { useCallback, useEffect, useState } from "react";
import { BadgeCheck, Building2, Edit3, PlusCircle, RotateCcw, Trash2, Users } from "lucide-react";
import { apiFetch, Application, Job, User } from "@/lib/api";

interface EmployerPanelProps {
  token: string | null;
  user: User | null;
  onRequireAuth: () => void;
}

export default function EmployerPanel({
  token,
  user,
  onRequireAuth,
}: EmployerPanelProps) {
  const [jobs, setJobs] = useState<Job[]>([]);
  const [selectedJobId, setSelectedJobId] = useState<number | null>(null);
  const [editingJobId, setEditingJobId] = useState<number | null>(null);
  const [applications, setApplications] = useState<Application[]>([]);
  const [appStatusFilter, setAppStatusFilter] = useState<string>("Tumu");
  const [msg, setMsg] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Job form fields (create or edit)
  const [baslik, setBaslik] = useState("");
  const [departman, setDepartman] = useState("");
  const [sehir, setSehir] = useState("");
  const [ilce, setIlce] = useState("");
  const [calismaModeli, setCalismaModeli] = useState<"ofis" | "hibrit" | "uzaktan">("hibrit");
  const [sektor, setSektor] = useState("Bilgi Teknolojileri");
  const [deneyimYili, setDeneyimYili] = useState(2);
  const [maasAraligi, setMaasAraligi] = useState("");
  const [becerilerText, setBecerilerText] = useState("");
  const [aciklama, setAciklama] = useState("");
  const [basvuruYontemi, setBasvuruYontemi] = useState("Platform üzerinden başvuru");

  // Company profile fields
  const [sirketAdi, setSirketAdi] = useState(user?.sirket_adi || "");
  const [sirketAciklamasi, setSirketAciklamasi] = useState(user?.sirket_aciklamasi || "");
  const [sirketWeb, setSirketWeb] = useState(user?.sirket_web || "");

  useEffect(() => {
    if (user) {
      setSirketAdi(user.sirket_adi || "");
      setSirketAciklamasi(user.sirket_aciklamasi || "");
      setSirketWeb(user.sirket_web || "");
    }
  }, [user]);

  const loadEmployerJobs = useCallback(async () => {
    if (!token || (user?.rol !== "isveren" && user?.rol !== "yonetici")) return;
    try {
      const data = await apiFetch<Job[]>("/api/employer/jobs", {}, token);
      setJobs(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "İlanlar yüklenemedi.");
    }
  }, [token, user]);

  useEffect(() => {
    loadEmployerJobs();
  }, [loadEmployerJobs]);

  const loadApplications = async (jobId: number) => {
    if (!token) return;
    setSelectedJobId(jobId);
    try {
      const data = await apiFetch<Application[]>(
        `/api/employer/jobs/${jobId}/applications`,
        {},
        token
      );
      setApplications(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Başvurular yüklenemedi.");
    }
  };

  if (!token || !user) {
    return (
      <div className="rounded-xl border border-slate-200 bg-white p-10 text-center space-y-3">
        <p className="text-slate-600">İlan yayınlamak ve başvuruları yönetmek için İşveren olarak giriş yapın.</p>
        <button
          onClick={onRequireAuth}
          className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700"
        >
          Giriş Yap / Kayıt Ol
        </button>
      </div>
    );
  }

  if (user.rol !== "isveren" && user.rol !== "yonetici") {
    return (
      <div className="rounded-xl border border-amber-200 bg-amber-50 p-6 text-sm text-amber-800">
        Bu panel yalnızca <strong>İşveren</strong> hesapları içindir.
      </div>
    );
  }

  const resetJobForm = () => {
    setEditingJobId(null);
    setBaslik("");
    setDepartman("");
    setSehir("");
    setIlce("");
    setCalismaModeli("hibrit");
    setSektor("Bilgi Teknolojileri");
    setDeneyimYili(2);
    setMaasAraligi("");
    setBecerilerText("");
    setAciklama("");
    setBasvuruYontemi("Platform üzerinden başvuru");
  };

  const startEditingJob = (job: Job) => {
    setEditingJobId(job.id);
    setBaslik(job.baslik);
    setDepartman(job.departman || "");
    setSehir(job.sehir);
    setIlce(job.ilce || "");
    setCalismaModeli(job.calisma_modeli);
    setSektor(job.sektor || "");
    setDeneyimYili(job.deneyim_yili);
    setMaasAraligi(job.maas_araligi || "");
    setBecerilerText(job.gerekli_beceriler.join(", "));
    setAciklama(job.aciklama);
    setBasvuruYontemi(job.basvuru_yontemi || "Platform üzerinden başvuru");
  };

  const handleSubmitJob = async (e: React.FormEvent) => {
    e.preventDefault();
    setMsg(null);
    setError(null);
    try {
      const skills = becerilerText
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean);

      const payload = {
        baslik,
        departman: departman || null,
        sehir,
        ilce: ilce || null,
        calisma_modeli: calismaModeli,
        sektor: sektor || null,
        deneyim_yili: deneyimYili,
        maas_araligi: maasAraligi || null,
        gerekli_beceriler: skills,
        aciklama,
        basvuru_yontemi: basvuruYontemi,
      };

      if (editingJobId) {
        await apiFetch(`/api/employer/jobs/${editingJobId}`, {
          method: "PUT",
          body: JSON.stringify(payload),
        }, token);
        setMsg("İlan başarıyla güncellendi.");
      } else {
        await apiFetch("/api/employer/jobs", {
          method: "POST",
          body: JSON.stringify(payload),
        }, token);
        setMsg("İlanınız 'Doğrulanmış İlan' rozetiyle yayına alındı!");
      }

      resetJobForm();
      await loadEmployerJobs();
    } catch (err) {
      setError(err instanceof Error ? err.message : "İlan kaydedilemedi.");
    }
  };

  const handleDeactivate = async (jobId: number) => {
    await apiFetch(`/api/employer/jobs/${jobId}`, { method: "DELETE" }, token);
    await loadEmployerJobs();
  };

  const handleReactivate = async (jobId: number) => {
    await apiFetch(
      `/api/employer/jobs/${jobId}`,
      { method: "PUT", body: JSON.stringify({ durum: "aktif" }) },
      token
    );
    await loadEmployerJobs();
  };

  const handleUpdateCompany = async (e: React.FormEvent) => {
    e.preventDefault();
    setMsg(null);
    setError(null);
    try {
      await apiFetch(
        "/api/auth/company-profile",
        {
          method: "PUT",
          body: JSON.stringify({
            sirket_adi: sirketAdi,
            sirket_aciklamasi: sirketAciklamasi || null,
            sirket_web: sirketWeb || null,
          }),
        },
        token
      );
      setMsg("Firma profili güncellendi.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Firma profili güncellenemedi.");
    }
  };

  const handleStatusChange = async (appId: number, durum: Application["durum"]) => {
    await apiFetch(
      `/api/employer/applications/${appId}/status`,
      { method: "PATCH", body: JSON.stringify({ durum }) },
      token
    );
    if (selectedJobId) {
      await loadApplications(selectedJobId);
    }
  };

  return (
    <div className="space-y-6">
      {msg && (
        <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
          {msg}
        </div>
      )}
      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </div>
      )}

      {/* Single-page Job Creation / Edit Form */}
      <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <PlusCircle className="h-5 w-5 text-blue-600" />
            <h2 className="text-lg font-semibold text-slate-900">
              {editingJobId ? "İş İlanını Düzenle" : "Yeni İş İlanı Yayınla"}
            </h2>
          </div>
          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-3 py-1 text-xs font-medium text-emerald-700">
            <BadgeCheck className="h-3.5 w-3.5" />
            {sirketAdi || user.sirket_adi}
          </span>
        </div>

        <form onSubmit={handleSubmitJob} className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <input
            required
            value={baslik}
            onChange={(e) => setBaslik(e.target.value)}
            placeholder="Pozisyon Başlığı *"
            className="rounded-lg border border-slate-300 px-3 py-2 text-sm sm:col-span-2"
          />
          <input
            value={departman}
            onChange={(e) => setDepartman(e.target.value)}
            placeholder="Departman"
            className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
          <input
            required
            value={sehir}
            onChange={(e) => setSehir(e.target.value)}
            placeholder="Şehir *"
            className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
          <input
            value={ilce}
            onChange={(e) => setIlce(e.target.value)}
            placeholder="İlçe"
            className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
          <select
            value={calismaModeli}
            onChange={(e) => setCalismaModeli(e.target.value as "ofis" | "hibrit" | "uzaktan")}
            className="rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
          >
            <option value="hibrit">Hibrit</option>
            <option value="uzaktan">Uzaktan</option>
            <option value="ofis">Ofis</option>
          </select>
          <input
            value={sektor}
            onChange={(e) => setSektor(e.target.value)}
            placeholder="Sektör"
            className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
          <input
            type="number"
            min={0}
            value={deneyimYili}
            onChange={(e) => setDeneyimYili(Number(e.target.value))}
            placeholder="Min Deneyim (Yıl)"
            className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
          <input
            value={maasAraligi}
            onChange={(e) => setMaasAraligi(e.target.value)}
            placeholder="Maaş Aralığı (İsteğe Bağlı)"
            className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
          <input
            value={becerilerText}
            onChange={(e) => setBecerilerText(e.target.value)}
            placeholder="Aranan Beceriler (boş bırakılırsa otomatik çıkarılır)"
            className="rounded-lg border border-slate-300 px-3 py-2 text-sm sm:col-span-2"
          />
          <input
            value={basvuruYontemi}
            onChange={(e) => setBasvuruYontemi(e.target.value)}
            placeholder="Başvuru Yöntemi"
            className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
          <textarea
            required
            rows={3}
            value={aciklama}
            onChange={(e) => setAciklama(e.target.value)}
            placeholder="İş tanımı ve aranan nitelikler *"
            className="rounded-lg border border-slate-300 px-3 py-2 text-sm sm:col-span-3"
          />
          <div className="sm:col-span-3 flex justify-end gap-2">
            {editingJobId && (
              <button
                type="button"
                onClick={resetJobForm}
                className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-medium text-slate-600 hover:bg-slate-100"
              >
                İptal
              </button>
            )}
            <button
              type="submit"
              className="rounded-lg bg-blue-600 px-5 py-2 text-sm font-semibold text-white hover:bg-blue-700"
            >
              {editingJobId ? "Değişiklikleri Kaydet" : "İlanı Yayınla"}
            </button>
          </div>
        </form>
      </section>

      {/* Employer's Jobs & Applicants */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm space-y-3">
          <div className="flex items-center gap-2">
            <Building2 className="h-5 w-5 text-blue-600" />
            <h2 className="text-lg font-semibold text-slate-900">Yayınladığım İlanlar</h2>
          </div>
          {jobs.length === 0 ? (
            <p className="text-sm text-slate-500">Henüz ilan yayınlamadınız.</p>
          ) : (
            <div className="space-y-2">
              {jobs.map((j) => (
                <div
                  key={j.id}
                  className={`flex items-center justify-between rounded-lg border p-3 text-sm ${
                    selectedJobId === j.id ? "border-blue-400 bg-blue-50/40" : "border-slate-200"
                  }`}
                >
                  <div>
                    <div className="font-semibold text-slate-900">{j.baslik}</div>
                    <div className="text-xs text-slate-500">
                      {j.sehir} • {j.calisma_modeli} • Durum:{" "}
                      <span className={j.durum === "aktif" ? "text-emerald-600 font-medium" : "text-slate-400"}>
                        {j.durum}
                      </span>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => loadApplications(j.id)}
                      className="rounded-md bg-slate-100 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-200"
                    >
                      Başvurular
                    </button>
                    <button
                      onClick={() => startEditingJob(j)}
                      className="text-slate-400 hover:text-blue-600"
                      title="Düzenle"
                    >
                      <Edit3 className="h-4 w-4" />
                    </button>
                    {j.durum === "aktif" ? (
                      <button
                        onClick={() => handleDeactivate(j.id)}
                        className="text-slate-400 hover:text-red-600"
                        title="Yayından Kaldır"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    ) : (
                      <button
                        onClick={() => handleReactivate(j.id)}
                        className="text-slate-400 hover:text-emerald-600"
                        title="Tekrar Yayınla"
                      >
                        <RotateCcw className="h-4 w-4" />
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm space-y-3">
          <div className="flex items-center gap-2">
            <Users className="h-5 w-5 text-blue-600" />
            <h2 className="text-lg font-semibold text-slate-900">Gelen Başvurular</h2>
          </div>
          {!selectedJobId ? (
            <p className="text-sm text-slate-500">Başvuruları görmek için soldan bir ilan seçin.</p>
          ) : applications.length === 0 ? (
            <p className="text-sm text-slate-500">Bu ilana henüz başvuru gelmedi.</p>
          ) : (
            <div className="space-y-3">
              <div className="flex flex-wrap gap-1.5">
                {["Tumu", "Inceleniyor", "Mulakat", "Olumlu", "Olumsuz"].map((st) => (
                  <button
                    key={st}
                    type="button"
                    onClick={() => setAppStatusFilter(st)}
                    className={`rounded-full px-2.5 py-1 text-xs font-medium ${
                      appStatusFilter === st
                        ? "bg-blue-600 text-white"
                        : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                    }`}
                  >
                    {st === "Tumu" ? "Tümü" : st}
                  </button>
                ))}
              </div>
              {applications
                .filter((app) => appStatusFilter === "Tumu" || app.durum === appStatusFilter)
                .map((app) => (
                <div key={app.id} className="rounded-lg border border-slate-200 p-3 text-sm space-y-2">
                  <div className="flex items-center justify-between">
                    <div>
                      <div className="font-semibold text-slate-900">{app.aday_adi}</div>
                      <div className="text-xs text-slate-500">{app.aday_eposta}</div>
                    </div>
                    <span className="rounded-md bg-purple-50 px-2.5 py-1 text-xs font-semibold text-purple-800">
                      Uyum: %{app.uyum_skoru}
                    </span>
                  </div>
                  {app.aday_beceriler.length > 0 && (
                    <div className="flex flex-wrap gap-1">
                      {app.aday_beceriler.map((b) => (
                        <span key={b} className="rounded bg-slate-100 px-1.5 py-0.5 text-[11px] text-slate-700">
                          {b}
                        </span>
                      ))}
                    </div>
                  )}
                  {app.notlar && <p className="text-xs text-slate-600">{app.notlar}</p>}
                  <div className="flex items-center justify-between pt-1">
                    <span className="text-xs text-slate-500">Aday Durumu:</span>
                    <select
                      value={app.durum}
                      onChange={(e) =>
                        handleStatusChange(app.id, e.target.value as Application["durum"])
                      }
                      className="rounded-md border border-slate-300 px-2 py-1 text-xs bg-white"
                    >
                      <option value="Inceleniyor">İnceleniyor</option>
                      <option value="Mulakat">Mülakat</option>
                      <option value="Olumlu">Olumlu</option>
                      <option value="Olumsuz">Olumsuz</option>
                    </select>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      {/* Company Profile Management */}
      <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm space-y-3">
        <h2 className="text-lg font-semibold text-slate-900">Firma Profili Yönetimi</h2>
        <form onSubmit={handleUpdateCompany} className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <input
            required
            value={sirketAdi}
            onChange={(e) => setSirketAdi(e.target.value)}
            placeholder="Şirket Adı"
            className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
          <input
            value={sirketWeb}
            onChange={(e) => setSirketWeb(e.target.value)}
            placeholder="Web Sitesi (https://...)"
            className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
          <textarea
            rows={2}
            value={sirketAciklamasi}
            onChange={(e) => setSirketAciklamasi(e.target.value)}
            placeholder="Şirket Hakkında"
            className="rounded-lg border border-slate-300 px-3 py-2 text-sm sm:col-span-2"
          />
          <div className="sm:col-span-2 flex justify-end">
            <button
              type="submit"
              className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800"
            >
              Firma Profilini Güncelle
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}
