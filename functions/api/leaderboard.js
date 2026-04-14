function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "content-type": "application/json; charset=utf-8",
      "cache-control": "no-store",
    },
  });
}

export async function onRequestGet(context) {
  const { env, request } = context;
  if (!env.DB) {
    return json({ error: "D1 binding `DB` manquant." }, 500);
  }

  const url = new URL(request.url);
  const limit = Math.max(1, Math.min(20, Number(url.searchParams.get("limit")) || 10));
  const result = await env.DB.prepare(`
    SELECT
      player_name,
      score,
      wave,
      turns,
      kills,
      heroes_json,
      created_at
    FROM scores
    ORDER BY score DESC, wave DESC, created_at ASC
    LIMIT ?
  `).bind(limit).all();

  const entries = (result.results || []).map((row) => ({
    playerName: row.player_name,
    score: row.score,
    wave: row.wave,
    turns: row.turns,
    kills: row.kills,
    heroes: JSON.parse(row.heroes_json || "[]"),
    createdAt: row.created_at,
  }));

  return json({ entries });
}
