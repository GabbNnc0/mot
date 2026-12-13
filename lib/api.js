export const api = (b) =>
  fetch("/api/game", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(b) })
    .then(async (r) => ({ ok: r.ok, ...(await r.json().catch(() => ({ error: "Erreur réseau." }))) }))
    .catch(() => ({ ok: false, error: "Connexion perdue." }));
