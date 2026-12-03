import { SHIP_CLASSES } from './constants.js';
import { SoundEngine } from './audio.js';
import { GameRenderer } from './renderer.js';
import { SpaceGame } from './game.js';
import { loadSaveData, recordRunScore, saveSettings } from './storage.js';

const canvas = document.getElementById('game-canvas');
const gameShell = document.getElementById('game-shell');
const liveAnnouncer = document.getElementById('live-announcer');

const hud = document.getElementById('hud');
const hudHullText = document.getElementById('hud-hull-text');
const hudHullBar = document.getElementById('hud-hull-bar');
const hudShieldText = document.getElementById('hud-shield-text');
const hudShieldBar = document.getElementById('hud-shield-bar');
const hudDashBar = document.getElementById('hud-dash-bar');
const hudEmpBar = document.getElementById('hud-emp-bar');
const pillDash = document.getElementById('pill-dash');
const pillEmp = document.getElementById('pill-emp');
const hudWave = document.getElementById('hud-wave');
const hudScore = document.getElementById('hud-score');
const hudCombo = document.getElementById('hud-combo');
const hudComboChip = document.getElementById('hud-combo-chip');

const bossHud = document.getElementById('boss-hud');
const bossName = document.getElementById('boss-name');
const bossHpBar = document.getElementById('boss-hp-bar');

const waveBanner = document.getElementById('wave-banner');
const waveBannerKicker = document.getElementById('wave-banner-kicker');
const waveBannerTitle = document.getElementById('wave-banner-title');

const launchScreen = document.getElementById('launch-screen');
const shipGrid = document.getElementById('ship-grid');
const leaderboardList = document.getElementById('leaderboard-list');
const bestSummary = document.getElementById('best-summary');

const optAutofire = document.getElementById('opt-autofire');
const optMouseSteer = document.getElementById('opt-mouse-steer');
const optReducedMotion = document.getElementById('opt-reduced-motion');
const pauseAutofire = document.getElementById('pause-autofire');
const pauseMouseSteer = document.getElementById('pause-mouse-steer');
const pauseReducedMotion = document.getElementById('pause-reduced-motion');

const btnLaunch = document.getElementById('btn-launch');
const btnBriefing = document.getElementById('btn-briefing');
const btnLaunchMute = document.getElementById('btn-launch-mute');
const btnAutofire = document.getElementById('btn-autofire');
const btnMute = document.getElementById('btn-mute');
const btnPause = document.getElementById('btn-pause');

const upgradeDialog = document.getElementById('upgrade-dialog');
const upgradeCardsContainer = document.getElementById('upgrade-cards');
const pauseDialog = document.getElementById('pause-dialog');
const pauseStats = document.getElementById('pause-stats');
const briefingDialog = document.getElementById('briefing-dialog');
const gameoverDialog = document.getElementById('gameover-dialog');
const gameoverStats = document.getElementById('gameover-stats');
const pilotCallsignInput = document.getElementById('pilot-callsign');

const touchControls = document.getElementById('touch-controls');
const touchStickZone = document.getElementById('touch-stick-zone');
const stickKnob = document.getElementById('stick-knob');
const touchDashBtn = document.getElementById('touch-dash');
const touchEmpBtn = document.getElementById('touch-emp');

const sound = new SoundEngine();
const renderer = new GameRenderer(canvas);

let saveData = loadSaveData();
const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
if (prefersReducedMotion && !localStorage.getItem('aether_vanguard_save_v1')) {
  saveData = saveSettings({ reducedMotion: true });
}

let selectedShipId = saveData.settings.shipId;
let pendingRunSummary = null;
let currentUpgradeChoices = [];
let waveBannerTimer = null;
let announceTimer = null;
let lastFrameTime = performance.now();

function clearInputState() {
  game.input.up = false;
  game.input.down = false;
  game.input.left = false;
  game.input.right = false;
  game.input.fire = false;
  game.input.stickX = 0;
  game.input.stickY = 0;
}

function announce(text) {
  window.clearTimeout(announceTimer);
  announceTimer = window.setTimeout(() => {
    liveAnnouncer.textContent = text;
  }, 80);
}

