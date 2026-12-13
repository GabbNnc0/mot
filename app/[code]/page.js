"use client";
import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { supabase } from "../../lib/supabase";
import { api } from "../../lib/api";

const Shell = ({ children }) => <main className="max-w-md mx-auto min-h-dvh flex flex-col gap-4 p-4 justify-center">{children}</main>;

export default function Room() {
  const code = String(useParams().code).toUpperCase();
  const [g, setG] = useState(null), [auth, setAuth] = useState(null), [online, setOnline] = useState([]), [now, setNow] = useState(Date.now());
  const [word, setWord] = useState(""), [err, setErr] = useState(""), [name, setName] = useState(""), [busy, setBusy] = useState(false), [copied, setCopied] = useState(false);

  useEffect(() => {
    setName(localStorage.getItem("cdm:name") || "");
    const s = localStorage.getItem("cdm:" + code);
    if (s) setAuth(JSON.parse(s));
    const t = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(t);
  }, [code]);

  useEffect(() => {
    const load = async () => { const { data } = await supabase.from("games").select("*").eq("code", code).maybeSingle(); setG(data ?? false); };
    load();
    const ch = supabase.channel("room-" + code, { config: { presence: { key: Math.random().toString(36).slice(2) } } })
      .on("postgres_changes", { event: "*", schema: "public", table: "games", filter: `code=eq.${code}` }, (p) => setG(p.new))
      .on("presence", { event: "sync" }, () => setOnline(Object.values(ch.presenceState()).flat().map((x) => x.slot)))
      .subscribe((st) => { if (st === "SUBSCRIBED") { load(); ch.track({ slot: auth ? auth.slot : -1 }); } });
    const vis = () => document.visibilityState === "visible" && load(); // reprise après mise en veille
    document.addEventListener("visibilitychange", vis);
    return () => { document.removeEventListener("visibilitychange", vis); supabase.removeChannel(ch); };
  }, [code, auth?.slot]);

  const playing = g && g.status === "playing";
  const left = playing ? Math.max(0, Math.ceil((new Date(g.deadline) - now) / 1000)) : 0;
  useEffect(() => { if (playing && left === 0) api({ action: "timeout", code }); }, [Math.floor(now / 2000), g?.version]);

  const join = async () => {
    const r = await api({ action: "join", code, name });
    if (!r.ok) return setErr(r.error);
    const a = { token: r.token, slot: r.slot };
    localStorage.setItem("cdm:" + code, JSON.stringify(a)); localStorage.setItem("cdm:name", name);
    setAuth(a); setErr("");
  };
  const send = async (e) => {
    e.preventDefault();
    if (busy || !word.trim()) return;
    setBusy(true); setErr("");
    const r = await api({ action: "move", code, token: auth.token, word });
    setBusy(false);
    r.ok ? setWord("") : setErr(r.error);
  };

  if (g === null) return <Shell><p className="text-center">Chargement…</p></Shell>;
  if (g === false) return <Shell><p className="text-center">Partie introuvable. Vérifie le code.</p></Shell>;
  if (!auth && g.status === "waiting")
    return (
      <Shell>
        <h1 className="text-3xl font-black text-center">{g.names[0]} t'invite à jouer</h1>
        <input className="rounded-2xl bg-white/5 border border-white/10 px-4 py-3 text-lg outline-none" placeholder="Ton pseudo" maxLength={16} value={name} onChange={(e) => setName(e.target.value)} />
        <button disabled={!name.trim()} onClick={join} className="rounded-2xl bg-indigo-500 py-3 font-bold disabled:opacity-40">Rejoindre la partie</button>
        {err && <p className="text-rose-300 text-center">{err}</p>}
      </Shell>
    );
  if (!auth) return <Shell><p className="text-center">Cette partie est déjà complète.</p></Shell>;

  const last = g.words.at(-1), letter = last ? last.n.slice(-1).toUpperCase() : null;
  const mine = playing && g.turn === auth.slot;
  const link = location.href;

  return (
    <main className="max-w-md mx-auto min-h-dvh flex flex-col gap-4 p-4">
      <h1 className="text-center font-black tracking-tight text-xl">CHAÎNE DE MOTS</h1>
      <div className="grid grid-cols-2 gap-3">
        {[0, 1].map((i) => (
          <div key={i} className={"rounded-2xl p-3 border transition " + (playing && g.turn === i ? "border-indigo-400 bg-indigo-500/20 shadow-lg shadow-indigo-500/20" : "border-white/10 bg-white/5")}>
            <div className="flex items-center gap-2 text-sm">
              <span className={"size-2 rounded-full " + (online.includes(i) ? "bg-emerald-400" : "bg-rose-400")} />
              <span className="truncate">{g.names[i] ?? "En attente…"}{auth.slot === i && " (toi)"}</span>
            </div>
            <div className="text-4xl font-black mt-1">{g.scores[i]}<span className="text-sm text-white/40"> / 20</span></div>
          </div>
        ))}
      </div>

      {g.status === "waiting" ? (
        <div className="rounded-2xl bg-white/5 p-5 text-center flex flex-col gap-3">
          <p>Partage ce lien avec ton adversaire :</p>
          <p className="text-4xl font-black tracking-[.3em]">{code}</p>
          <button onClick={() => { navigator.clipboard.writeText(link); setCopied(true); }} className="rounded-xl bg-indigo-500 py-2 font-bold">{copied ? "Lien copié ✓" : "Copier le lien d'invitation"}</button>
        </div>
      ) : (
        <>
          <div className="text-center py-4">
            <div key={last?.n} className="pop text-5xl font-black break-all">{last ? last.w : "À toi de lancer !"}</div>
            <div className="mt-3 text-white/60">{letter ? "Le prochain mot commence par" : "Choisis n'importe quel mot"}</div>
            {letter && <div key={letter + g.version} className="pop inline-block mt-1 rounded-2xl bg-amber-400 text-slate-900 text-6xl font-black px-6 py-2">{letter}</div>}
          </div>
          <div className="h-2 rounded bg-white/10 overflow-hidden"><div className={"h-full transition-all duration-300 " + (left <= 8 ? "bg-rose-400" : "bg-indigo-400")} style={{ width: (left / 30) * 100 + "%" }} /></div>
          <p className="text-center text-sm text-white/70">{g.notice || (mine ? "À toi de jouer" : `Tour de ${g.names[g.turn]}`)} · {left} s</p>
          <form onSubmit={send} className="flex gap-2">
            <input value={word} onChange={(e) => setWord(e.target.value)} disabled={!mine} autoFocus autoComplete="off" autoCapitalize="none" placeholder={mine ? "Ton mot…" : "Patiente…"} className="flex-1 min-w-0 rounded-2xl bg-white/5 border border-white/10 px-4 py-3 text-lg outline-none focus:border-indigo-400 disabled:opacity-40" />
            <button disabled={!mine || busy} className="rounded-2xl bg-indigo-500 px-5 font-bold disabled:opacity-40 active:scale-95 transition">VALIDER</button>
          </form>
          {err && <p className="text-rose-300 text-center text-sm">{err}</p>}
        </>
      )}

      {g.words.length > 0 && (
        <div className="flex flex-wrap gap-2 pb-6">
          {[...g.words].reverse().map((w, i) => (
            <span key={i} className={"rounded-full px-3 py-1 text-sm " + (w.p === 0 ? "bg-indigo-500/25" : "bg-fuchsia-500/25")}>{w.w}</span>
          ))}
        </div>
      )}

      {g.status === "finished" && (
        <div className="fixed inset-0 bg-slate-950/90 flex flex-col items-center justify-center gap-5 p-6 text-center">
          <div className="pop text-7xl">🏆</div>
          <div className="pop text-4xl font-black">{g.names[g.winner]} gagne !</div>
          <div className="text-xl text-white/70">{g.scores[0]} – {g.scores[1]}</div>
          <button onClick={() => api({ action: "rematch", code, token: auth.token })} className="rounded-2xl bg-indigo-500 px-8 py-3 text-lg font-bold">Rejouer</button>
        </div>
      )}
    </main>
  );
}
