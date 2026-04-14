function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "content-type": "application/json; charset=utf-8",
      "cache-control": "no-store",
    },
  });
}

function sanitizePlayerName(name) {
  return String(name || "")
    .trim()
    .replace(/\s+/g, " ")
    .replace(/[^a-zA-Z0-9 _-]/g, "")
    .slice(0, 20);
}

export async function onRequestPost(context) {
  const { env, request } = context;
  if (!env.DB) {
    return json({ error: "D1 binding `DB` manquant." }, 500);
  }

  let body;
  try {
    body = await request.json();
  } catch (_) {
    return json({ error: "Payload JSON invalide." }, 400);
  }

  const playerName = sanitizePlayerName(body?.playerName);
  const score = Math.max(0, Number(body?.score) || 0);
  const wave = Math.max(0, Number(body?.wave) || 0);
  const turns = Math.max(0, Number(body?.turns) || 0);
  const kills = Math.max(0, Number(body?.kills) || 0);
  const damageDealt = Math.max(0, Number(body?.damageDealt) || 0);
  const damageTaken = Math.max(0, Number(body?.damageTaken) || 0);
  const heroes = Array.isArray(body?.heroes) ? body.heroes.slice(0, 8).map((item) => String(item || "").slice(0, 32)) : [];
  const breakdown = Array.isArray(body?.breakdown) ? body.breakdown.slice(0, 8) : [];
  const buildVersion = String(body?.buildVersion || "dev").slice(0, 64);
  const scoreVersion = String(body?.scoreVersion || "v1").slice(0, 32);

  if (!playerName) return json({ error: "Pseudo requis." }, 400);
  if (wave <= 0) return json({ error: "Score invalide: vague manquante." }, 400);

  await env.DB.prepare(`
    INSERT INTO scores (
      player_name,
      score,
      wave,
      turns,
      kills,
      damage_dealt,
      damage_taken,
      heroes_json,
      breakdown_json,
      build_version,
      score_version
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).bind(
    playerName,
    score,
    wave,
    turns,
    kills,
    damageDealt,
    damageTaken,
    JSON.stringify(heroes),
    JSON.stringify(breakdown),
    buildVersion,
    scoreVersion,
  ).run();

  return json({ ok: true, created: true });
}