const game = new SpaceGame(renderer, sound, {
  onHudUpdate(stats) {
    hudHullText.textContent = `${stats.hull} / ${stats.maxHull}`;
    hudHullBar.max = stats.maxHull;
    hudHullBar.value = stats.hull;

    hudShieldText.textContent = `${stats.shield} / ${stats.maxShield}`;
    hudShieldBar.max = stats.maxShield;
    hudShieldBar.value = stats.shield;

    hudDashBar.value = stats.dashReadyPct;
    pillDash.classList.toggle('is-ready', stats.dashReadyPct >= 100);

    hudEmpBar.value = stats.empCharge;
    pillEmp.classList.toggle('is-ready', stats.empCharge >= 100);

    hudWave.textContent = String(stats.wave);
    hudScore.textContent = stats.score.toLocaleString();
    hudCombo.textContent = `x${stats.combo}`;
    hudComboChip.classList.toggle('is-hot', stats.combo >= 3);
  },

  onBossUpdate(boss) {
    if (!boss) {
      bossHud.hidden = true;
      return;
    }
    bossHud.hidden = false;
    bossName.textContent = boss.name;
    bossHpBar.max = boss.maxHp;
    bossHpBar.value = Math.max(0, boss.hp);
  },

  onWaveBanner(kicker, title) {
    waveBannerKicker.textContent = kicker;
    waveBannerTitle.textContent = title;
    waveBanner.hidden = false;
    window.clearTimeout(waveBannerTimer);
    waveBannerTimer = window.setTimeout(() => {
      waveBanner.hidden = true;
    }, 1900);
  },

  onUpgradePrompt(choices) {
    clearInputState();
    currentUpgradeChoices = choices;
    const cards = choices.map((upg, index) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'upgrade-card';
      btn.dataset.index = String(index);

      const tier = document.createElement('span');
      tier.className = 'upgrade-tier';
      tier.textContent = `[${index + 1}] ${upg.tag}`;

      const name = document.createElement('strong');
      name.className = 'upgrade-name';
      name.textContent = upg.name;

      const desc = document.createElement('span');
      desc.className = 'upgrade-desc';
      desc.textContent = upg.description;

      btn.append(tier, name, desc);
      btn.addEventListener('click', () => chooseUpgrade(index));
      return btn;
    });

    upgradeCardsContainer.replaceChildren(...cards);
    if (!upgradeDialog.open) {
      upgradeDialog.showModal();
    }
    cards[0]?.focus();
  },

  onGameOver(summary) {
    clearInputState();
    pendingRunSummary = summary;
    bossHud.hidden = true;
    renderSummaryGrid(gameoverStats, [
      { label: 'SCORE', value: summary.score.toLocaleString() },
      { label: 'WAVE REACHED', value: String(summary.wave) },
      { label: 'HOSTILES', value: String(summary.kills) },
      { label: 'MAX COMBO', value: `x${summary.maxCombo}` },
    ]);
    pilotCallsignInput.value = saveData.settings.callsign || 'VANGUARD';
    if (!gameoverDialog.open) {
      gameoverDialog.showModal();
    }
  },

  onAnnounce(msg) {
    announce(msg);
  },
});

function chooseUpgrade(index) {
  const chosen = currentUpgradeChoices[index];
  if (!chosen) return;
  currentUpgradeChoices = [];
  if (upgradeDialog.open) {
    upgradeDialog.close('selected');
  }
  sound.playPickup(true);
  game.applyUpgrade(chosen);
}

function renderSummaryGrid(container, items) {
  const nodes = items.map((item) => {
    const box = document.createElement('div');
    box.className = 'summary-box';
    const lbl = document.createElement('span');
    lbl.className = 'summary-label';
    lbl.textContent = item.label;
    const val = document.createElement('strong');
    val.className = 'summary-val';
    val.textContent = item.value;
    box.append(lbl, val);
    return box;
  });
  container.replaceChildren(...nodes);
}

