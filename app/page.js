"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { api } from "../lib/api";

export default function Home() {
  const r = useRouter();
  const [name, setName] = useState(""), [code, setCode] = useState(""), [err, setErr] = useState(""), [busy, setBusy] = useState(false);
  useEffect(() => setName(localStorage.getItem("cdm:name") || ""), []);
  const create = async () => {
    setBusy(true); setErr("");
    const res = await api({ action: "create", name });
    setBusy(false);
    if (!res.ok) return setErr(res.error);
    localStorage.setItem("cdm:name", name);
    localStorage.setItem("cdm:" + res.code, JSON.stringify({ token: res.token, slot: 0 }));
    r.push("/" + res.code);
  };
  const inp = "w-full rounded-2xl bg-white/5 border border-white/10 px-4 py-3 text-lg outline-none focus:border-indigo-400";
  return (
    <main className="max-w-md mx-auto min-h-dvh flex flex-col justify-center gap-6 p-6">
      <h1 className="text-5xl font-black tracking-tight text-center">CHAÎNE<br />DE MOTS</h1>
      <p className="text-center text-indigo-200/70">Chaque mot commence par la dernière lettre du précédent. À deux, en direct.</p>
      <input className={inp} placeholder="Ton pseudo" maxLength={16} value={name} onChange={(e) => setName(e.target.value)} />
      <button disabled={!name.trim() || busy} onClick={create} className="rounded-2xl bg-indigo-500 py-3 text-lg font-bold disabled:opacity-40 active:scale-95 transition">Créer une partie privée</button>
      <div className="flex gap-2">
        <input className={inp + " uppercase tracking-widest"} placeholder="Code du salon" maxLength={5} value={code} onChange={(e) => setCode(e.target.value)} />
        <button disabled={code.length < 5} onClick={() => r.push("/" + code.toUpperCase())} className="rounded-2xl bg-white/10 px-5 font-bold disabled:opacity-40">Rejoindre</button>
      </div>
      {err && <p className="text-rose-300 text-center">{err}</p>}
    </main>
  );
}
