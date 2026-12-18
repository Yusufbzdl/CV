"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Bell, Bookmark, CheckCircle2, FileUp, Mail, Trash2, Briefcase } from "lucide-react";
import { apiFetch, Application, Job, NotificationLog, Resume, SavedAlert, User } from "@/lib/api";

interface CandidateCenterProps {
  token: string | null;
  user: User | null;
  onRequireAuth: () => void;
}

export default function CandidateCenter({
  token,
  user,
  onRequireAuth,
}: CandidateCenterProps) {
  const [resumes, setResumes] = useState<Resume[]>([]);
  const [alerts, setAlerts] = useState<SavedAlert[]>([]);
  const [notifications, setNotifications] = useState<NotificationLog[]>([]);
  const [applications, setApplications] = useState<Application[]>([]);
  const [savedJobs, setSavedJobs] = useState<Job[]>([]);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);

  // New alert form
  const [alertName, setAlertName] = useState("");
  const [alertCity, setAlertCity] = useState("");
  const [alertModel, setAlertModel] = useState("");
  const [alertSource, setAlertSource] = useState("");
  const [alertCvEnabled, setAlertCvEnabled] = useState(true);
  const [alertMinScore, setAlertMinScore] = useState(50);

  const loadData = useCallback(async () => {
    if (!token || user?.rol !== "aday") return;
    try {
      const [resList, alertList, notifList, appList, savedList] = await Promise.all([
        apiFetch<Resume[]>("/api/resumes", {}, token),
        apiFetch<SavedAlert[]>("/api/alerts", {}, token),
        apiFetch<NotificationLog[]>("/api/alerts/notifications", {}, token),
        apiFetch<Application[]>("/api/jobs/my/applications", {}, token),
        apiFetch<Job[]>("/api/jobs/my/saved", {}, token),
      ]);
      setResumes(resList);
      setAlerts(alertList);
      setNotifications(notifList);
      setApplications(appList);
      setSavedJobs(savedList);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Veriler alınamadı.");
    }
  }, [token, user]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  if (!token || !user) {
    return (
      <div className="rounded-xl border border-slate-200 bg-white p-10 text-center space-y-3">
        <p className="text-slate-600">CV yüklemek ve akıllı uyarıları yönetmek için giriş yapın.</p>
        <button
          onClick={onRequireAuth}
          className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700"
        >
          Giriş Yap / Kayıt Ol
        </button>
      </div>
    );
  }

  if (user.rol !== "aday") {
    return (
      <div className="rounded-xl border border-amber-200 bg-amber-50 p-6 text-sm text-amber-800">
        Bu bölüm yalnızca <strong>Aday</strong> hesapları içindir. Şu anda İşveren hesabıyla oturum açtınız.
      </div>
    );
  }

  const handleCvUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    setError(null);
    setStatusMsg(null);
    try {
      const formData = new FormData();
      formData.append("file", file);
      await apiFetch<Resume>("/api/resumes/upload", { method: "POST", body: formData }, token);
      setStatusMsg("Özgeçmiş başarıyla yüklendi ve beceriler otomatik olarak çıkarıldı!");
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : "CV yüklenemedi.");
    } finally {
      setUploading(false);
    }
  };

  const handleCreateAlert = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!alertName.trim()) return;
    setError(null);
    try {
      const filtre_json: Record<string, string> = {};
      if (alertCity.trim()) filtre_json.sehir = alertCity.trim();
      if (alertModel) filtre_json.calisma_modeli = alertModel;
      if (alertSource) filtre_json.kaynak_tipi = alertSource;

      await apiFetch(
        "/api/alerts",
        {
          method: "POST",
          body: JSON.stringify({
            ad: alertName.trim(),
            filtre_json,
            cv_eslesme_aktif: alertCvEnabled,
            min_uyum_skoru: alertMinScore,
          }),
        },
        token
      );
      setAlertName("");
      setStatusMsg("Akıllı uyarı kaydedildi.");
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Uyarı oluşturulamadı.");
    }
  };

  const handleCheckAlerts = async () => {
    setError(null);
    try {
      const logs = await apiFetch<NotificationLog[]>("/api/alerts/check", { method: "POST" }, token);
      setStatusMsg(`${logs.length} adet yeni bildirim oluşturuldu.`);
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Uyarı kontrolü başarısız.");
    }
  };

  const handleDeleteAlert = async (id: number) => {
    await apiFetch(`/api/alerts/${id}`, { method: "DELETE" }, token);
    await loadData();
  };

  const handleDeleteResume = async (id: number) => {
    await apiFetch(`/api/resumes/${id}`, { method: "DELETE" }, token);
    setStatusMsg("Özgeçmiş silindi.");
    await loadData();
  };

  const latestResume = resumes[0];

  return (
    <div className="space-y-6">
      {statusMsg && (
        <div className="flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
          <CheckCircle2 className="h-4 w-4" />
          {statusMsg}
        </div>
      )}
      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </div>
      )}

      {/* CV Upload & Extracted Profile */}
      <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-semibold text-slate-900">Özgeçmiş (CV) Yükleme & Analiz</h2>
            <p className="text-xs text-slate-500">
              PDF, DOCX veya TXT formatında CV yükleyin; beceriler, yabancı diller, eğitim düzeyi ve deneyim yılı otomatik çıkarılsın.
            </p>
          </div>
          <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 transition">
            <FileUp className="h-4 w-4" />
            {uploading ? "Analiz Ediliyor..." : "CV Yükle (PDF / DOCX)"}
            <input
              type="file"
              accept=".pdf,.docx,.txt"
              onChange={handleCvUpload}
              className="hidden"
              disabled={uploading}
            />
          </label>
        </div>

        {latestResume ? (
          <div className="rounded-lg border border-slate-200 bg-slate-50 p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
              <span className="font-semibold text-slate-800">
                Aktif CV: {latestResume.orijinal_dosya_adi}
              </span>
              <div className="flex items-center gap-3">
                <span className="text-xs text-slate-500">
                  Deneyim: <strong>{latestResume.deneyim_yili} yıl</strong>
                  {latestResume.egitim_duzeyi ? ` • Eğitim: ${latestResume.egitim_duzeyi}` : ""}
                </span>
                <button
                  onClick={() => handleDeleteResume(latestResume.id)}
                  className="text-slate-400 hover:text-red-600"
                  title="Özgeçmişi Sil"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            </div>

            <div>
              <div className="text-xs font-medium text-slate-500 mb-1.5">Çıkarılan Beceriler</div>
              <div className="flex flex-wrap gap-1.5">
                {latestResume.cikarilan_beceriler.length > 0 ? (
                  latestResume.cikarilan_beceriler.map((s) => (
                    <span
                      key={s}
                      className="rounded-md bg-blue-100 px-2.5 py-0.5 text-xs font-medium text-blue-800"
                    >
                      {s}
                    </span>
                  ))
                ) : (
                  <span className="text-xs text-slate-400">Beceri etiketi bulunamadı.</span>
                )}
              </div>
            </div>

            {latestResume.yabanci_diller.length > 0 && (
              <div className="text-xs text-slate-700">
                <strong>Yabancı Diller:</strong> {latestResume.yabanci_diller.join(", ")}
              </div>
            )}
            {latestResume.gecmis_unvanlar.length > 0 && (
              <div className="text-xs text-slate-700">
                <strong>Tespit Edilen Unvanlar:</strong> {latestResume.gecmis_unvanlar.join(", ")}
              </div>
            )}
          </div>
        ) : (
          <div className="rounded-lg border border-dashed border-slate-300 p-6 text-center text-sm text-slate-500">
            Henüz CV yüklemediniz. İş ilanlarında uyum yüzdesi görmek için CV yükleyin.
          </div>
        )}
      </section>

      {/* Smart Alerts */}
      <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Bell className="h-5 w-5 text-blue-600" />
            <h2 className="text-lg font-semibold text-slate-900">Akıllı Uyarılar</h2>
          </div>
          <button
            onClick={handleCheckAlerts}
            className="inline-flex items-center gap-1.5 rounded-lg border border-blue-200 bg-blue-50 px-3 py-1.5 text-xs font-semibold text-blue-700 hover:bg-blue-100"
          >
            <Mail className="h-3.5 w-3.5" />
            Uyarıları Şimdi Kontrol Et
          </button>
        </div>

        <form onSubmit={handleCreateAlert} className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <input
            type="text"
            required
            value={alertName}
            onChange={(e) => setAlertName(e.target.value)}
            placeholder="Uyarı Adı (ör. Uzaktan Python İlanları)"
            className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
          <input
            type="text"
            value={alertCity}
            onChange={(e) => setAlertCity(e.target.value)}
            placeholder="Şehir (isteğe bağlı)"
            className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
          <select
            value={alertModel}
            onChange={(e) => setAlertModel(e.target.value)}
            className="rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
          >
            <option value="">Çalışma Modeli (Tümü)</option>
            <option value="uzaktan">Uzaktan</option>
            <option value="hibrit">Hibrit</option>
            <option value="ofis">Ofis</option>
          </select>
          <select
            value={alertSource}
            onChange={(e) => setAlertSource(e.target.value)}
            className="rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
          >
            <option value="">Kaynak Türü (Tümü)</option>
            <option value="isveren">Doğrudan İşveren</option>
            <option value="site">İlan Sitesi</option>
            <option value="haber">Haber Duyurusu</option>
          </select>
          <label className="flex items-center gap-2 text-xs font-medium text-slate-700 border border-slate-200 rounded-lg px-3 py-2">
            <input
              type="checkbox"
              checked={alertCvEnabled}
              onChange={(e) => setAlertCvEnabled(e.target.checked)}
            />
            Min CV Uyumu (%{alertMinScore})
            <input
              type="number"
              min={0}
              max={100}
              value={alertMinScore}
              onChange={(e) => setAlertMinScore(Number(e.target.value))}
              className="ml-auto w-14 rounded border border-slate-300 px-1.5 py-0.5 text-xs"
            />
          </label>
          <button
            type="submit"
            className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800"
          >
            Uyarı Oluştur
          </button>
        </form>

        {alerts.length > 0 && (
          <div className="divide-y divide-slate-100 border border-slate-200 rounded-lg">
            {alerts.map((a) => (
              <div key={a.id} className="flex items-center justify-between px-4 py-2.5 text-sm">
                <div>
                  <span className="font-medium text-slate-800">{a.ad}</span>
                  <span className="ml-2 text-xs text-slate-500">
                    {a.cv_eslesme_aktif ? `CV Uyumu ≥ %${a.min_uyum_skoru}` : "Filtre Bazlı"}
                  </span>
                </div>
                <button
                  onClick={() => handleDeleteAlert(a.id)}
                  className="text-slate-400 hover:text-red-600"
                  title="Sil"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            ))}
          </div>
        )}

        {notifications.length > 0 && (
          <div className="space-y-2">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Son E-posta Bildirimleri
            </h3>
            {notifications.slice(0, 5).map((n) => (
              <div key={n.id} className="rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs space-y-1">
                <div className="flex items-center justify-between font-semibold text-slate-800">
                  <span>{n.konu}</span>
                  <span className="rounded bg-white px-2 py-0.5 text-[10px] border border-slate-200">
                    {n.gonderim_durumu}
                  </span>
                </div>
                <pre className="whitespace-pre-wrap font-sans text-slate-600">{n.icerik}</pre>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Saved Jobs */}
      <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm space-y-3">
        <div className="flex items-center gap-2">
          <Bookmark className="h-5 w-5 text-amber-600" />
          <h2 className="text-lg font-semibold text-slate-900">Kaydedilen İlanlar</h2>
        </div>
        {savedJobs.length === 0 ? (
          <p className="text-sm text-slate-500">Henüz favori ilan kaydetmediniz.</p>
        ) : (
          <div className="divide-y divide-slate-100 border border-slate-200 rounded-lg">
            {savedJobs.map((job) => (
              <div key={job.id} className="flex items-center justify-between px-4 py-3 text-sm">
                <div>
                  <div className="font-semibold text-slate-900">{job.baslik}</div>
                  <div className="text-xs text-slate-500">
                    {job.sirket_adi} • {job.sehir} ({job.calisma_modeli})
                  </div>
                </div>
                <button
                  onClick={async () => {
                    await apiFetch(`/api/jobs/${job.id}/save`, { method: "DELETE" }, token);
                    await loadData();
                  }}
                  className="text-xs font-medium text-red-600 hover:underline"
                >
                  Kaldır
                </button>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Candidate Applications */}
      <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm space-y-3">
        <div className="flex items-center gap-2">
          <Briefcase className="h-5 w-5 text-blue-600" />
          <h2 className="text-lg font-semibold text-slate-900">Başvurularım</h2>
        </div>
        {applications.length === 0 ? (
          <p className="text-sm text-slate-500">Henüz bir ilana başvurmadınız.</p>
        ) : (
          <div className="divide-y divide-slate-100 border border-slate-200 rounded-lg">
            {applications.map((app) => (
              <div key={app.id} className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 text-sm">
                <div>
                  <div className="font-semibold text-slate-900">{app.ilan_baslik}</div>
                  <div className="text-xs text-slate-500">{app.sirket_adi}</div>
                </div>
                <div className="flex items-center gap-3">
                  <span className="text-xs font-medium text-purple-700">Uyum: %{app.uyum_skoru}</span>
                  <span className="rounded-full bg-blue-50 px-2.5 py-0.5 text-xs font-semibold text-blue-700">
                    {app.durum}
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