function renderShipSelector() {
  const cards = SHIP_CLASSES.map((ship) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'ship-card';
    btn.setAttribute('role', 'radio');
    btn.setAttribute('aria-checked', String(ship.id === selectedShipId));
    btn.dataset.shipId = ship.id;

    const head = document.createElement('div');
    head.className = 'ship-card-head';

    const title = document.createElement('strong');
    title.className = 'ship-name';
    title.textContent = ship.name;

    const role = document.createElement('span');
    role.className = 'ship-role';
    role.textContent = ship.role;

    head.append(title, role);

    const desc = document.createElement('p');
    desc.className = 'ship-desc';
    desc.textContent = ship.description;

    const stats = document.createElement('div');
    stats.className = 'ship-stats';
    for (const st of ship.statsLabel) {
      const span = document.createElement('span');
      span.textContent = st;
      stats.append(span);
    }

    btn.append(head, desc, stats);
    btn.addEventListener('click', () => {
      selectedShipId = ship.id;
      saveData = saveSettings({ shipId: selectedShipId });
      renderShipSelector();
    });
    return btn;
  });
  shipGrid.replaceChildren(...cards);
}

function renderLeaderboard() {
  const entries = saveData.leaderboard;
  if (!entries.length) {
    bestSummary.textContent = 'No sorties logged yet';
    const empty = document.createElement('li');
    empty.className = 'leaderboard-item';
    empty.textContent = 'Launch a mission to record your first high score.';
    leaderboardList.replaceChildren(empty);
    return;
  }

  bestSummary.textContent = `Top Score: ${entries[0].score.toLocaleString()} (Wave ${entries[0].wave})`;
  const items = entries.map((entry, idx) => {
    const li = document.createElement('li');
    li.className = 'leaderboard-item';
    const left = document.createElement('span');
    left.textContent = `#${idx + 1} ${entry.callsign} · W${entry.wave}`;
    const right = document.createElement('strong');
    right.textContent = entry.score.toLocaleString();
    li.append(left, right);
    return li;
  });
  leaderboardList.replaceChildren(...items);
}

function applySettingsToUi() {
  const { autoFire, mouseSteer, reducedMotion, muted } = saveData.settings;
  game.autoFire = autoFire;
  game.mouseSteer = mouseSteer;
  game.reducedMotion = reducedMotion;
  sound.setMuted(muted);

  optAutofire.checked = autoFire;
  pauseAutofire.checked = autoFire;
  optMouseSteer.checked = mouseSteer;
  pauseMouseSteer.checked = mouseSteer;
  optReducedMotion.checked = reducedMotion;
  pauseReducedMotion.checked = reducedMotion;

  btnAutofire.textContent = `Auto-Fire: ${autoFire ? 'ON' : 'OFF'}`;
  btnAutofire.setAttribute('aria-pressed', String(autoFire));

  btnMute.textContent = muted ? 'Sound: OFF' : 'Sound: ON';
  btnMute.setAttribute('aria-pressed', String(muted));
  btnLaunchMute.textContent = muted ? 'Audio: OFF' : 'Audio: ON';
  btnLaunchMute.setAttribute('aria-pressed', String(muted));
}

function updateTouchVisibility() {
  const coarse = window.matchMedia('(pointer: coarse)').matches || navigator.maxTouchPoints > 0;
  touchControls.hidden = !(coarse && (game.mode === 'playing' || game.mode === 'paused'));
}

function launchMission() {
  sound.unlock();
  launchScreen.hidden = true;
  hud.hidden = false;
  bossHud.hidden = true;
  game.startNewRun(selectedShipId);
  updateTouchVisibility();
}

function returnToHangar() {
  game.mode = 'title';
  hud.hidden = true;
  bossHud.hidden = true;
  waveBanner.hidden = true;
  launchScreen.hidden = false;
  updateTouchVisibility();
  renderLeaderboard();
  btnLaunch.focus();
}

function openPauseModal() {
  if (game.mode !== 'playing') return;
  clearInputState();
  game.setPaused(true);
  renderSummaryGrid(pauseStats, [
    { label: 'SCORE', value: game.score.toLocaleString() },
    { label: 'WAVE', value: String(game.wave) },
    { label: 'HULL', value: `${Math.ceil(game.player.hull)} / ${game.player.maxHull}` },
    { label: 'HOSTILES', value: String(game.kills) },
  ]);
  if (!pauseDialog.open) {
    pauseDialog.showModal();
  }
}

