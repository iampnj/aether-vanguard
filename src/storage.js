const STORAGE_KEY = 'aether_vanguard_save_v1';

const DEFAULT_STATE = {
  settings: {
    autoFire: true,
    mouseSteer: false,
    reducedMotion: false,
    muted: false,
    shipId: 'vanguard',
    callsign: 'VANGUARD',
  },
  leaderboard: [],
};

export function loadSaveData() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return structuredClone(DEFAULT_STATE);
    const parsed = JSON.parse(raw);
    return {
      settings: {
        ...DEFAULT_STATE.settings,
        ...(parsed.settings ?? {}),
      },
      leaderboard: Array.isArray(parsed.leaderboard) ? parsed.leaderboard.slice(0, 8) : [],
    };
  } catch {
    return structuredClone(DEFAULT_STATE);
  }
}

export function saveSettings(partialSettings) {
  const data = loadSaveData();
  const next = {
    ...data,
    settings: {
      ...data.settings,
      ...partialSettings,
    },
  };
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch {
    // Ignore storage quota errors in restricted browsing modes
  }
  return next;
}

export function recordRunScore(entry) {
  const data = loadSaveData();
  const cleanCallsign = String(entry.callsign || 'VANGUARD')
    .trim()
    .slice(0, 16)
    .toUpperCase() || 'VANGUARD';

  const normalized = {
    callsign: cleanCallsign,
    score: Math.max(0, Math.floor(entry.score || 0)),
    wave: Math.max(1, Math.floor(entry.wave || 1)),
    shipName: String(entry.shipName || 'Vanguard Mk.IV'),
    recordedAt: new Date().toISOString(),
  };

  const nextBoard = [...data.leaderboard, normalized]
    .toSorted((a, b) => b.score - a.score || b.wave - a.wave)
    .slice(0, 5);

  const next = {
    settings: {
      ...data.settings,
      callsign: cleanCallsign,
    },
    leaderboard: nextBoard,
  };

  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch {
    // Ignore storage quota errors
  }

  return next;
}
