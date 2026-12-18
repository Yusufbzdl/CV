"use client";

import React, { useState } from "react";
import { X } from "lucide-react";
import { apiFetch, User } from "@/lib/api";

interface AuthModalProps {
  open: boolean;
  onClose: () => void;
  onSuccess: (token: string, user: User) => void;
}

export default function AuthModal({ open, onClose, onSuccess }: AuthModalProps) {
  const [mode, setMode] = useState<"login" | "register">("login");
  const [rol, setRol] = useState<"aday" | "isveren">("aday");
  const [adSoyad, setAdSoyad] = useState("");
  const [eposta, setEposta] = useState("");
  const [sifre, setSifre] = useState("");
  const [sirketAdi, setSirketAdi] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  if (!open) return null;

  const submitAuth = async (emailVal: string, passVal: string) => {
    setLoading(true);
    setError(null);
    try {
      const endpoint = mode === "login" ? "/api/auth/login" : "/api/auth/register";
      const body =
        mode === "login"
          ? { eposta: emailVal, sifre: passVal }
          : {
              ad_soyad: adSoyad,
              eposta: emailVal,
              sifre: passVal,
              rol,
              sirket_adi: rol === "isveren" ? sirketAdi : null,
            };
      const res = await apiFetch<{ access_token: string; user: User }>(endpoint, {
        method: "POST",
        body: JSON.stringify(body),
      });
      onSuccess(res.access_token, res.user);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "İşlem başarısız.");
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    submitAuth(eposta, sifre);
  };

  const demoLogin = async (emailVal: string, passVal: string) => {
    setLoading(true);
    setError(null);
    try {
      const res = await apiFetch<{ access_token: string; user: User }>("/api/auth/login", {
        method: "POST",
        body: JSON.stringify({ eposta: emailVal, sifre: passVal }),
      });
      onSuccess(res.access_token, res.user);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Demo girişi başarısız.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
      <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-bold text-slate-900">
            {mode === "login" ? "Platforma Giriş Yap" : "Yeni Hesap Oluştur"}
          </h2>
          <button onClick={onClose} className="text-slate-400 hover:text-slate-700">
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex rounded-lg bg-slate-100 p-1 text-sm font-medium">
          <button
            type="button"
            onClick={() => setMode("login")}
            className={`flex-1 rounded-md py-1.5 ${
              mode === "login" ? "bg-white text-slate-900 shadow-sm" : "text-slate-600"
            }`}
          >
            Giriş Yap
          </button>
          <button
            type="button"
            onClick={() => setMode("register")}
            className={`flex-1 rounded-md py-1.5 ${
              mode === "register" ? "bg-white text-slate-900 shadow-sm" : "text-slate-600"
            }`}
          >
            Kayıt Ol
          </button>
        </div>

        {error && (
          <div className="rounded-lg bg-red-50 px-3 py-2 text-xs text-red-700 border border-red-200">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-3">
          {mode === "register" && (
            <>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setRol("aday")}
                  className={`flex-1 rounded-lg border py-2 text-xs font-semibold ${
                    rol === "aday"
                      ? "border-blue-600 bg-blue-50 text-blue-700"
                      : "border-slate-200 text-slate-600"
                  }`}
                >
                  İş Arayan (Aday)
                </button>
                <button
                  type="button"
                  onClick={() => setRol("isveren")}
                  className={`flex-1 rounded-lg border py-2 text-xs font-semibold ${
                    rol === "isveren"
                      ? "border-blue-600 bg-blue-50 text-blue-700"
                      : "border-slate-200 text-slate-600"
                  }`}
                >
                  İşveren (Şirket)
                </button>
              </div>
              <input
                required
                value={adSoyad}
                onChange={(e) => setAdSoyad(e.target.value)}
                placeholder="Ad Soyad"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
              {rol === "isveren" && (
                <input
                  required
                  value={sirketAdi}
                  onChange={(e) => setSirketAdi(e.target.value)}
                  placeholder="Şirket Adı"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              )}
            </>
          )}

          <input
            required
            type="email"
            value={eposta}
            onChange={(e) => setEposta(e.target.value)}
            placeholder="E-posta"
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
          <input
            required
            type="password"
            value={sifre}
            onChange={(e) => setSifre(e.target.value)}
            placeholder="Şifre"
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />

          <button
            disabled={loading}
            type="submit"
            className="w-full rounded-lg bg-blue-600 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-50"
          >
            {loading ? "İşleniyor..." : mode === "login" ? "Giriş Yap" : "Kayıt Ol"}
          </button>
        </form>

        <div className="border-t border-slate-100 pt-3 space-y-2">
          <div className="text-[11px] font-medium text-slate-500 text-center">
            Hızlı Demo Hesapları
          </div>
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => demoLogin("aday@kariyer.com", "Sifre123!")}
              className="rounded-lg border border-slate-200 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              Demo Aday Girişi
            </button>
            <button
              type="button"
              onClick={() => demoLogin("isveren@teknopark.com", "Sifre123!")}
              className="rounded-lg border border-slate-200 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              Demo İşveren Girişi
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