// Fallback for browsers lacking HTMLDialogElement closedby="any"
if (!('closedBy' in HTMLDialogElement.prototype)) {
  const outside = (e, dialog) => {
    const r = dialog.getBoundingClientRect();
    return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
  };
  for (const dialog of document.querySelectorAll('dialog[closedby="any"]')) {
    let pressedOutside = false;
    dialog.addEventListener('pointerdown', (e) => {
      pressedOutside = outside(e, dialog);
    });
    dialog.addEventListener('pointerup', (e) => {
      if (pressedOutside && outside(e, dialog)) dialog.close();
    });
  }
}

// Reset returnValue on close for every dialog
pauseDialog.addEventListener('close', () => {
  const choice = pauseDialog.returnValue;
  pauseDialog.returnValue = '';
  if (choice === 'restart') {
    launchMission();
  } else if (choice === 'hangar') {
    returnToHangar();
  } else {
    game.setPaused(false);
  }
});

briefingDialog.addEventListener('close', () => {
  briefingDialog.returnValue = '';
});

upgradeDialog.addEventListener('cancel', (e) => {
  e.preventDefault();
});

upgradeDialog.addEventListener('close', () => {
  upgradeDialog.returnValue = '';
});

gameoverDialog.addEventListener('cancel', (e) => {
  e.preventDefault();
});

gameoverDialog.addEventListener('close', () => {
  const choice = gameoverDialog.returnValue;
  gameoverDialog.returnValue = '';
  if (pendingRunSummary) {
    saveData = recordRunScore({
      ...pendingRunSummary,
      callsign: pilotCallsignInput.value,
    });
    pendingRunSummary = null;
    renderLeaderboard();
  }
  if (choice === 'retry') {
    launchMission();
  } else {
    returnToHangar();
  }
});

// UI Buttons & Settings Bindings
btnLaunch.addEventListener('click', launchMission);
btnBriefing.addEventListener('click', () => briefingDialog.showModal());
btnPause.addEventListener('click', openPauseModal);

function toggleMute() {
  sound.unlock();
  saveData = saveSettings({ muted: !saveData.settings.muted });
  applySettingsToUi();
}

btnMute.addEventListener('click', toggleMute);
btnLaunchMute.addEventListener('click', toggleMute);

btnAutofire.addEventListener('click', () => {
  saveData = saveSettings({ autoFire: !saveData.settings.autoFire });
  applySettingsToUi();
});

for (const el of [optAutofire, pauseAutofire]) {
  el.addEventListener('change', (e) => {
    saveData = saveSettings({ autoFire: e.target.checked });
    applySettingsToUi();
  });
}

for (const el of [optMouseSteer, pauseMouseSteer]) {
  el.addEventListener('change', (e) => {
    saveData = saveSettings({ mouseSteer: e.target.checked });
    applySettingsToUi();
  });
}

for (const el of [optReducedMotion, pauseReducedMotion]) {
  el.addEventListener('change', (e) => {
    saveData = saveSettings({ reducedMotion: e.target.checked });
    applySettingsToUi();
  });
}

// Keyboard Controls
window.addEventListener('keydown', (e) => {
  if (upgradeDialog.open) {
    if (e.key === '1' || e.key === '2' || e.key === '3') {
      chooseUpgrade(Number(e.key) - 1);
    }
    return;
  }

  if (pauseDialog.open || briefingDialog.open || gameoverDialog.open) {
    return;
  }

  if (e.code === 'KeyW' || e.code === 'ArrowUp') game.input.up = true;
  if (e.code === 'KeyS' || e.code === 'ArrowDown') game.input.down = true;
  if (e.code === 'KeyA' || e.code === 'ArrowLeft') game.input.left = true;
  if (e.code === 'KeyD' || e.code === 'ArrowRight') game.input.right = true;

  if (e.code === 'Space' && game.mode === 'playing') {
    e.preventDefault();
    game.input.fire = true;
  }

  if ((e.code === 'ShiftLeft' || e.code === 'ShiftRight') && game.mode === 'playing') {
    game.triggerDash();
  }

  if ((e.code === 'KeyE' || e.code === 'KeyQ') && game.mode === 'playing') {
    game.triggerEmp();
  }

  if ((e.code === 'KeyP' || e.code === 'Escape') && game.mode === 'playing') {
    e.preventDefault();
    openPauseModal();
  }
});

