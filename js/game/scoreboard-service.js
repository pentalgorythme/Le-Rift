(function attachPentaScoreboard(global) {
  const PLAYER_NAME_KEY = "penta_scoreboard_player_name";
  const DEFAULT_API_BASE = "/api";

  function getApiBase() {
    return global.PENTA_SCORE_API_BASE || DEFAULT_API_BASE;
  }

  function sanitizePlayerName(name) {
    return String(name || "")
      .trim()
      .replace(/\s+/g, " ")
      .replace(/[^a-zA-Z0-9 _-]/g, "")
      .slice(0, 20);
  }

  function getSavedPlayerName() {
    try {
      return sanitizePlayerName(global.localStorage?.getItem?.(PLAYER_NAME_KEY) || "");
    } catch (_) {
      return "";
    }
  }

  function setSavedPlayerName(name) {
    const sanitized = sanitizePlayerName(name);
    try {
      if (sanitized) global.localStorage?.setItem?.(PLAYER_NAME_KEY, sanitized);
    } catch (_) {}
    return sanitized;
  }

  function computeRunScore({ waveNumber = 0, totalTurns = 0, totalKills = 0, rows = [] }) {
    const damageDealt = rows.reduce((sum, row) => sum + (row.damageDealt || 0), 0);
    return Math.max(0, (waveNumber * 1000) + (totalKills * 50) + damageDealt - (totalTurns * 15));
  }

  function buildRunPayload({ waveNumber = 0, totalTurns = 0, totalKills = 0, rows = [] }) {
    return {
      score: computeRunScore({ waveNumber, totalTurns, totalKills, rows }),
      wave: waveNumber,
      turns: totalTurns,
      kills: totalKills,
      damageDealt: rows.reduce((sum, row) => sum + (row.damageDealt || 0), 0),
      damageTaken: rows.reduce((sum, row) => sum + (row.damageTaken || 0), 0),
      heroes: rows.map((row) => row.role).filter(Boolean),
      breakdown: rows.map((row) => ({
        role: row.role,
        damageDealt: row.damageDealt || 0,
        damageTaken: row.damageTaken || 0,
        kills: row.kills || 0,
      })),
      buildVersion: global.ASSET_VERSION || "dev",
      scoreVersion: "v1",
    };
  }

  async function fetchLeaderboard(limit = 10) {
    const response = await fetch(`${getApiBase()}/leaderboard?limit=${Math.max(1, Math.min(20, limit))}`, {
      headers: { Accept: "application/json" },
    });
    if (!response.ok) throw new Error(`Leaderboard unavailable (${response.status})`);
    return response.json();
  }

  async function submitRunScore(runPayload, playerName) {
    const sanitizedName = setSavedPlayerName(playerName);
    if (!sanitizedName) throw new Error("Pseudo requis");
    const response = await fetch(`${getApiBase()}/score`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json",
      },
      body: JSON.stringify({
        playerName: sanitizedName,
        ...runPayload,
      }),
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
      throw new Error(data?.error || `Submit failed (${response.status})`);
    }
    return data;
  }

  global.PentaScoreboard = {
    buildRunPayload,
    computeRunScore,
    fetchLeaderboard,
    getSavedPlayerName,
    sanitizePlayerName,
    setSavedPlayerName,
    submitRunScore,
  };
})(window);
