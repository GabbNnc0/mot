import { NextResponse } from "next/server";
import { randomBytes } from "crypto";
import { admin } from "../../../lib/supabaseServer";
import { norm, dico, isFormat } from "../../../lib/words";

const TURN_MS = 30000, GOAL = 20;
const j = (d, s = 200) => NextResponse.json(d, { status: s });
const ABC = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const newCode = () => Array.from({ length: 5 }, () => ABC[randomBytes(1)[0] % 32]).join("");
const dl = () => new Date(Date.now() + TURN_MS).toISOString();

export async function POST(req) {
  const b = await req.json().catch(() => ({}));
  const db = admin();
  const name = String(b.name || "").trim().slice(0, 16);

  if (b.action === "create") {
    if (!name) return j({ error: "Choisis un pseudo." }, 400);
    const code = newCode(), token = randomBytes(16).toString("hex");
    const { error } = await db.from("games").insert({ code, names: [name, null], scores: [0, 0] });
    if (error) return j({ error: "Création impossible, réessaie." }, 500);
    await db.from("secrets").insert({ code, tokens: [token, null] });
    return j({ code, token, slot: 0 });
  }

  const code = String(b.code || "").toUpperCase();
  const { data: g } = await db.from("games").select("*").eq("code", code).maybeSingle();
  const { data: s } = await db.from("secrets").select("tokens").eq("code", code).maybeSingle();
  if (!g || !s) return j({ error: "Partie introuvable." }, 404);
  const slot = b.token ? s.tokens.indexOf(b.token) : -1;

  // Le temps est écoulé : le joueur perd son tour (idempotent grâce à la version)
  const expired = g.status === "playing" && Date.now() >= new Date(g.deadline).getTime();
  const timeout = async () => {
    const { data } = await db.from("games").update({
      turn: 1 - g.turn, deadline: dl(), version: g.version + 1, notice: `${g.names[g.turn]} a perdu son tour.`,
    }).eq("code", code).eq("version", g.version).select("code");
    return !!data?.length;
  };

  if (b.action === "timeout") {
    if (expired) await timeout();
    return j({ ok: true });
  }

  if (b.action === "join") {
    if (slot >= 0) return j({ code, token: b.token, slot });
    if (!name) return j({ error: "Choisis un pseudo." }, 400);
    const { data } = await db.from("games").update({
      names: [g.names[0], name], status: "playing", turn: 0, deadline: dl(),
      version: g.version + 1, notice: `${name} a rejoint la partie.`,
    }).eq("code", code).eq("status", "waiting").select("code");
    if (!data?.length) return j({ error: "Cette partie est déjà complète." }, 409);
    const token = randomBytes(16).toString("hex");
    await db.from("secrets").update({ tokens: [s.tokens[0], token] }).eq("code", code);
    return j({ code, token, slot: 1 });
  }

  if (slot < 0) return j({ error: "Accès refusé." }, 403);

  if (b.action === "rematch") {
    const { data } = await db.from("games").update({
      status: "playing", words: [], scores: [0, 0], turn: 1 - (g.winner ?? 1), winner: null,
      deadline: dl(), version: g.version + 1, notice: "Nouvelle partie !",
    }).eq("code", code).eq("status", "finished").select("code");
    return j({ ok: !!data?.length });
  }

  if (b.action === "move") {
    if (g.status !== "playing") return j({ error: "La partie n'est pas en cours." }, 409);
    if (expired) { await timeout(); return j({ error: "Temps écoulé : tour perdu." }, 409); }
    if (g.turn !== slot) return j({ error: "Ce n'est pas ton tour." }, 409);
    const raw = String(b.word || "").trim().slice(0, 40);
    if (!isFormat(raw)) return j({ error: "Utilise uniquement des lettres." }, 400);
    const n = norm(raw), last = g.words.at(-1)?.n.slice(-1);
    if (last && n[0] !== last) return j({ error: `Le mot doit commencer par ${last.toUpperCase()}.` }, 400);
    if (g.words.some((x) => x.n === n)) return j({ error: "Mot déjà utilisé." }, 400);
    if (!dico().has(n)) return j({ error: "Mot inconnu du dictionnaire." }, 400);
    const scores = [...g.scores];
    scores[slot] += 1 + (n.length >= 8 ? 2 : 0);
    const won = scores[slot] >= GOAL;
    const { data } = await db.from("games").update({
      words: [...g.words, { w: raw.toUpperCase(), n, p: slot }], scores, turn: 1 - slot, deadline: dl(),
      status: won ? "finished" : "playing", winner: won ? slot : null, version: g.version + 1, notice: null,
    }).eq("code", code).eq("version", g.version).select("code");
    if (!data?.length) return j({ error: "Coup déjà traité, réessaie." }, 409);
    return j({ ok: true });
  }
  return j({ error: "Action inconnue." }, 400);
}