window.addEventListener('keyup', (e) => {
  if (e.code === 'KeyW' || e.code === 'ArrowUp') game.input.up = false;
  if (e.code === 'KeyS' || e.code === 'ArrowDown') game.input.down = false;
  if (e.code === 'KeyA' || e.code === 'ArrowLeft') game.input.left = false;
  if (e.code === 'KeyD' || e.code === 'ArrowRight') game.input.right = false;
  if (e.code === 'Space') game.input.fire = false;
});

// Pointer / Mouse Combat Controls
canvas.addEventListener('pointermove', (e) => {
  const rect = canvas.getBoundingClientRect();
  game.input.pointerX = e.clientX - rect.left;
  game.input.pointerY = e.clientY - rect.top;
  game.input.pointerActive = true;
});

canvas.addEventListener('pointerdown', (e) => {
  sound.unlock();
  if (game.mode !== 'playing') return;
  if (e.button === 2) {
    game.triggerDash();
  } else if (e.button === 0) {
    game.input.fire = true;
  }
});

window.addEventListener('pointerup', () => {
  game.input.fire = false;
});

canvas.addEventListener('contextmenu', (e) => {
  if (game.mode === 'playing') e.preventDefault();
});

// Virtual Touch Joystick
let stickPointerId = null;
touchStickZone.addEventListener('pointerdown', (e) => {
  e.preventDefault();
  stickPointerId = e.pointerId;
  touchStickZone.setPointerCapture(e.pointerId);
  updateStick(e);
});

touchStickZone.addEventListener('pointermove', (e) => {
  if (e.pointerId !== stickPointerId) return;
  updateStick(e);
});

function releaseStick(e) {
  if (e.pointerId !== stickPointerId) return;
  stickPointerId = null;
  game.input.stickX = 0;
  game.input.stickY = 0;
  stickKnob.style.transform = 'translate(0px, 0px)';
}

touchStickZone.addEventListener('pointerup', releaseStick);
touchStickZone.addEventListener('pointercancel', releaseStick);

function updateStick(e) {
  const rect = touchStickZone.getBoundingClientRect();
  const cx = rect.left + rect.width / 2;
  const cy = rect.top + rect.height / 2;
  const maxR = 36;
  let dx = e.clientX - cx;
  let dy = e.clientY - cy;
  const dist = Math.hypot(dx, dy);
  if (dist > maxR) {
    dx = (dx / dist) * maxR;
    dy = (dy / dist) * maxR;
  }
  game.input.stickX = dx / maxR;
  game.input.stickY = dy / maxR;
  stickKnob.style.transform = `translate(${dx}px, ${dy}px)`;
}

touchDashBtn.addEventListener('click', () => game.triggerDash());
touchEmpBtn.addEventListener('click', () => game.triggerEmp());

// Pause automatically if user switches tabs during combat
document.addEventListener('visibilitychange', () => {
  if (document.hidden && game.mode === 'playing') {
    openPauseModal();
  }
  game.input.up = false;
  game.input.down = false;
  game.input.left = false;
  game.input.right = false;
  game.input.fire = false;
});

// Responsive Canvas Sizing
const ro = new ResizeObserver((entries) => {
  for (const entry of entries) {
    renderer.resize(entry.contentRect.width, entry.contentRect.height);
  }
});
ro.observe(gameShell);

// Main 60fps Loop
function frame(now) {
  const dt = (now - lastFrameTime) / 1000;
  lastFrameTime = now;
  game.step(dt);
  requestAnimationFrame(frame);
}

renderShipSelector();
renderLeaderboard();
applySettingsToUi();
renderer.resize(gameShell.clientWidth, gameShell.clientHeight);
window.__AETHER_VANGUARD__ = game;
requestAnimationFrame(frame);
