/*
 * BoltJam — browser prototype controller (new PRD rules).
 *
 * No frameworks. Everything is local: game rules in logic.js, baked levels in
 * levels.js, and the ad bridge in ads.js. Demo ads are placeholders only.
 */
(function () {
  'use strict';

  const L = window.BoltJamLogic;
  const LEVEL_DATA = window.BoltJamLevels;
  const LEVELS = LEVEL_DATA.levels;
  const Ads = window.BoltJamAds;
  const Physics = window.PinGlassPhysics || null;
  const TOTAL = LEVELS.length;
  const STORAGE_KEY = 'pinglass.progress.v1';
  const LEGACY_STORAGE_KEY = 'boltjam.progress.v2';
  const PLAY_STORE_URL = 'https://play.google.com/store/apps/details?id=com.gurjeetgill.pinglass';
  const INTERSTITIAL_COOLDOWN_MS = 90000;
  const INTERSTITIAL_EVERY_WINS = 3;
  const WIN_COINS = 25;
  const UNDO_START = 1;
  const SHUFFLE_START = 1;
  const MAX_UNDO_HISTORY = 80;
  const DAILY_REWARDS = [10, 15, 20, 25, 30, 40, 50];

  const $ = (id) => document.getElementById(id);

  const els = {
    viewport: $('viewport'),
    stage: $('stage'),
    screens: {
      menu: $('screen-menu'),
      levels: $('screen-levels'),
      game: $('screen-game')
    },
    btnPlay: $('btnPlay'),
    playSub: $('playSub'),
    btnDaily: $('btnDaily'),
    dailySub: $('dailySub'),
    btnLevels: $('btnLevels'),
    btnHow: $('btnHow'),
    btnSettings: $('btnSettings'),
    btnShareMenu: $('btnShareMenu'),
    btnMenuSound: $('btnMenuSound'),
    btnMenuVibration: $('btnMenuVibration'),
    btnLevelsBack: $('btnLevelsBack'),
    levelGrid: $('levelGrid'),
    levelProgressText: $('levelProgressText'),
    menuCoins: $('menuCoins'),
    menuLevelCount: $('menuLevelCount'),
    btnPause: $('btnPause'),
    btnHelpGame: $('btnHelpGame'),
    hudLevelLabel: $('hudLevelLabel'),
    hudLevelName: $('hudLevelName'),
    hudCoins: $('hudCoins'),
    toolboxes: $('toolboxes'),
    nextBoxes: $('nextBoxes'),
    board: $('board'),
    dock: $('dock'),
    dockCount: $('dockCount'),
    btnUndo: $('btnUndo'),
    btnExtraHole: $('btnExtraHole'),
    btnShuffle: $('btnShuffle'),
    undoBadge: $('undoBadge'),
    shuffleBadge: $('shuffleBadge'),
    tutorialHand: $('tutorialHand'),
    modalOverlay: $('modalOverlay'),
    modal: $('modal'),
    confetti: $('confetti'),
    toast: $('toast'),
    screenFlash: $('screenFlash')
  };

  // ---------------------------------------------------------------------
  // Small utilities
  // ---------------------------------------------------------------------

  function pad2(n) {
    return String(n).padStart(2, '0');
  }

  function hexToRgba(hex, alpha) {
    const clean = String(hex).replace('#', '');
    const full = clean.length === 3
      ? clean.split('').map((c) => c + c).join('')
      : clean;
    const r = parseInt(full.slice(0, 2), 16);
    const g = parseInt(full.slice(2, 4), 16);
    const b = parseInt(full.slice(4, 6), 16);
    return `rgba(${r}, ${g}, ${b}, ${alpha})`;
  }

  function boostRgbaAlpha(color, add) {
    const match = /^rgba?\(([^)]+)\)$/.exec(String(color).trim());
    if (!match) return color;
    const parts = match[1].split(',').map((part) => Number.parseFloat(part));
    if (parts.length < 3 || parts.some((part) => !Number.isFinite(part))) return color;
    const alpha = parts.length > 3 ? parts[3] : 1;
    return `rgba(${parts[0]}, ${parts[1]}, ${parts[2]}, ${Math.min(1, alpha + add).toFixed(3)})`;
  }

  function reportError(error) {
    console.error('[BoltJam]', error);
    showToast('Something went wrong. Please try again.');
  }

  function captureColors(ctx) {
    return ctx.screws.map((screw) => screw.color);
  }

  function shuffleArray(items) {
    for (let i = items.length - 1; i > 0; i -= 1) {
      const j = Math.floor(Math.random() * (i + 1));
      [items[i], items[j]] = [items[j], items[i]];
    }
    return items;
  }

  // ---------------------------------------------------------------------
  // Local dates, streaks and coins
  // ---------------------------------------------------------------------

  function dateKey(date) {
    return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`;
  }

  function todayKey() {
    return dateKey(new Date());
  }

  function keyToDate(key) {
    const parts = String(key).split('-').map(Number);
    if (parts.length !== 3 || parts.some((n) => !Number.isFinite(n))) {
      return new Date(1970, 0, 1, 12);
    }
    return new Date(parts[0], parts[1] - 1, parts[2], 12);
  }

  function daysBetweenKeys(fromKey, toKey) {
    if (!fromKey || !toKey) return null;
    return Math.round((keyToDate(toKey) - keyToDate(fromKey)) / 86400000);
  }

  function dailyRewardFor(streak) {
    return DAILY_REWARDS[Math.min(Math.max(1, streak), DAILY_REWARDS.length) - 1];
  }

  function dailyState() {
    const today = todayKey();
    const available = progress.lastDailyClaim !== today;
    let nextStreak = progress.dailyStreak;
    if (available) {
      const gap = daysBetweenKeys(progress.lastDailyClaim, today);
      nextStreak = gap === 1 ? progress.dailyStreak + 1 : 1;
    }
    return {
      available,
      nextStreak,
      reward: dailyRewardFor(nextStreak),
      streak: progress.dailyStreak
    };
  }

  // ---------------------------------------------------------------------
  // Progress (saved only on this device)
  // ---------------------------------------------------------------------

  function defaultProgress() {
    return {
      version: 2,
      unlocked: 1,
      cleared: {},
      coins: 0,
      dailyStreak: 0,
      lastDailyClaim: '',
      sound: true,
      vibration: true,
      tutorialSeen: false,
      totalWins: 0
    };
  }

  function normalizeProgress(raw) {
    const p = defaultProgress();
    if (!raw || typeof raw !== 'object') return p;
    p.unlocked = Math.max(1, Math.min(TOTAL, Number.parseInt(raw.unlocked, 10) || 1));
    if (raw.cleared && typeof raw.cleared === 'object') {
      for (const [key, value] of Object.entries(raw.cleared)) {
        const id = Number.parseInt(key, 10);
        if (value && id >= 1 && id <= TOTAL) p.cleared[id] = true;
      }
    }
    for (let id = 1; id <= TOTAL; id += 1) {
      if (p.cleared[id]) p.unlocked = Math.max(p.unlocked, Math.min(TOTAL, id + 1));
    }
    p.unlocked = Math.max(1, Math.min(TOTAL, p.unlocked));
    p.coins = Math.max(0, Number.parseInt(raw.coins, 10) || 0);
    p.dailyStreak = Math.max(0, Number.parseInt(raw.dailyStreak, 10) || 0);
    p.lastDailyClaim = typeof raw.lastDailyClaim === 'string' ? raw.lastDailyClaim : '';
    if (typeof raw.sound === 'boolean') p.sound = raw.sound;
    if (typeof raw.vibration === 'boolean') p.vibration = raw.vibration;
    if (typeof raw.tutorialSeen === 'boolean') p.tutorialSeen = raw.tutorialSeen;
    p.totalWins = Math.max(0, Number.parseInt(raw.totalWins, 10) || 0);
    return p;
  }

  function loadProgress() {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY) || window.localStorage.getItem(LEGACY_STORAGE_KEY);
      return normalizeProgress(raw ? JSON.parse(raw) : null);
    } catch (error) {
      console.warn('[PinGlass] Could not read saved progress.', error);
      return defaultProgress();
    }
  }

  function saveProgress() {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(progress));
    } catch (error) {
      console.warn('[BoltJam] Could not save progress.', error);
    }
  }

  let progress = loadProgress();

  function firstIncompleteId() {
    for (const level of LEVELS) {
      if (!progress.cleared[level.id]) return level.id;
    }
    return null;
  }

  function currentPlayId() {
    return firstIncompleteId() || 1;
  }

  function clearedCount() {
    return Object.keys(progress.cleared).length;
  }

  function updateCoinDisplays() {
    els.menuCoins.textContent = String(progress.coins);
    els.hudCoins.textContent = String(progress.coins);
  }

  // ---------------------------------------------------------------------
  // Runtime state
  // ---------------------------------------------------------------------

  let session = null;
  let currentScreen = 'menu';
  let plateEls = new Map();
  let screwEls = new Map();
  let toastTimer = null;
  let winsSinceInterstitial = 0;
  let lastInterstitialAt = 0;
  let audioCtx = null;
  let physicsActive = false;

  const modalState = {
    open: false,
    dismissible: false,
    onDismiss: null,
    previousFocus: null
  };

  // ---------------------------------------------------------------------
  // Stage scaling
  // ---------------------------------------------------------------------

  function fitStage() {
    const width = els.viewport.clientWidth || window.innerWidth;
    const height = els.viewport.clientHeight || window.innerHeight;
    if (!width || !height) return;
    const scale = Math.min(width / 720, height / 1280);
    els.stage.style.transform = `scale(${scale})`;
    els.stage.style.left = `${Math.round((width - 720 * scale) / 2)}px`;
    els.stage.style.top = `${Math.round((height - 1280 * scale) / 2)}px`;
  }

  // ---------------------------------------------------------------------
  // Tiny Web Audio sound effects (no audio files, no network)
  // ---------------------------------------------------------------------

  function ensureAudio() {
    if (!progress.sound) return null;
    try {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return null;
      if (!audioCtx) audioCtx = new Ctx();
      if (audioCtx.state === 'suspended') audioCtx.resume().catch(() => {});
      return audioCtx;
    } catch (error) {
      return null;
    }
  }

  function tone(ctx, frequency, delay, duration, type, volume, endFrequency) {
    const start = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type || 'sine';
    osc.frequency.setValueAtTime(frequency, start);
    if (endFrequency) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFrequency), start + duration);
    }
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(Math.max(0.0002, volume), start + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(start);
    osc.stop(start + duration + 0.04);
  }

  function playSound(name) {
    if (!progress.sound) return;
    const ctx = ensureAudio();
    if (!ctx) return;
    try {
      switch (name) {
        case 'ui':
          tone(ctx, 520, 0, 0.05, 'triangle', 0.025, 430);
          break;
        case 'remove':
          tone(ctx, 690, 0, 0.1, 'triangle', 0.045, 340);
          break;
        case 'box':
          tone(ctx, 660, 0, 0.11, 'sine', 0.045);
          tone(ctx, 880, 0.07, 0.12, 'sine', 0.04);
          tone(ctx, 1100, 0.14, 0.14, 'sine', 0.03);
          break;
        case 'drop':
          tone(ctx, 150, 0, 0.18, 'sine', 0.06, 62);
          break;
        case 'clink':
          // A short, bright glass-on-metal tap for blocked bolts and plate bumps.
          tone(ctx, 1480, 0, 0.035, 'triangle', 0.032, 1120);
          tone(ctx, 2210, 0.012, 0.055, 'sine', 0.018, 1760);
          break;
        case 'stuck':
        case 'fail':
          tone(ctx, 250, 0, 0.15, 'triangle', 0.04, 190);
          tone(ctx, 180, 0.14, 0.2, 'triangle', 0.035, 110);
          break;
        case 'coin':
          tone(ctx, 880, 0, 0.1, 'sine', 0.045);
          tone(ctx, 1320, 0.08, 0.15, 'sine', 0.035);
          break;
        case 'win':
          tone(ctx, 523.25, 0, 0.18, 'triangle', 0.05);
          tone(ctx, 659.25, 0.1, 0.2, 'triangle', 0.055);
          tone(ctx, 783.99, 0.2, 0.24, 'triangle', 0.055);
          tone(ctx, 1046.5, 0.32, 0.35, 'sine', 0.05);
          break;
        default:
          break;
      }
    } catch (error) {
      // Audio is a nice-to-have; never let it break gameplay.
    }
  }

  function haptic(pattern) {
    if (!progress.vibration) return;
    try {
      if (navigator.vibrate) navigator.vibrate(pattern);
    } catch (error) {
      // Vibration is optional.
    }
  }

  // ---------------------------------------------------------------------
  // Toast + modal
  // ---------------------------------------------------------------------

  function showToast(message, duration) {
    if (!els.toast) return;
    els.toast.textContent = message;
    els.toast.classList.add('show');
    window.clearTimeout(toastTimer);
    toastTimer = window.setTimeout(() => {
      els.toast.classList.remove('show');
    }, duration || 2300);
  }

  function closeModal(options) {
    const restoreFocus = !options || options.restoreFocus !== false;
    if (!modalState.open) return;
    modalState.open = false;
    els.modalOverlay.classList.remove('show');
    els.modalOverlay.setAttribute('aria-hidden', 'true');
    els.modal.innerHTML = '';
    const previous = modalState.previousFocus;
    modalState.previousFocus = null;
    modalState.onDismiss = null;
    modalState.dismissible = false;
    if (restoreFocus && previous && previous.isConnected) {
      try {
        previous.focus({ preventScroll: true });
      } catch (error) {
        // Ignore focus failures.
      }
    }
  }

  function dismissModal() {
    if (!modalState.open || !modalState.dismissible) return;
    const callback = modalState.onDismiss;
    closeModal({ restoreFocus: true });
    if (typeof callback === 'function') {
      try {
        callback();
      } catch (error) {
        reportError(error);
      }
    }
  }

  /**
   * Open the single modal. Action callbacks run after the old modal is closed,
   * so a callback may safely open another modal (demo ad -> gameplay action).
   */
  function openModal(options) {
    if (modalState.open) closeModal({ restoreFocus: false });

    const actions = options.actions || [];
    const actionHtml = actions
      .map((action, index) => {
        const classes = action.className || 'btn-secondary';
        return `<button class="btn btn-modal ${classes}" type="button" data-action="${index}">${action.label}</button>`;
      })
      .join('');

    const kickerHtml = options.kicker
      ? `<div class="modal-kicker">${options.kicker}</div>`
      : '';
    const bodyHtml = options.body
      ? `<div class="modal-body">${options.body}</div>`
      : '';
    const actionsHtml = actions.length
      ? `<div class="modal-actions${options.actionsRow ? ' row' : ''}">${actionHtml}</div>`
      : '';
    const noteHtml = options.note
      ? `<p class="modal-close-note">${options.note}</p>`
      : '';

    modalState.open = true;
    modalState.dismissible = options.dismissible !== false;
    modalState.onDismiss = typeof options.onDismiss === 'function' ? options.onDismiss : null;
    if (!options.keepPreviousFocus) {
      modalState.previousFocus = document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null;
    }

    els.modal.innerHTML =
      `<div class="modal-card ${options.cardClass || ''}">` +
      kickerHtml +
      `<h2 id="modalTitle">${options.title || ''}</h2>` +
      bodyHtml +
      actionsHtml +
      noteHtml +
      `</div>`;

    els.modalOverlay.classList.add('show');
    els.modalOverlay.setAttribute('aria-hidden', 'false');

    els.modal.querySelectorAll('[data-action]').forEach((button) => {
      button.addEventListener('click', async () => {
        if (button.disabled) return;
        const action = actions[Number(button.dataset.action)];
        if (!action) return;
        if (action.keepOpen) {
          button.disabled = true;
          try {
            if (typeof action.onClick === 'function') await action.onClick({ button });
          } catch (error) {
            reportError(error);
          } finally {
            button.disabled = false;
          }
          return;
        }
        closeModal({ restoreFocus: false });
        try {
          if (typeof action.onClick === 'function') await action.onClick();
        } catch (error) {
          reportError(error);
        }
      });
    });

    window.setTimeout(() => {
      if (!modalState.open) return;
      const preferred =
        els.modal.querySelector('.modal-actions .btn-primary') ||
        els.modal.querySelector('.modal-actions .btn') ||
        els.modal.querySelector('button');
      if (preferred) {
        try {
          preferred.focus({ preventScroll: true });
        } catch (error) {
          // Ignore.
        }
      }
    }, 45);
  }

  // ---------------------------------------------------------------------
  // Demo ads (replaceable through game/js/ads.js)
  // ---------------------------------------------------------------------

  function openDemoAd(rewarded, reason) {
    return new Promise((resolve) => {
      const reasonLabels = {
        extra_hole: 'an extra holding hole',
        revive: 'a revive that clears three docked bolts',
        double_coins: '2× coins for this level',
        undo_refill: '+1 Undo',
        shuffle_refill: '+1 Shuffle',
        hint: 'a hint'
      };
      const reasonLabel = reasonLabels[reason] || 'a reward';
      const title = rewarded ? 'Rewarded ad (demo)' : 'Interstitial ad (demo)';
      const kicker = rewarded ? 'DEMO · REWARDED' : 'DEMO · INTERSTITIAL';
      const copy = rewarded
        ? `This placeholder stands in for a rewarded video that would unlock <strong>${reasonLabel}</strong>. No real ad is loaded, shown, or paid for in this browser prototype.`
        : 'This placeholder stands in for an interstitial ad shown between levels. No real ad is loaded, shown, or paid for in this browser prototype.';
      const note = rewarded
        ? 'In the Android build this is where Google AdMob opens. Rewards are only granted after the plugin confirms the reward was earned.'
        : 'In the Android build this is where Google AdMob opens. Gameplay continues only after the ad is dismissed.';
      const actions = [
        {
          label: rewarded ? 'Claim reward (demo)' : 'Continue (demo)',
          className: 'btn-primary',
          onClick: () => resolve(true)
        }
      ];
      if (rewarded) {
        actions.push({
          label: 'Cancel — no reward',
          className: 'btn-quiet',
          onClick: () => resolve(false)
        });
      }

      openModal({
        kicker,
        title,
        body:
          '<div class="demo-ad">' +
          '<span class="demo-ad-tag">PLACEHOLDER — NOT A REAL AD</span>' +
          '<div class="demo-ad-icon" aria-hidden="true">' + (rewarded ? '✦' : '▣') + '</div>' +
          `<p class="demo-ad-copy">${copy}</p>` +
          `<p class="demo-ad-note">${note}</p>` +
          '</div>',
        actions,
        dismissible: false,
        keepPreviousFocus: true
      });
    });
  }

  Ads.setDemoHandlers({
    showRewarded: (reason) => openDemoAd(true, reason),
    showInterstitial: () => openDemoAd(false, 'level_complete')
  });

  // ---------------------------------------------------------------------
  // Screen switching + menu
  // ---------------------------------------------------------------------

  function refreshMenu() {
    const next = firstIncompleteId();
    const id = next || 1;
    els.btnPlay.dataset.nextLevel = String(id);
    els.playSub.textContent = next ? `Level ${id}` : 'All levels cleared';

    const daily = dailyState();
    els.btnDaily.disabled = !daily.available;
    els.btnDaily.classList.toggle('claimed', !daily.available);
    els.dailySub.textContent = daily.available
      ? `Day ${daily.nextStreak} · +${daily.reward} coins`
      : `Claimed today · Day ${daily.streak} streak`;

    els.menuLevelCount.textContent = String(TOTAL);
    updateCoinDisplays();
    updateHomeToggles();
  }

  function updateHomeToggles() {
    els.btnMenuSound.textContent = `Sound: ${progress.sound ? 'on' : 'off'}`;
    els.btnMenuSound.setAttribute('aria-pressed', String(progress.sound));
    els.btnMenuVibration.textContent = `Vibration: ${progress.vibration ? 'on' : 'off'}`;
    els.btnMenuVibration.setAttribute('aria-pressed', String(progress.vibration));
  }

  function setScreen(name) {
    if (!Object.prototype.hasOwnProperty.call(els.screens, name)) return;
    currentScreen = name;
    for (const [key, screen] of Object.entries(els.screens)) {
      const active = key === name;
      screen.classList.toggle('active', active);
      screen.setAttribute('aria-hidden', String(!active));
    }
    if (name === 'menu') refreshMenu();
    if (name === 'levels') renderLevelGrid();
    if (name !== 'game') {
      clearTutorialCue();
    }
  }

  function renderLevelGrid() {
    const next = firstIncompleteId();
    els.levelGrid.innerHTML = LEVELS.map((level) => {
      const locked = level.id > progress.unlocked;
      const completed = !!progress.cleared[level.id];
      const isCurrent = next === level.id && !locked;
      const classes = [
        'level-tile',
        completed ? 'completed' : '',
        locked ? 'locked' : '',
        isCurrent ? 'current' : ''
      ].filter(Boolean).join(' ');

      const meta = locked ? 'Locked' : level.name;
      const stateText = locked ? ' Locked.' : completed ? ' Cleared.' : ' Not cleared yet.';
      const label = `Level ${level.id}: ${level.name}.${stateText}`;
      const check = completed ? '✓' : '';

      return (
        `<button class="${classes}" type="button" data-level="${level.id}"` +
        `${locked ? ' disabled' : ''} aria-label="${label}">` +
        `<span class="tile-num">${pad2(level.id)}</span>` +
        `<span class="tile-stars" aria-hidden="true">${check}</span>` +
        `<span class="tile-meta">${meta}</span>` +
        `</button>`
      );
    }).join('');

    els.levelProgressText.textContent = `${clearedCount()} of ${TOTAL} cleared`;
  }

  // ---------------------------------------------------------------------
  // Opening a level + rendering
  // ---------------------------------------------------------------------

  function startLevel(id, options) {
    const def = LEVELS.find((level) => level.id === id);
    if (!def) return;
    if (id > progress.unlocked && !(options && options.force)) {
      showToast('Clear the earlier levels first.');
      return;
    }

    const oldSession = session;
    if (oldSession && oldSession.tutorialTimer) window.clearTimeout(oldSession.tutorialTimer);
    clearTutorialCue();

    const ctx = L.buildLevel(def);
    const newSession = {
      def,
      ctx,
      state: L.freshState(ctx),
      history: [],
      undoTokens: UNDO_START,
      shuffleTokens: SHUFFLE_START,
      extraHoleUsed: false,
      reviveUsed: false,
      moves: 0,
      won: false,
      failed: false,
      winRewarded: false,
      coinsEarned: 0,
      doubled: false,
      tutorialTarget: -1,
      tutorialTimer: null,
      startedAt: Date.now()
    };
    session = newSession;

    closeModal({ restoreFocus: false });
    setScreen('game');
    updateHud();
    updateControls();
    buildBoardDom({ animate: true });
    renderToolboxes();
    renderDock();
    updateExposure(false);
    playSound('ui');

    if (!progress.tutorialSeen) {
      progress.tutorialSeen = true;
      saveProgress();
      window.setTimeout(() => {
        if (session === newSession && currentScreen === 'game') {
          openHowTo({
            firstTime: true,
            onDone: () => {
              if (session === newSession) scheduleTutorialCue(newSession);
            }
          });
        }
      }, 260);
    } else if (def.id === 1) {
      scheduleTutorialCue(newSession);
    }
  }

  function updateHud() {
    if (!session) return;
    els.hudLevelLabel.textContent = `LEVEL ${pad2(session.def.id)}`;
    els.hudLevelName.textContent = session.def.name;
    updateCoinDisplays();
  }

  function updateControls() {
    const s = session;
    const playing = !!s && !s.won && !s.failed;
    els.btnUndo.disabled = !playing || !s.history.length;
    els.btnExtraHole.disabled = !playing || s.extraHoleUsed;
    els.btnShuffle.disabled = !playing;
    els.btnPause.disabled = !s || s.won || s.failed;
    els.btnHelpGame.disabled = !s || s.won || s.failed;

    if (s) {
      els.undoBadge.textContent = s.undoTokens > 0 ? String(s.undoTokens) : 'AD';
      els.undoBadge.classList.toggle('is-ad', s.undoTokens <= 0);
      els.shuffleBadge.textContent = s.shuffleTokens > 0 ? String(s.shuffleTokens) : 'AD';
      els.shuffleBadge.classList.toggle('is-ad', s.shuffleTokens <= 0);
    }
  }

  function paintScrewColor(button, colorId) {
    const color = L.COLOR_BY_ID[colorId];
    if (!color) return;
    button.style.setProperty('--bolt', color.hex);
    button.style.setProperty('--bolt-dark', color.dark);
    button.style.setProperty('--bolt-light', color.light);
    button.setAttribute('aria-label', `${color.name} bolt. Tap to unscrew.`);
    const glyph = button.querySelector('.screw-glyph');
    if (glyph) glyph.textContent = color.glyph;
  }

  function buildBoardDom(options) {
    if (!session) return;
    const animate = !!(options && options.animate);
    const s = session;
    destroyBoardPhysics();
    els.board.innerHTML = '';
    plateEls = new Map();
    screwEls = new Map();

    // Plates and bolts are siblings on purpose. A bolt stays fixed in its hole
    // while its plate hinges around it, and an upper plate can overlap a lower
    // bolt simply by having a higher z-index.
    const activePlates = [];
    s.ctx.plates.forEach((plate) => {
      if (L.plateIsCleared(s.ctx, plate.index, s.state.removed)) return;
      activePlates.push(plate);
    });

    activePlates.forEach((plate) => {
      const plateDef = s.def.plates[plate.index];
      const tint = L.PLATE_TINTS[(plateDef.tint || 0) % L.PLATE_TINTS.length];
      const plateEl = document.createElement('div');
      plateEl.className = 'plate' + (animate ? ' enter' : '');
      plateEl.dataset.plate = String(plate.index);
      plateEl.style.left = `${plate.x - plate.w / 2}px`;
      plateEl.style.top = `${plate.y - plate.h / 2}px`;
      plateEl.style.width = `${plate.w}px`;
      plateEl.style.height = `${plate.h}px`;
      plateEl.style.zIndex = String(10 + plate.index * 2);
      plateEl.style.setProperty('--rot', `${plate.rot || 0}deg`);
      plateEl.style.setProperty('--plate-radius', `${plate.radius}px`);
      // Higher plates are a touch more opaque and cast a deeper shadow, so
      // the stacking order reads instantly on a small phone.
      const frostLift = Math.min(0.12, plate.index * 0.015);
      plateEl.style.setProperty('--plate-base', boostRgbaAlpha(tint.base, frostLift));
      plateEl.style.setProperty('--plate-edge', boostRgbaAlpha(tint.edge, frostLift * 0.65));
      plateEl.style.setProperty('--plate-glow', boostRgbaAlpha(tint.glow, frostLift * 0.5));
      plateEl.style.setProperty('--plate-shadow-alpha', (0.36 + Math.min(0.22, plate.index * 0.03)).toFixed(2));

      if (animate) {
        plateEl.style.setProperty('--enter-delay', `${plate.index * 70}ms`);
        window.setTimeout(() => {
          plateEl.classList.remove('enter');
        }, 780 + plate.index * 70);
      }

      els.board.appendChild(plateEl);
      plateEls.set(plate.index, plateEl);
    });

    activePlates.forEach((plate) => {
      plate.screws.forEach((screw) => {
        if (s.state.removed[screw.index]) return;
        const color = L.COLOR_BY_ID[screw.color];
        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'screw';
        button.dataset.screw = String(screw.index);
        button.dataset.plate = String(plate.index);
        button.style.left = `${screw.wx}px`;
        button.style.top = `${screw.wy}px`;
        button.style.zIndex = String(10 + plate.index * 2 + 1);
        paintScrewColor(button, screw.color);
        const glyph = document.createElement('span');
        glyph.className = 'screw-glyph';
        glyph.textContent = color.glyph;
        glyph.setAttribute('aria-hidden', 'true');
        button.appendChild(glyph);
        els.board.appendChild(button);
        screwEls.set(screw.index, button);
      });
    });

    updateExposure(false);
    if (!(options && options.skipPhysics)) startBoardPhysics(s, false);
  }

  function updateExposure(animateReveal) {
    if (!session) return;
    const s = session;
    for (const [index, button] of screwEls.entries()) {
      if (s.state.removed[index] || !button.isConnected) continue;
      const exposed = L.isExposed(s.ctx, index, s.state.removed);
      const wasCovered = button.classList.contains('covered');
      button.classList.toggle('covered', !exposed);
      // Covered bolts stay tappable so the player gets an explanation instead
      // of a dead tap. The rules still refuse the move (see makeMove).
      button.disabled = false;
      button.setAttribute('aria-disabled', String(!exposed));
      if (animateReveal && wasCovered && exposed) {
        button.classList.remove('reveal');
        void button.offsetWidth;
        button.classList.add('reveal');
        window.setTimeout(() => button.classList.remove('reveal'), 700);
      }
    }
  }

  // ---------------------------------------------------------------------
  // Physics bridge
  // ---------------------------------------------------------------------

  function destroyBoardPhysics() {
    physicsActive = false;
    if (els.board) els.board.classList.remove('physics-active');
    if (Physics && typeof Physics.destroy === 'function') {
      try {
        Physics.destroy();
      } catch (error) {
        console.warn('[PinGlass] Could not stop plate physics.', error);
      }
    }
  }

  function startBoardPhysics(s, rebuild) {
    if (!Physics || typeof Physics.initBoard !== 'function') return false;
    const callbacks = {
      onFrame: applyPhysicsFrame,
      onPlateExited: (plateIndex) => {
        const plateEl = plateEls.get(plateIndex);
        if (plateEl && plateEl.isConnected) plateEl.remove();
        plateEls.delete(plateIndex);
      },
      onCollision: (impact) => {
        if (!session || session !== s) return;
        playSound('clink');
        haptic(Math.max(3, Math.min(10, Math.round((impact || 1) * 4))));
      }
    };
    try {
      const ready = rebuild && typeof Physics.rebuildFromState === 'function'
        ? Physics.rebuildFromState(s.ctx, s.state, callbacks)
        : Physics.initBoard(s.ctx, s.state, callbacks);
      if (ready === false || !Physics.isActive || !Physics.isActive()) return false;
      physicsActive = true;
      els.board.classList.add('physics-active');
      return true;
    } catch (error) {
      console.warn('[PinGlass] Physics unavailable; using the static fallback.', error);
      physicsActive = false;
      els.board.classList.remove('physics-active');
      return false;
    }
  }

  function applyPhysicsFrame(transforms) {
    if (!session || !Array.isArray(transforms)) return;
    for (const t of transforms) {
      const plateEl = plateEls.get(t.plateIndex);
      const plate = session.ctx.plates[t.plateIndex];
      if (!plateEl || !plateEl.isConnected || !plate) continue;
      // Keep left/top at the canonical top-left and express motion as a
      // transform so the browser can composite it cheaply every frame.
      plateEl.style.transform =
        `translate3d(${t.x - plate.x}px, ${t.y - plate.y}px, 0) rotate(${t.angleDeg}deg)`;
    }
  }

  function renderToolboxes() {
    if (!session) {
      els.toolboxes.innerHTML = '';
      els.nextBoxes.innerHTML = '';
      return;
    }
    const s = session;
    const active = L.activeBoxes(s.ctx, s.state);
    const activeSet = new Set(active.map((box) => box.index));

    if (active.length === 0) {
      els.toolboxes.innerHTML = '<div class="toolbox-empty">All toolboxes are done</div>';
    } else {
      els.toolboxes.innerHTML = active.map((box) => {
        const color = L.COLOR_BY_ID[box.color];
        const style = ` style="--box:${color.hex};--box-dark:${color.dark};--box-light:${color.light};--box-glow:${hexToRgba(color.hex, 0.3)}"`;
        const holes = [0, 1, 2]
          .map((holeIndex) => {
            const filled = holeIndex < box.count;
            return `<span class="hole${filled ? ' filled' : ''}">${filled ? color.glyph : ''}</span>`;
          })
          .join('');
        return (
          `<div class="box active" data-box="${box.index}"${style} role="group" aria-label="${color.name} toolbox, ${box.count} of 3 bolts">` +
          '<div class="box-head">' +
          `<span class="box-badge" aria-hidden="true">${color.glyph}</span>` +
          `<span class="box-count">${box.count}/3</span>` +
          '</div>' +
          `<div class="box-holes" aria-hidden="true">${holes}</div>` +
          '</div>'
        );
      }).join('');
    }

    const upcoming = [];
    for (let i = 0; i < s.state.boxCounts.length; i += 1) {
      if (s.state.boxCounts[i] < L.BOX_CAPACITY && !activeSet.has(i)) upcoming.push(i);
    }
    const shown = upcoming.slice(0, 4);
    const nextHtml = shown.map((index) => {
      const color = L.COLOR_BY_ID[s.ctx.boxQueue[index]];
      const style = ` style="--chip:${color.hex};--chip-dark:${color.dark};--chip-light:${color.light}"`;
      return `<span class="next-chip"${style} title="${color.name} toolbox" aria-hidden="true">${color.glyph}</span>`;
    }).join('');
    const more = upcoming.length > shown.length
      ? `<span class="next-more">+${upcoming.length - shown.length}</span>`
      : '';
    els.nextBoxes.innerHTML =
      '<span class="next-label">NEXT</span>' + nextHtml + more;
  }

  function renderDock() {
    if (!session) return;
    const s = session;
    const capacity = s.state.capacity;
    const dock = s.state.dock;
    els.dockCount.textContent = `${dock.length}/${capacity}`;

    const html = [];
    for (let i = 0; i < L.MAX_DOCK_CAPACITY; i += 1) {
      if (i === L.MAX_DOCK_CAPACITY - 1 && capacity < L.MAX_DOCK_CAPACITY) {
        html.push(
          '<button type="button" class="dock-slot locked" data-dock-locked="1" aria-label="Unlock a 6th holding hole by watching an ad">' +
          '<span><span class="lock-icon" aria-hidden="true">🔒</span>AD</span></button>'
        );
        continue;
      }
      if (i >= capacity) continue;
      const colorId = dock[i];
      if (colorId) {
        const color = L.COLOR_BY_ID[colorId];
        const style = ` style="--bolt:${color.hex};--bolt-dark:${color.dark};--bolt-light:${color.light}"`;
        html.push(
          `<div class="dock-slot filled"${style} role="img" aria-label="${color.name} bolt waiting in a holding hole">${color.glyph}</div>`
        );
      } else {
        html.push('<div class="dock-slot" aria-hidden="true"></div>');
      }
    }
    els.dock.innerHTML = html.join('');
  }

  function clearTutorialCue() {
    if (session && session.tutorialTimer) {
      window.clearTimeout(session.tutorialTimer);
      session.tutorialTimer = null;
    }
    if (session) session.tutorialTarget = -1;
    if (els.tutorialHand) els.tutorialHand.classList.remove('show');
    document.querySelectorAll('.screw.hint-pulse').forEach((el) => el.classList.remove('hint-pulse'));
  }

  function scheduleTutorialCue(s) {
    if (!s || session !== s || s.def.id !== 1) return;
    if (s.tutorialTimer) window.clearTimeout(s.tutorialTimer);
    s.tutorialTimer = window.setTimeout(() => {
      if (session !== s || s.def.id !== 1 || s.won || s.failed || s.moves > 0) return;
      if (modalState.open) {
        scheduleTutorialCue(s);
        return;
      }
      showTutorialCue(s);
    }, 500);
  }

  function showTutorialCue(s) {
    if (!s || session !== s || s.def.id !== 1 || s.won || s.failed || s.moves > 0) return;
    let target = -1;
    try {
      const solved = L.solve(s.ctx, s.state, { nodeLimit: 12000, timeLimitMs: 180 });
      if (solved.found && solved.solution && solved.solution.length) {
        target = solved.solution[0];
      }
    } catch (error) {
      target = -1;
    }
    if (target === -1) {
      const exposed = L.exposedScrews(s.ctx, s.state.removed);
      if (exposed.length) target = exposed[0];
    }
    if (target === -1) return;
    const button = screwEls.get(target);
    if (!button || !button.isConnected) return;
    const screw = s.ctx.screws[target];
    els.tutorialHand.style.left = `${screw.wx + 18}px`;
    els.tutorialHand.style.top = `${screw.wy + 30}px`;
    els.tutorialHand.classList.add('show');
    button.classList.add('hint-pulse');
    s.tutorialTarget = target;
  }

  // ---------------------------------------------------------------------
  // Playing a move
  // ---------------------------------------------------------------------

  function blockedBoltFeedback(index, button) {
    if (!session) return;
    const s = session;
    const stack = s.ctx.covers[index] || [];
    for (const plateIndex of stack) {
      if (L.plateIsCleared(s.ctx, plateIndex, s.state.removed)) continue;
      const plateEl = plateEls.get(plateIndex);
      if (!plateEl || !plateEl.isConnected) continue;
      plateEl.classList.remove('blocking-flash');
      void plateEl.offsetWidth;
      plateEl.classList.add('blocking-flash');
      window.setTimeout(() => plateEl.classList.remove('blocking-flash'), 520);
    }
    button.classList.remove('blocked-shake');
    void button.offsetWidth;
    button.classList.add('blocked-shake');
    window.setTimeout(() => button.classList.remove('blocked-shake'), 420);
    playSound('clink');
    haptic([10, 15, 10]);
    showToast('Blocked by an upper glass plate!');
  }

  function handleScrewClick(event) {
    if (!session || session.won || session.failed) return;
    const button = event.target.closest('.screw');
    if (!button || button.classList.contains('removing')) return;
    const index = Number(button.dataset.screw);
    if (!Number.isInteger(index)) return;
    if (!L.isExposed(session.ctx, index, session.state.removed)) {
      blockedBoltFeedback(index, button);
      return;
    }
    makeMove(index);
  }

  function dropPlateDom(plateIndex) {
    const plateEl = plateEls.get(plateIndex);
    if (!plateEl || !plateEl.isConnected || plateEl.classList.contains('dropping')) return;
    plateEl.classList.remove('enter');
    plateEl.classList.add('dropping');
    window.setTimeout(() => {
      if (plateEl.isConnected) plateEl.remove();
    }, 600);
  }

  function pushHistory(s) {
    s.history.push({
      state: L.cloneState(s.state),
      colors: captureColors(s.ctx),
      moves: s.moves
    });
    if (s.history.length > MAX_UNDO_HISTORY) s.history.shift();
  }

  function makeMove(index) {
    if (!session || session.won || session.failed) return;
    const s = session;
    if (s.state.removed[index]) return;
    if (!L.isExposed(s.ctx, index, s.state.removed)) return;

    const result = L.applyMove(s.ctx, s.state, index);
    if (!result) return;

    pushHistory(s);
    s.state = result.state;
    s.moves += 1;

    clearTutorialCue();

    const screwButton = screwEls.get(index);
    if (screwButton) {
      screwButton.classList.add('removing');
      screwButton.classList.remove('hint-pulse', 'reveal');
      screwButton.disabled = true;
      window.setTimeout(() => {
        if (screwButton.isConnected) screwButton.remove();
      }, 290);
      screwEls.delete(index);
    }

    // Remove the physical pin immediately. With one pin left the plate swings
    // from it; with no pins the plate falls under gravity and collides.
    if (physicsActive && Physics && typeof Physics.removeBolt === 'function') {
      try {
        Physics.removeBolt(index);
      } catch (error) {
        console.warn('[PinGlass] Could not remove the physical bolt.', error);
        physicsActive = false;
        els.board.classList.remove('physics-active');
      }
    }

    const completed = result.completedBoxes && result.completedBoxes.length > 0;
    playSound(completed ? 'box' : 'remove');
    haptic(completed ? [12, 24] : 8);

    let droppedSomething = false;
    for (const plateIndex of result.droppedPlates) {
      // The CSS fallback is only used when Matter.js failed to start.
      if (!physicsActive) dropPlateDom(plateIndex);
      droppedSomething = true;
    }
    if (droppedSomething) {
      window.setTimeout(() => {
        if (session === s) playSound('drop');
      }, 70);
    }

    renderToolboxes();
    renderDock();
    if (completed) {
      els.toolboxes.classList.remove('flash');
      void els.toolboxes.offsetWidth;
      els.toolboxes.classList.add('flash');
      window.setTimeout(() => els.toolboxes.classList.remove('flash'), 380);
    }
    updateExposure(true);
    updateHud();
    updateControls();

    if (result.status === 'won') {
      s.won = true;
      updateControls();
      window.setTimeout(() => {
        if (session === s) handleWin(s);
      }, 520);
      return;
    }

    if (result.status === 'failed') {
      s.failed = true;
      playSound('fail');
      haptic([20, 30, 20]);
      updateControls();
      window.setTimeout(() => {
        if (session === s) showFailModal();
      }, 480);
    }
  }

  function performUndo(s) {
    if (!s || session !== s || !s.history.length || s.undoTokens <= 0) return;
    const snapshot = s.history.pop();
    s.state = L.cloneState(snapshot.state);
    // An ad-purchased sixth hole belongs to the attempt, not to one move.
    if (s.extraHoleUsed) {
      s.state.capacity = Math.max(s.state.capacity, L.MAX_DOCK_CAPACITY);
    }
    s.ctx.screws.forEach((screw, index) => {
      screw.color = snapshot.colors[index];
    });
    s.moves = snapshot.moves;
    s.undoTokens -= 1;
    s.won = false;
    s.failed = false;
    s.tutorialTarget = -1;
    clearTutorialCue();
    closeModal({ restoreFocus: false });
    buildBoardDom({ animate: false, skipPhysics: true });
    startBoardPhysics(s, true);
    renderToolboxes();
    renderDock();
    updateExposure(false);
    updateHud();
    updateControls();
    playSound('ui');
    haptic(8);
    showToast('Move undone.');
  }

  function requestUndo() {
    if (!session) return;
    const s = session;
    if (!s.history.length) {
      showToast('Nothing to undo yet.');
      return;
    }
    if (s.won || s.failed) return;
    if (s.undoTokens > 0) {
      performUndo(s);
      return;
    }
    openModal({
      kicker: 'BOOSTER REFILL',
      title: 'Undo is empty',
      body:
        '<p>Watch a short rewarded ad to get <strong>+1 Undo</strong> and undo the last move.</p>' +
        '<p><strong>Prototype note:</strong> this opens a demo placeholder, not a real ad.</p>',
      actions: [
        {
          label: 'Watch ad · +1 Undo',
          className: 'btn-primary',
          onClick: async () => {
            const rewarded = await Ads.showRewarded('undo_refill');
            if (!rewarded || session !== s || s.won || s.failed) {
              if (session === s && s.failed) showFailModal();
              return;
            }
            s.undoTokens += 1;
            performUndo(s);
          }
        },
        { label: 'Not now', className: 'btn-secondary' }
      ],
      dismissible: true
    });
  }

  function findSafeShuffle(s) {
    if (!s || !s.ctx || !s.state) return null;
    const remaining = [];
    for (let i = 0; i < s.ctx.screws.length; i += 1) {
      if (!s.state.removed[i]) remaining.push(i);
    }
    if (remaining.length < 2) return null;
    const original = remaining.map((index) => s.ctx.screws[index].color);
    const totalDeadline = Date.now() + 1600;
    for (let attempt = 0; attempt < 14; attempt += 1) {
      if (Date.now() > totalDeadline) break;
      const shuffled = shuffleArray(original.slice());
      if (shuffled.every((color, index) => color === original[index])) continue;
      s.ctx.screws.forEach((screw, index) => {
        const pos = remaining.indexOf(index);
        if (pos !== -1) screw.color = shuffled[pos];
      });
      let solved = null;
      try {
        solved = L.solve(s.ctx, s.state, { nodeLimit: 28000, timeLimitMs: 180 });
      } catch (error) {
        solved = null;
      }
      if (solved && solved.found) {
        s.ctx.screws.forEach((screw, index) => {
          const pos = remaining.indexOf(index);
          if (pos !== -1) screw.color = original[pos];
        });
        return { remaining, colors: shuffled };
      }
    }
    s.ctx.screws.forEach((screw, index) => {
      const pos = remaining.indexOf(index);
      if (pos !== -1) screw.color = original[pos];
    });
    return null;
  }

  function applyShufflePlan(s, plan) {
    if (!s || session !== s || !plan || s.won || s.failed) return;
    pushHistory(s);
    plan.remaining.forEach((screwIndex, index) => {
      s.ctx.screws[screwIndex].color = plan.colors[index];
    });
    s.shuffleTokens = Math.max(0, s.shuffleTokens - 1);
    clearTutorialCue();
    closeModal({ restoreFocus: false });
    // Recolour the remaining bolt heads in place. Rebuilding the board here
    // would reset the physical plates and make a shuffle feel like a restart.
    plan.remaining.forEach((screwIndex, index) => {
      const button = screwEls.get(screwIndex);
      if (button) paintScrewColor(button, plan.colors[index]);
    });
    renderToolboxes();
    renderDock();
    updateExposure(false);
    updateHud();
    updateControls();
    playSound('ui');
    haptic([10, 25, 10]);
    showToast('Bolts shuffled — a safe route was found.');
  }

  function requestShuffle() {
    if (!session) return;
    const s = session;
    if (s.won || s.failed) return;
    const plan = findSafeShuffle(s);
    if (!plan) {
      playSound('stuck');
      showToast('No safe shuffle found from this position.');
      return;
    }
    if (s.shuffleTokens > 0) {
      applyShufflePlan(s, plan);
      return;
    }
    openModal({
      kicker: 'BOOSTER REFILL',
      title: 'Shuffle is empty',
      body:
        '<p>Watch a short rewarded ad to get <strong>+1 Shuffle</strong> for this attempt.</p>' +
        '<p>The game will only accept a shuffle that its solver can prove is still beatable.</p>',
      actions: [
        {
          label: 'Watch ad · +1 Shuffle',
          className: 'btn-primary',
          onClick: async () => {
            const rewarded = await Ads.showRewarded('shuffle_refill');
            if (!rewarded || session !== s || s.won || s.failed) {
              if (session === s && s.failed) showFailModal();
              return;
            }
            s.shuffleTokens += 1;
            applyShufflePlan(s, plan);
          }
        },
        { label: 'Not now', className: 'btn-secondary' }
      ],
      dismissible: true
    });
  }

  async function requestExtraHole() {
    const s = session;
    if (!s || s.won) return;
    if (s.extraHoleUsed) {
      showToast('The 6th holding hole is already unlocked for this level.');
      return;
    }
    const rewarded = await Ads.showRewarded('extra_hole');
    if (!rewarded || session !== s) {
      if (session === s && s.failed) showFailModal();
      return;
    }
    if (s.extraHoleUsed) return;
    s.extraHoleUsed = true;
    s.state.capacity = Math.min(L.MAX_DOCK_CAPACITY, s.state.capacity + 1);
    s.failed = false;
    s.tutorialTarget = -1;
    renderDock();
    updateControls();
    closeModal({ restoreFocus: false });
    playSound('box');
    haptic([12, 24]);
    showToast('6th holding hole unlocked for this level.');
  }

  async function requestRevive() {
    const s = session;
    if (!s || s.won) return;
    if (!s.failed) {
      return;
    }
    if (s.reviveUsed) {
      showFailModal();
      return;
    }
    const rewarded = await Ads.showRewarded('revive');
    if (!rewarded || session !== s) {
      if (session === s && s.failed) showFailModal();
      return;
    }
    s.reviveUsed = true;
    s.state.dock.splice(0, Math.min(3, s.state.dock.length));
    // Revive is a one-way rescue: snapshots from before it could otherwise put
    // the cleared docked bolts back. Keep the run moving forward.
    s.history.length = 0;
    s.failed = false;
    s.tutorialTarget = -1;
    renderDock();
    renderToolboxes();
    updateExposure(false);
    updateControls();
    closeModal({ restoreFocus: false });
    playSound('box');
    haptic([15, 30, 15]);
    showToast('Revived — three docked bolts cleared.');
  }

  // ---------------------------------------------------------------------
  // Failure modal
  // ---------------------------------------------------------------------

  function showFailModal() {
    const s = session;
    if (!s || s.won || !s.failed || modalState.open) return;

    const actions = [];
    if (!s.reviveUsed) {
      actions.push({
        label: 'Revive · Watch Ad',
        className: 'btn-primary',
        onClick: async () => {
          await requestRevive();
        }
      });
    }
    if (!s.extraHoleUsed) {
      actions.push({
        label: 'Extra Hole · Watch Ad',
        className: actions.length ? 'btn-reward' : 'btn-primary',
        onClick: async () => {
          await requestExtraHole();
        }
      });
    }
    if (s.undoTokens > 0 && s.history.length) {
      actions.push({
        label: `Undo last move (${s.undoTokens})`,
        className: 'btn-secondary',
        onClick: () => performUndo(s)
      });
    }
    actions.push({
      label: 'Restart level',
      className: actions.length ? 'btn-quiet' : 'btn-primary',
      onClick: () => askRestart()
    });

    openModal({
      kicker: 'OUT OF SPACE',
      title: 'Dock Full!',
      body:
        '<p>All five holding holes are full. Revive to clear three docked bolts, or unlock a sixth hole and keep playing.</p>' +
        '<p><strong>Tip:</strong> finishing a toolbox opens the next one and can pull matching docked bolts out of the dock.</p>',
      actions,
      dismissible: false,
      cardClass: 'fail-card'
    });
  }

  // ---------------------------------------------------------------------
  // Winning + ads between levels
  // ---------------------------------------------------------------------

  function handleWin(s) {
    if (!s || session !== s || s.winRewarded) return;
    s.winRewarded = true;
    const def = s.def;

    progress.coins += WIN_COINS;
    s.coinsEarned += WIN_COINS;
    progress.cleared[def.id] = true;
    if (def.id < TOTAL) {
      progress.unlocked = Math.max(progress.unlocked, def.id + 1);
    }
    progress.unlocked = Math.max(1, Math.min(TOTAL, progress.unlocked));
    progress.totalWins = (progress.totalWins || 0) + 1;
    saveProgress();
    updateCoinDisplays();
    winsSinceInterstitial += 1;

    playSound('win');
    haptic([20, 40, 20, 40, 70]);
    spawnConfetti();
    els.screenFlash.classList.remove('flash');
    void els.screenFlash.offsetWidth;
    els.screenFlash.classList.add('flash');

    showWinModal(s);
  }

  function showWinModal(s) {
    if (!s || session !== s) return;
    const def = s.def;
    const finalLevel = def.id === TOTAL;
    const doubledText = s.doubled
      ? '<div class="win-meta">2× bonus included</div>'
      : `<div class="win-meta">Dock: ${s.state.dock.length}/${s.state.capacity} · ${s.state.capacity === L.DOCK_CAPACITY ? '5 holding holes' : '6 holding holes'}</div>`;

    const body =
      `<div class="win-coins"><span class="coin-icon" aria-hidden="true">✦</span><strong>+${s.coinsEarned}</strong><small>coins</small></div>` +
      doubledText +
      (finalLevel
        ? `<p style="margin-top:18px">That is all ${TOTAL} levels cleared. Replay for more coins or wait for the next content update.</p>`
        : '');

    const actions = [
      {
        label: finalLevel ? 'Back to menu' : 'Next Level',
        className: 'btn-primary',
        onClick: async () => {
          await maybeShowInterstitial(def.id, s);
          if (finalLevel) {
            setScreen('menu');
            return;
          }
          startLevel(Math.min(TOTAL, def.id + 1));
        }
      }
    ];

    if (!s.doubled) {
      actions.push({
        label: '2× Coins (Ad)',
        className: 'btn-reward',
        onClick: async () => {
          const rewarded = await Ads.showRewarded('double_coins');
          if (rewarded && session === s && s.won && !s.doubled) {
            s.doubled = true;
            s.coinsEarned += WIN_COINS;
            progress.coins += WIN_COINS;
            saveProgress();
            updateCoinDisplays();
            playSound('coin');
            haptic([12, 24]);
          }
          if (session === s && s.won) showWinModal(s);
        }
      });
    }

    actions.push({
      label: 'Challenge a Friend',
      className: 'btn-secondary',
      keepOpen: true,
      onClick: () => shareChallenge({
        levelId: def.id,
        levelName: def.name,
        moves: s.moves
      })
    });

    actions.push({
      label: 'Levels',
      className: 'btn-secondary',
      onClick: () => setScreen('levels')
    });
    actions.push({
      label: 'Replay',
      className: 'btn-quiet',
      onClick: () => startLevel(def.id)
    });

    openModal({
      kicker: finalLevel ? 'ALL LEVELS CLEAR' : 'NICE WORK',
      title: finalLevel ? `You finished all ${TOTAL}!` : 'Level cleared!',
      body,
      actions,
      dismissible: false,
      keepPreviousFocus: true,
      cardClass: 'win-card'
    });
  }

  async function maybeShowInterstitial(levelId, s) {
    if (levelId <= 2) return false;
    if (s && s.doubled) return false;
    if (winsSinceInterstitial < INTERSTITIAL_EVERY_WINS) return false;
    const now = Date.now();
    if (now - lastInterstitialAt < INTERSTITIAL_COOLDOWN_MS) return false;
    lastInterstitialAt = now;
    const shown = await Ads.showInterstitial('level_complete');
    if (shown) winsSinceInterstitial = 0;
    return shown;
  }

  // ---------------------------------------------------------------------
  // Pause, restart, quit, settings, daily, how-to
  // ---------------------------------------------------------------------

  function openPause() {
    if (!session || session.won || session.failed) return;
    openModal({
      kicker: 'PAUSED',
      title: `Level ${session.def.id} · ${session.def.name}`,
      body: '<p>No timer. The toolboxes will wait.</p>',
      actions: [
        {
          label: 'Keep playing',
          className: 'btn-primary'
        },
        {
          label: 'Restart level',
          className: 'btn-secondary',
          onClick: askRestart
        },
        {
          label: 'How to play',
          className: 'btn-secondary',
          onClick: () => openHowTo()
        },
        {
          label: 'Quit to menu',
          className: 'btn-quiet',
          onClick: confirmQuit
        }
      ],
      dismissible: true
    });
  }

  function askRestart() {
    if (!session) return;
    const defId = session.def.id;
    openModal({
      kicker: 'RESTART',
      title: 'Start this level again?',
      body: '<p>All moves and boosters from this attempt will be cleared. Coins already earned stay safe.</p>',
      actions: [
        {
          label: 'Restart',
          className: 'btn-primary',
          onClick: () => startLevel(defId)
        },
        {
          label: 'Keep playing',
          className: 'btn-secondary'
        }
      ],
      dismissible: true
    });
  }

  function confirmQuit() {
    if (!session) return;
    openModal({
      kicker: 'QUIT LEVEL',
      title: 'Leave this level?',
      body: '<p>Progress in this attempt will be lost. Cleared levels, coins and daily streak are safe.</p>',
      actions: [
        {
          label: 'Quit to menu',
          className: 'btn-danger',
          onClick: () => {
            clearTutorialCue();
            destroyBoardPhysics();
            session = null;
            setScreen('menu');
            showToast('Back at the menu.');
          }
        },
        {
          label: 'Stay',
          className: 'btn-secondary'
        }
      ],
      dismissible: true
    });
  }

  function openHowTo(options) {
    const firstTime = !!(options && options.firstTime);
    const onDone = options && typeof options.onDone === 'function' ? options.onDone : null;
    const example = (colorId) => {
      const c = L.COLOR_BY_ID[colorId];
      return `<span class="example-bolt" style="--ex:${c.hex};--ex-dark:${c.dark}">${c.glyph}</span>`;
    };
    const body =
      '<div class="how-steps">' +
      '<div class="how-step"><div class="how-step-num">1</div><div class="how-step-copy"><strong>Unscrew a visible bolt</strong>Tap a bright bolt. A bolt covered by another plate is dimmed and cannot be tapped.</div></div>' +
      '<div class="how-step"><div class="how-step-num">2</div><div class="how-step-copy"><strong>Fill the open toolboxes</strong>Two toolboxes are open at a time. Every toolbox needs three matching bolts. When one is full it leaves and the next toolbox opens. <span class="example-bolts" aria-hidden="true">' + example('coral') + example('coral') + example('coral') + '</span></div></div>' +
      '<div class="how-step"><div class="how-step-num">3</div><div class="how-step-copy"><strong>Use the five holding holes</strong>No matching open toolbox? The bolt waits in a holding hole. It jumps into its toolbox when that colour opens.</div></div>' +
      '<div class="how-step"><div class="how-step-num">4</div><div class="how-step-copy"><strong>Do not fill every hole</strong>If all five holding holes fill up, the level is over. Revive with a rewarded ad, unlock a sixth hole, or restart.</div></div>' +
      '<div class="how-step"><div class="how-step-num">5</div><div class="how-step-copy"><strong>Clear the board</strong>Drop every plate to win 25 coins. An optional rewarded ad can double the coins.</div></div>' +
      '</div>';

    openModal({
      kicker: firstTime ? 'QUICK TOUR' : 'HOW TO PLAY',
      title: firstTime ? 'How PinGlass works' : 'Solve the glass',
      body,
      actions: [
        {
          label: firstTime ? 'Let’s play' : 'Got it',
          className: 'btn-primary',
          onClick: onDone || undefined
        }
      ],
      dismissible: !firstTime
    });
  }

  function setSoundEnabled(enabled) {
    progress.sound = !!enabled;
    saveProgress();
    updateHomeToggles();
    if (progress.sound) playSound('ui');
  }

  function setVibrationEnabled(enabled) {
    progress.vibration = !!enabled;
    saveProgress();
    updateHomeToggles();
    if (progress.vibration) haptic(18);
  }

  function openSettings() {
    openModal({
      kicker: 'SETTINGS',
      title: 'Make it yours',
      body:
        '<div class="setting-row">' +
        '<div><strong>Sound effects</strong><span>Short taps and chimes. Off means silent.</span></div>' +
        `<button id="settingSound" class="setting-toggle${progress.sound ? ' on' : ''}" type="button">${progress.sound ? 'ON' : 'OFF'}</button>` +
        '</div>' +
        '<div class="setting-row">' +
        '<div><strong>Vibration</strong><span>Small haptic taps on moves and wins.</span></div>' +
        `<button id="settingVibration" class="setting-toggle${progress.vibration ? ' on' : ''}" type="button">${progress.vibration ? 'ON' : 'OFF'}</button>` +
        '</div>' +
        '<div class="setting-row">' +
        '<div><strong>Privacy options</strong><span>Advertising consent choices. Available after AdMob is connected.</span></div>' +
        '<button id="settingPrivacy" class="setting-toggle" type="button">OPEN</button>' +
        '</div>' +
        '<div class="setting-row">' +
        '<div><strong>Remove ads</strong><span>A paid ad-free option is planned for a later update.</span></div>' +
        '<button class="setting-toggle" type="button" disabled>SOON</button>' +
        '</div>' +
        '<div class="setting-row">' +
        '<div><strong>Reset progress</strong><span>Clear every level, coin, streak and setting on this device.</span></div>' +
        '<button id="settingReset" class="setting-toggle reset-toggle" type="button">RESET</button>' +
        '</div>',
      actions: [
        {
          label: 'Done',
          className: 'btn-primary'
        }
      ],
      dismissible: true
    });

    const soundToggle = $('settingSound');
    if (soundToggle) {
      soundToggle.addEventListener('click', () => {
        setSoundEnabled(!progress.sound);
        soundToggle.classList.toggle('on', progress.sound);
        soundToggle.textContent = progress.sound ? 'ON' : 'OFF';
      });
    }
    const vibrationToggle = $('settingVibration');
    if (vibrationToggle) {
      vibrationToggle.addEventListener('click', () => {
        setVibrationEnabled(!progress.vibration);
        vibrationToggle.classList.toggle('on', progress.vibration);
        vibrationToggle.textContent = progress.vibration ? 'ON' : 'OFF';
      });
    }
    const privacyButton = $('settingPrivacy');
    if (privacyButton) {
      privacyButton.addEventListener('click', () => {
        closeModal({ restoreFocus: false });
        openPrivacyOptions();
      });
    }
    const resetButton = $('settingReset');
    if (resetButton) {
      resetButton.addEventListener('click', () => {
        closeModal({ restoreFocus: false });
        openResetConfirm();
      });
    }
  }

  async function openPrivacyOptions() {
    try {
      if (await Ads.showPrivacyOptions()) return;
    } catch (error) {
      console.warn('[BoltJam] Privacy options are unavailable in this build.', error);
    }
    openModal({
      kicker: 'PRIVACY',
      title: 'Privacy options',
      body:
        '<p>This browser prototype does not load real ads or collect personal data.</p>' +
        '<p>After AdMob and the UMP consent form are connected in the Android build, this is where you will be able to review or change your advertising consent choices.</p>',
      actions: [
        {
          label: 'Got it',
          className: 'btn-primary'
        }
      ],
      dismissible: true
    });
  }

  function openResetConfirm() {
    openModal({
      kicker: 'RESET PROGRESS',
      title: 'Erase all progress?',
      body: '<p>This clears every cleared level, coin balance, daily streak and setting on this device. It cannot be undone.</p>',
      actions: [
        {
          label: 'Erase everything',
          className: 'btn-danger',
          onClick: () => {
            progress = defaultProgress();
            saveProgress();
            destroyBoardPhysics();
            session = null;
            setScreen('menu');
            showToast('Progress cleared.');
          }
        },
        {
          label: 'Keep my progress',
          className: 'btn-secondary',
          onClick: () => openSettings()
        }
      ],
      dismissible: true
    });
  }

  function buildChallengeMessage(details) {
    const cleared = clearedCount();
    if (details && details.levelId) {
      const levelText = `Level ${details.levelId} (${details.levelName})`;
      const movesText = details.moves ? ` in ${details.moves} moves` : '';
      return {
        title: 'PinGlass: Color Screw Puzzle',
        text: `I just cleared ${levelText}${movesText} in PinGlass! Think you can keep the 5 holding holes clear? Try to beat me:`,
        url: PLAY_STORE_URL
      };
    }
    const progressText = cleared > 0
      ? `I have cleared ${cleared} of ${TOTAL} levels in PinGlass!`
      : 'Check out PinGlass: Color Screw Puzzle — 120 satisfying glass-plate screw puzzles with zero timers!';
    return {
      title: 'PinGlass: Color Screw Puzzle',
      text: `${progressText} Can you beat my score?`,
      url: PLAY_STORE_URL
    };
  }

  async function copyTextFallback(value) {
    if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
      try {
        await navigator.clipboard.writeText(value);
        return true;
      } catch (error) {
        // Fall back to execCommand below.
      }
    }
    try {
      const area = document.createElement('textarea');
      area.value = value;
      area.setAttribute('readonly', '');
      area.style.position = 'fixed';
      area.style.opacity = '0';
      document.body.appendChild(area);
      area.select();
      const copied = document.execCommand('copy');
      area.remove();
      return copied;
    } catch (error) {
      return false;
    }
  }

  async function shareChallenge(details) {
    const payload = buildChallengeMessage(details);
    const fullText = `${payload.text} ${payload.url}`;
    try {
      if (window.PinGlassShare && typeof window.PinGlassShare.share === 'function') {
        const modeUsed = await window.PinGlassShare.share(payload);
        if (modeUsed) {
          showToast('Challenge shared!');
          return true;
        }
      } else if (navigator.share && typeof navigator.share === 'function') {
        await navigator.share(payload);
        showToast('Challenge shared!');
        return true;
      }
    } catch (error) {
      if (error && error.name === 'AbortError') return false;
    }
    const copied = await copyTextFallback(fullText);
    showToast(copied ? 'Challenge copied! Send it to friends.' : 'Share link ready on Google Play.');
    return copied;
  }

  function claimDailyReward() {
    const daily = dailyState();
    if (!daily.available) {
      showToast('Daily reward already claimed. Come back tomorrow.');
      return;
    }
    progress.coins += daily.reward;
    progress.dailyStreak = daily.nextStreak;
    progress.lastDailyClaim = todayKey();
    saveProgress();
    updateCoinDisplays();
    refreshMenu();
    playSound('coin');
    haptic([10, 20]);
    showToast(`Day ${daily.nextStreak} reward: +${daily.reward} coins`);
  }

  // ---------------------------------------------------------------------
  // Confetti
  // ---------------------------------------------------------------------

  function spawnConfetti() {
    if (!els.confetti) return;
    const colors = ['#ff5b6e', '#ffb02e', '#7bd94b', '#23cfc2', '#9d7bff', '#ff78c4', '#ffd463'];
    els.confetti.innerHTML = '';
    for (let i = 0; i < 46; i += 1) {
      const piece = document.createElement('span');
      piece.className = 'confetti-piece';
      piece.style.left = `${Math.random() * 100}%`;
      piece.style.background = colors[i % colors.length];
      piece.style.animationDuration = `${1.5 + Math.random() * 1.3}s`;
      piece.style.animationDelay = `${Math.random() * 0.45}s`;
      piece.style.width = `${7 + Math.random() * 8}px`;
      piece.style.height = `${11 + Math.random() * 12}px`;
      els.confetti.appendChild(piece);
    }
    window.setTimeout(() => {
      if (els.confetti) els.confetti.innerHTML = '';
    }, 3200);
  }

  // ---------------------------------------------------------------------
  // Events
  // ---------------------------------------------------------------------

  function bindEvents() {
    window.addEventListener('resize', fitStage);
    window.addEventListener('orientationchange', () => {
      window.setTimeout(fitStage, 80);
    });

    els.btnPlay.addEventListener('click', () => {
      playSound('ui');
      startLevel(Number(els.btnPlay.dataset.nextLevel) || currentPlayId());
    });
    els.btnDaily.addEventListener('click', () => {
      playSound('ui');
      claimDailyReward();
    });
    els.btnLevels.addEventListener('click', () => {
      playSound('ui');
      setScreen('levels');
    });
    els.btnHow.addEventListener('click', () => {
      playSound('ui');
      openHowTo();
    });
    els.btnSettings.addEventListener('click', () => {
      playSound('ui');
      openSettings();
    });
    if (els.btnShareMenu) {
      els.btnShareMenu.addEventListener('click', () => {
        playSound('ui');
        shareChallenge();
      });
    }
    els.btnMenuSound.addEventListener('click', () => {
      setSoundEnabled(!progress.sound);
    });
    els.btnMenuVibration.addEventListener('click', () => {
      setVibrationEnabled(!progress.vibration);
    });
    els.btnLevelsBack.addEventListener('click', () => {
      playSound('ui');
      setScreen('menu');
    });

    els.levelGrid.addEventListener('click', (event) => {
      const tile = event.target.closest('.level-tile');
      if (!tile || tile.disabled) return;
      const id = Number(tile.dataset.level);
      if (!Number.isInteger(id)) return;
      playSound('ui');
      startLevel(id);
    });

    els.btnPause.addEventListener('click', () => {
      playSound('ui');
      openPause();
    });
    els.btnHelpGame.addEventListener('click', () => {
      playSound('ui');
      openHowTo();
    });
    els.board.addEventListener('click', handleScrewClick);
    els.dock.addEventListener('click', (event) => {
      if (!event.target.closest('.dock-slot.locked')) return;
      playSound('ui');
      requestExtraHole();
    });
    els.btnUndo.addEventListener('click', () => {
      playSound('ui');
      requestUndo();
    });
    els.btnExtraHole.addEventListener('click', () => {
      playSound('ui');
      requestExtraHole();
    });
    els.btnShuffle.addEventListener('click', () => {
      playSound('ui');
      requestShuffle();
    });

    els.modalOverlay.addEventListener('click', (event) => {
      if (event.target === els.modalOverlay) dismissModal();
    });
    els.modalOverlay.addEventListener('keydown', (event) => {
      if (event.key !== 'Tab' || !modalState.open) return;
      const focusable = els.modal.querySelectorAll(
        'button:not([disabled]), [href], input, select, textarea, [tabindex]:not([tabindex="-1"])'
      );
      if (!focusable.length) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    });

    document.addEventListener('keydown', (event) => {
      if (event.key !== 'Escape') return;
      if (modalState.open) {
        if (modalState.dismissible) dismissModal();
        return;
      }
      if (currentScreen === 'game' && session && !session.won && !session.failed) {
        openPause();
      } else if (currentScreen === 'levels') {
        setScreen('menu');
      }
    });

    // Stop long-press menus from interrupting play on phones.
    els.stage.addEventListener('contextmenu', (event) => {
      event.preventDefault();
    });
  }

  // ---------------------------------------------------------------------
  // Boot
  // ---------------------------------------------------------------------

  function init() {
    fitStage();
    bindEvents();
    Ads.initialize().catch(() => {});
    refreshMenu();
    setScreen('menu');
    fitStage();
    if (Ads.isDemo()) {
      console.info('[PinGlass] Running with DEMO ad placeholders. No ad network is connected.');
    }
  }

  init();
})();
