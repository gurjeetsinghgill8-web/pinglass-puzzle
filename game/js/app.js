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
  const IAP = window.PinGlassIAP || null;
  const Physics = window.PinGlassPhysics || null;
  const TOTAL = LEVELS.length;
  const STORAGE_KEY = 'pinglass.progress.v2';
  const LEGACY_STORAGE_KEYS = ['pinglass.progress.v1', 'boltjam.progress.v2'];
  const PLAY_STORE_URL = 'https://play.google.com/store/apps/details?id=com.gurjeetgill.pinglass';
  const INTERSTITIAL_COOLDOWN_MS = 90000;
  const INTERSTITIAL_EVERY_WINS = 3;
  const MAX_UNDO_HISTORY = 80;
  const DAILY_REWARDS = [10, 15, 20, 25, 30, 40, 50];
  const STARTER_COINS = 100;
  const STARTER_BOOSTERS = { undo: 3, drill: 2, shuffle: 2, extraHole: 1 };
  const BOOSTER_KEYS = ['undo', 'drill', 'shuffle', 'extraHole'];
  const BOOSTER_PRICES = { undo: 60, drill: 100, shuffle: 80, extraHole: 120, revive: 150 };
  const BOOSTER_LABELS = { undo: 'Undo', drill: 'Drill', shuffle: 'Shuffle', extraHole: 'Extra Hole', revive: 'Revive' };
  const WIN_COINS = { normal: 25, hard: 50, boss: 75, replay: 10, streakBonus: 10 };
  const STREAK_BONUS_AT = 3;
  const AD_COIN_REWARD = 50;
  const AD_COIN_DAILY_LIMIT = 3;
  const SHOP_BUNDLES = [
    { id: 'undo3', label: '+3 Undo', cost: 150, add: { undo: 3 } },
    { id: 'drill2', label: '+2 Drill', cost: 180, add: { drill: 2 } },
    { id: 'shuffle2', label: '+2 Shuffle', cost: 140, add: { shuffle: 2 } },
    { id: 'starter', label: 'Starter Bundle (+2 each)', cost: 350, add: { undo: 2, drill: 2, shuffle: 2, extraHole: 2 } }
  ];
  const DIFFICULTY_LABELS = { hard: 'HARD', boss: 'SUPER HARD' };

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
    menuStreak: $('menuStreak'),
    playDifficulty: $('playDifficulty'),
    btnShopMenu: $('btnShopMenu'),
    btnShopHud: $('btnShopHud'),
    hudStreak: $('hudStreak'),
    hudDifficulty: $('hudDifficulty'),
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
    btnDrill: $('btnDrill'),
    btnExtraHole: $('btnExtraHole'),
    btnShuffle: $('btnShuffle'),
    undoBadge: $('undoBadge'),
    drillBadge: $('drillBadge'),
    shuffleBadge: $('shuffleBadge'),
    extraHoleBadge: $('extraHoleBadge'),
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
      coins: STARTER_COINS,
      dailyStreak: 0,
      lastDailyClaim: '',
      sound: true,
      vibration: true,
      tutorialSeen: false,
      totalWins: 0,
      winStreak: 0,
      removeAds: false,
      boosters: { ...STARTER_BOOSTERS },
      adCoinsDate: '',
      adCoinsCount: 0
    };
  }

  function normalizeBoosters(raw) {
    if (!raw || typeof raw !== 'object') return { ...STARTER_BOOSTERS };
    return Object.fromEntries(
      BOOSTER_KEYS.map((key) => [key, Math.max(0, Number.parseInt(raw[key], 10) || 0)])
    );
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
    if (raw.coins != null) p.coins = Math.max(0, Number.parseInt(raw.coins, 10) || 0);
    p.dailyStreak = Math.max(0, Number.parseInt(raw.dailyStreak, 10) || 0);
    p.lastDailyClaim = typeof raw.lastDailyClaim === 'string' ? raw.lastDailyClaim : '';
    if (typeof raw.sound === 'boolean') p.sound = raw.sound;
    if (typeof raw.vibration === 'boolean') p.vibration = raw.vibration;
    if (typeof raw.tutorialSeen === 'boolean') p.tutorialSeen = raw.tutorialSeen;
    p.totalWins = Math.max(0, Number.parseInt(raw.totalWins, 10) || 0);
    p.winStreak = Math.max(0, Number.parseInt(raw.winStreak, 10) || 0);
    p.removeAds = raw.removeAds === true;
    p.boosters = normalizeBoosters(raw.boosters);
    p.adCoinsDate = typeof raw.adCoinsDate === 'string' ? raw.adCoinsDate : '';
    p.adCoinsCount = Math.max(0, Number.parseInt(raw.adCoinsCount, 10) || 0);
    if (p.adCoinsDate !== todayKey()) p.adCoinsCount = 0;
    p.version = 2;
    return p;
  }

  function loadProgress() {
    // If the current save is unreadable JSON, fall through to a legacy save
    // rather than discarding the player's progress on the spot.
    for (const key of [STORAGE_KEY, ...LEGACY_STORAGE_KEYS]) {
      try {
        const raw = window.localStorage.getItem(key);
        if (!raw) continue;
        return normalizeProgress(JSON.parse(raw));
      } catch (error) {
        console.warn(`[PinGlass] Could not read saved progress from ${key}.`, error);
      }
    }
    return defaultProgress();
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

  function updateStreakDisplays() {
    const streak = progress.winStreak || 0;
    if (els.menuStreak) {
      const strong = els.menuStreak.querySelector('strong');
      if (strong) strong.textContent = String(streak);
      els.menuStreak.classList.toggle('hot', streak >= STREAK_BONUS_AT);
    }
    if (els.hudStreak) {
      const strong = els.hudStreak.querySelector('strong');
      if (strong) strong.textContent = String(streak);
      els.hudStreak.classList.toggle('hot', streak >= STREAK_BONUS_AT);
    }
  }

  function updateBoosterDisplays() {
    const b = progress.boosters;
    const entries = [
      ['undo', els.undoBadge],
      ['drill', els.drillBadge],
      ['shuffle', els.shuffleBadge],
      ['extraHole', els.extraHoleBadge]
    ];
    for (const [key, badge] of entries) {
      if (!badge) continue;
      const count = b[key] || 0;
      badge.textContent = String(count);
      badge.classList.toggle('is-ad', count <= 0);
    }
  }

  function difficultyLabel(difficulty) {
    return DIFFICULTY_LABELS[difficulty] || '';
  }

  function setDifficultyTag(el, difficulty) {
    if (!el) return;
    const label = difficultyLabel(difficulty);
    el.textContent = label;
    el.hidden = !label;
    el.classList.toggle('boss', difficulty === 'boss');
    el.classList.toggle('hard', difficulty === 'hard');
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
  let drillMode = false;
  let shopReturn = null;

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
        case 'ice':
          // Dry crystalline tap for a frozen bolt.
          tone(ctx, 1760, 0, 0.045, 'square', 0.018, 980);
          tone(ctx, 2640, 0.018, 0.09, 'sine', 0.028, 2140);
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
    if (drillMode) setDrillMode(false);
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
        drill_refill: '+1 Drill',
        coin_shop: '+50 coins',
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

  if (IAP) {
    IAP.setMode(IAP.isNativePlatform && IAP.isNativePlatform() ? 'native' : 'demo');
    IAP.setDemoHandlers({
      purchase: (sku, item) => openDemoPurchase(sku, item)
    });
  }

  // ---------------------------------------------------------------------
  // Screen switching + menu
  // ---------------------------------------------------------------------

  function refreshMenu() {
    const next = firstIncompleteId();
    const id = next || 1;
    const nextDef = LEVELS.find((level) => level.id === id);
    els.btnPlay.dataset.nextLevel = String(id);
    els.playSub.textContent = next ? `Level ${id}` : 'All levels cleared';
    setDifficultyTag(els.playDifficulty, nextDef && nextDef.difficulty);

    const daily = dailyState();
    els.btnDaily.disabled = !daily.available;
    els.btnDaily.classList.toggle('claimed', !daily.available);
    const daySevenBonus = daily.nextStreak >= DAILY_REWARDS.length ? ' +1 Drill +1 Undo' : '';
    els.dailySub.textContent = daily.available
      ? `Day ${daily.nextStreak} · +${daily.reward} coins${daySevenBonus}`
      : `Claimed today · Day ${daily.streak} streak`;

    els.menuLevelCount.textContent = String(TOTAL);
    updateCoinDisplays();
    updateStreakDisplays();
    updateBoosterDisplays();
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
      const difficulty = level.difficulty === 'hard' || level.difficulty === 'boss'
        ? level.difficulty
        : '';
      const classes = [
        'level-tile',
        completed ? 'completed' : '',
        locked ? 'locked' : '',
        isCurrent ? 'current' : '',
        difficulty ? `difficulty-${difficulty}` : ''
      ].filter(Boolean).join(' ');

      const meta = locked ? 'Locked' : level.name;
      const stateText = locked ? ' Locked.' : completed ? ' Cleared.' : ' Not cleared yet.';
      const label = `Level ${level.id}: ${level.name}.${stateText}`;
      const check = completed ? '✓' : '';
      const difficultyTag = difficulty
        ? `<span class="tile-difficulty ${difficulty}">${difficultyLabel(difficulty)}</span>`
        : '';

      return (
        `<button class="${classes}" type="button" data-level="${level.id}"` +
        `${locked ? ' disabled' : ''} aria-label="${label}">` +
        `<span class="tile-num">${pad2(level.id)}</span>` +
        difficultyTag +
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

    if (options && options.resetStreak && progress.winStreak > 0) {
      progress.winStreak = 0;
      saveProgress();
      updateStreakDisplays();
    }

    const oldSession = session;
    if (oldSession && oldSession.tutorialTimer) window.clearTimeout(oldSession.tutorialTimer);
    clearTutorialCue();
    setDrillMode(false);

    const ctx = L.buildLevel(def);
    const newSession = {
      def,
      ctx,
      state: L.freshState(ctx),
      history: [],
      extraHoleUsed: false,
      reviveUsed: false,
      moves: 0,
      won: false,
      failed: false,
      winRewarded: false,
      coinsEarned: 0,
      doubled: false,
      streakBeforeFail: 0,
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
    setDifficultyTag(els.hudDifficulty, session.def.difficulty);
    updateCoinDisplays();
    updateStreakDisplays();
  }

  function updateControls() {
    const s = session;
    const playing = !!s && !s.won && !s.failed;
    const exposed = s ? L.exposedScrews(s.ctx, s.state) : [];
    els.btnUndo.disabled = !playing || !s.history.length;
    els.btnDrill.disabled = !playing || exposed.length === 0;
    els.btnExtraHole.disabled = !playing || s.extraHoleUsed;
    els.btnShuffle.disabled = !playing;
    els.btnPause.disabled = !s || s.won || s.failed;
    els.btnHelpGame.disabled = !s || s.won || s.failed;
    // Keep the HUD shop trigger out of the 480ms window between a failing move
    // and the fail modal, otherwise the shop can swallow the modal.
    if (els.btnShopHud) els.btnShopHud.disabled = !playing;
    updateBoosterDisplays();
  }

  function paintScrewColor(button, colorId) {
    const color = L.COLOR_BY_ID[colorId];
    if (!color) return;
    button.style.setProperty('--bolt', color.hex);
    button.style.setProperty('--bolt-dark', color.dark);
    button.style.setProperty('--bolt-light', color.light);
    button.dataset.color = colorId;
    button.setAttribute('aria-label', `${color.name} bolt. Tap to unscrew.`);
    const glyph = button.querySelector('.screw-glyph');
    if (glyph) glyph.textContent = color.glyph;
    button.classList.remove('mystery');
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
        const badge = document.createElement('span');
        badge.className = 'obstacle-badge';
        badge.setAttribute('aria-hidden', 'true');
        badge.hidden = true;
        button.appendChild(badge);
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
      const screw = s.ctx.screws[index];
      const blocked = L.isMoveBlockedReason(s.ctx, s.state, index);
      const exposed = blocked === null;
      const wasBlocked = button.getAttribute('aria-disabled') === 'true';
      const uncovered = L.isUncovered(s.ctx, index, s.state.removed);
      const iceLeft = L.getIceLeft(s.ctx, index, s.state);
      const locked = screw.lockedBy != null && !s.state.removed[screw.lockedBy];
      const bombLimit = L.bombLimitFor(screw, s.state);
      const bombLeft = bombLimit == null ? null : Math.max(0, bombLimit - (s.state.moveCount || 0));
      const mysteryHidden = !!screw.mystery && !uncovered;
      const wasMystery = button.classList.contains('mystery');

      button.classList.toggle('covered', blocked === 'covered');
      button.classList.toggle('ice', iceLeft > 0);
      button.classList.toggle('locked', locked);
      button.classList.toggle('bomb', bombLimit != null);
      button.dataset.key = screw.lockedBy == null ? '' : String(screw.lockedBy);

      if (mysteryHidden) {
        if (!wasMystery) {
          button.classList.add('mystery');
          const glyph = button.querySelector('.screw-glyph');
          if (glyph) glyph.textContent = '?';
          button.setAttribute('aria-label', 'Mystery bolt. Uncover it to reveal its colour.');
        }
      } else if (wasMystery) {
        button.classList.remove('mystery');
        paintScrewColor(button, screw.color);
        if (animateReveal) {
          button.classList.remove('reveal');
          void button.offsetWidth;
          button.classList.add('reveal');
          window.setTimeout(() => button.classList.remove('reveal'), 700);
        }
      }

      const badge = button.querySelector('.obstacle-badge');
      if (badge) {
        let text = '';
        if (iceLeft > 0) text = `❄️${iceLeft}`;
        else if (locked) text = '🔒';
        else if (bombLimit != null) text = `💣${bombLeft}`;
        badge.textContent = text;
        badge.hidden = !text;
      }

      // Blocked bolts stay tappable so the player gets an explanation instead
      // of a dead tap. The rules still refuse the move (see makeMove).
      button.disabled = false;
      button.setAttribute('aria-disabled', String(!exposed));
      if (animateReveal && wasBlocked && !wasMystery && exposed && !mysteryHidden) {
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
          '<button type="button" class="dock-slot locked" data-dock-locked="1" aria-label="Unlock the 5th holding hole with the Extra Hole booster">' +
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
      const exposed = L.exposedScrews(s.ctx, s.state);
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
    const reason = L.isMoveBlockedReason(s.ctx, s.state, index);
    const shake = (el) => {
      if (!el) return;
      el.classList.remove('blocked-shake');
      void el.offsetWidth;
      el.classList.add('blocked-shake');
      window.setTimeout(() => el.classList.remove('blocked-shake'), 420);
    };

    if (reason === 'ice') {
      shake(button);
      playSound('ice');
      haptic([8, 24, 8]);
      showToast('Frozen! Unscrew other bolts to thaw.');
      return;
    }

    if (reason === 'locked') {
      const keyIndex = s.ctx.screws[index].lockedBy;
      const keyButton = screwEls.get(keyIndex);
      shake(button);
      shake(keyButton);
      if (keyButton) {
        keyButton.classList.add('key-highlight');
        window.setTimeout(() => keyButton.classList.remove('key-highlight'), 850);
      }
      playSound('clink');
      haptic([10, 15, 10]);
      showToast('Locked! Remove the key bolt first.');
      return;
    }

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
    shake(button);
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
    if (L.isMoveBlockedReason(session.ctx, session.state, index) !== null) {
      blockedBoltFeedback(index, button);
      return;
    }
    if (drillMode) {
      useDrillOnBolt(session, index, button);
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

  function setDrillMode(enabled) {
    const next = !!enabled;
    if (next) {
      if (!session || session.won || session.failed) return;
      if (L.exposedScrews(session.ctx, session.state).length === 0) {
        showToast('No exposed bolt is available for the Drill right now.');
        return;
      }
    }
    drillMode = next;
    if (els.board) els.board.classList.toggle('drill-mode', drillMode);
    if (els.btnDrill) {
      els.btnDrill.classList.toggle('active', drillMode);
      els.btnDrill.setAttribute('aria-pressed', String(drillMode));
    }
    if (drillMode) {
      playSound('ui');
      showToast('Drill ready — tap any exposed bolt.');
    }
  }

  function consumeBooster(key) {
    if ((progress.boosters[key] || 0) <= 0) return false;
    progress.boosters[key] -= 1;
    saveProgress();
    updateBoosterDisplays();
    return true;
  }

  function commitResult(s, index, result) {
    if (!s || session !== s) return;
    s.state = result.state;
    s.moves += 1;
    clearTutorialCue();
    setDrillMode(false);

    const screwButton = screwEls.get(index);
    if (screwButton) {
      screwButton.classList.add('removing');
      screwButton.classList.remove('hint-pulse', 'reveal', 'covered', 'ice', 'locked', 'mystery', 'bomb');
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
    for (const plateIndex of result.droppedPlates || []) {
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
      s.failReason = result.failReason || L.failReasonFor(s.ctx, s.state);
      s.streakBeforeFail = progress.winStreak || 0;
      if (progress.winStreak > 0) {
        progress.winStreak = 0;
        saveProgress();
      }
      updateStreakDisplays();
      playSound('fail');
      haptic([20, 30, 20]);
      updateControls();
      window.setTimeout(() => {
        if (session === s) showFailModal();
      }, 480);
    }
  }

  function makeMove(index) {
    if (!session || session.won || session.failed) return;
    const s = session;
    if (s.state.removed[index]) return;
    if (L.isMoveBlockedReason(s.ctx, s.state, index) !== null) return;

    const result = L.applyMove(s.ctx, s.state, index);
    if (!result) return;

    pushHistory(s);
    commitResult(s, index, result);
  }

  function useDrillOnBolt(s, index, button) {
    if (!s || session !== s || s.won || s.failed) return;
    if (!L.isExposed(s.ctx, index, s.state)) {
      setDrillMode(false);
      blockedBoltFeedback(index, button);
      return;
    }
    setDrillMode(false);

    const performDrill = () => {
      if (session !== s || s.won || s.failed) return;
      if (!L.isExposed(s.ctx, index, s.state)) {
        showToast('That bolt is no longer available to drill.');
        return;
      }
      const result = L.applyDrill(s.ctx, s.state, index);
      if (!result) {
        showToast('That bolt cannot be drilled right now.');
        return;
      }
      pushHistory(s);
      commitResult(s, index, result);
      showToast('Drill used — bolt sent straight to its matching toolbox.');
    };

    if (consumeBooster('drill')) {
      performDrill();
      return;
    }

    offerCoinOrAd({
      kicker: 'BOOSTER REFILL',
      title: 'Drill is empty',
      body:
        `<p>Use <strong>${BOOSTER_PRICES.drill} coins</strong> or watch a short ad to drill this bolt straight into its matching toolbox.</p>`,
      cost: BOOSTER_PRICES.drill,
      adReason: 'drill_refill',
      onUse: performDrill
    });
  }

  function offerCoinOrAd(options) {
    const { kicker, title, body, cost, adReason, onUse } = options;
    const returnTo = typeof options.returnTo === 'function' ? options.returnTo : null;
    const canAfford = progress.coins >= cost;
    const actions = [];

    if (canAfford) {
      actions.push({
        label: `Use ${cost} Coins`,
        className: 'btn-primary',
        onClick: async () => {
          if (progress.coins < cost) return;
          progress.coins -= cost;
          saveProgress();
          updateCoinDisplays();
          await onUse('coins');
        }
      });
    }
    actions.push({
      label: 'Watch Ad',
      className: actions.length ? 'btn-reward' : 'btn-primary',
      onClick: async () => {
        const rewarded = await Ads.showRewarded(adReason);
        if (!rewarded) {
          if (returnTo) returnTo();
          return;
        }
        await onUse('ad');
      }
    });
    if (options.allowShop !== false) {
      actions.push({
        label: 'Coin Shop',
        className: 'btn-secondary',
        onClick: () => openShop({ onClose: returnTo })
      });
    }
    actions.push({
      label: 'Not now',
      className: 'btn-quiet',
      onClick: () => {
        if (returnTo) returnTo();
      }
    });

    const shortfall = canAfford ? '' : ` You need ${cost - progress.coins} more coins.`;
    openModal({
      kicker: kicker || 'BOOSTER REFILL',
      title,
      body:
        body +
        `<p class="coin-balance-note">Coin balance: <strong>${progress.coins}</strong>.${shortfall}</p>`,
      actions,
      dismissible: true,
      onDismiss: returnTo || undefined
    });
  }

  function performUndo(s) {
    if (!s || session !== s || !s.history.length) return;
    setDrillMode(false);
    const snapshot = s.history.pop();
    s.state = L.cloneState(snapshot.state);
    // An extra hole belongs to the attempt, not to one move.
    if (s.extraHoleUsed) {
      s.state.capacity = Math.max(s.state.capacity, L.MAX_DOCK_CAPACITY);
    }
    s.ctx.screws.forEach((screw, index) => {
      screw.color = snapshot.colors[index];
    });
    s.moves = snapshot.moves;
    s.won = false;
    s.failed = false;
    s.failReason = null;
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
    setDrillMode(false);
    if (consumeBooster('undo')) {
      performUndo(s);
      return;
    }
    offerCoinOrAd({
      kicker: 'BOOSTER REFILL',
      title: 'Undo is empty',
      body:
        `<p>Use <strong>${BOOSTER_PRICES.undo} coins</strong> or watch a short ad to undo your last move.</p>`,
      cost: BOOSTER_PRICES.undo,
      adReason: 'undo_refill',
      onUse: () => {
        if (session === s && !s.won && !s.failed) performUndo(s);
      }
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
    clearTutorialCue();
    setDrillMode(false);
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
    setDrillMode(false);
    const plan = findSafeShuffle(s);
    if (!plan) {
      playSound('stuck');
      showToast('No safe shuffle found from this position.');
      return;
    }
    if (consumeBooster('shuffle')) {
      applyShufflePlan(s, plan);
      return;
    }
    offerCoinOrAd({
      kicker: 'BOOSTER REFILL',
      title: 'Shuffle is empty',
      body:
        `<p>Use <strong>${BOOSTER_PRICES.shuffle} coins</strong> or watch a short ad to re-colour the remaining bolts.</p>` +
        '<p>The game only accepts a shuffle its solver proves is still beatable.</p>',
      cost: BOOSTER_PRICES.shuffle,
      adReason: 'shuffle_refill',
      onUse: () => {
        if (session === s && !s.won && !s.failed) applyShufflePlan(s, plan);
      }
    });
  }

  function performExtraHole(s) {
    if (!s || session !== s || s.won || s.extraHoleUsed) return;
    if (s.failed && (s.failReason || L.failReasonFor(s.ctx, s.state)) === 'bomb') {
      showToast('An extra hole cannot stop an expired bomb. Revive instead.');
      return;
    }
    s.extraHoleUsed = true;
    s.state.capacity = Math.min(L.MAX_DOCK_CAPACITY, s.state.capacity + 1);
    if (s.failed && L.failReasonFor(s.ctx, s.state) === null) {
      s.failed = false;
      s.failReason = null;
    }
    s.tutorialTarget = -1;
    clearTutorialCue();
    renderDock();
    renderToolboxes();
    updateExposure(false);
    updateHud();
    updateControls();
    closeModal({ restoreFocus: false });
    playSound('box');
    haptic([12, 24]);
    showToast('5th holding hole unlocked for this level.');
  }

  function requestExtraHole() {
    const s = session;
    if (!s || s.won) return;
    if (s.extraHoleUsed) {
      showToast('The 5th holding hole is already unlocked for this level.');
      return;
    }
    if (s.failed && (s.failReason || L.failReasonFor(s.ctx, s.state)) === 'bomb') {
      showFailModal();
      return;
    }
    setDrillMode(false);
    if (consumeBooster('extraHole')) {
      performExtraHole(s);
      return;
    }
    offerCoinOrAd({
      kicker: s.failed ? 'DOCK FULL' : 'BOOSTER REFILL',
      title: 'Extra Hole is empty',
      body:
        `<p>Use <strong>${BOOSTER_PRICES.extraHole} coins</strong> or watch a short ad to unlock the 5th holding hole for this attempt.</p>`,
      cost: BOOSTER_PRICES.extraHole,
      adReason: 'extra_hole',
      onUse: () => {
        if (session === s) performExtraHole(s);
      },
      returnTo: () => {
        if (session === s && s.failed) showFailModal();
      }
    });
  }

  function performRevive(s) {
    if (!s || session !== s || !s.failed || s.reviveUsed) return;
    s.reviveUsed = true;
    // L.reviveState clears up to three docked bolts and gives every remaining
    // bomb five more moves. Physics geometry is unchanged, so its constraints
    // stay in sync automatically.
    s.state = L.reviveState(s.ctx, s.state);
    s.history.length = 0;
    s.failed = false;
    s.failReason = null;
    s.tutorialTarget = -1;
    clearTutorialCue();
    if (s.streakBeforeFail > 0) {
      progress.winStreak = s.streakBeforeFail;
      s.streakBeforeFail = 0;
      saveProgress();
    }
    updateStreakDisplays();
    renderDock();
    renderToolboxes();
    updateExposure(false);
    updateHud();
    updateControls();
    closeModal({ restoreFocus: false });
    playSound('box');
    haptic([15, 30, 15]);
    showToast('Revived — up to 3 docked bolts moved to their toolboxes; bombs gained +5 moves.');
  }

  function requestRevive() {
    const s = session;
    if (!s || s.won) return;
    if (!s.failed) return;
    if (s.reviveUsed) {
      showFailModal();
      return;
    }
    setDrillMode(false);
    offerCoinOrAd({
      kicker: 'ONE MORE CHANCE',
      title: 'Revive this attempt?',
      body:
        `<p>Revive moves up to three docked bolts into their matching toolboxes and gives every active bomb <strong>+5 moves</strong>. Once per level.</p>` +
        `<p>Use <strong>${BOOSTER_PRICES.revive} coins</strong> or watch a short rewarded ad.</p>`,
      cost: BOOSTER_PRICES.revive,
      adReason: 'revive',
      onUse: () => {
        performRevive(s);
      },
      returnTo: () => {
        if (session === s && s.failed) showFailModal();
      }
    });
  }

  // ---------------------------------------------------------------------
  // Failure modal
  // ---------------------------------------------------------------------

  function showFailModal() {
    const s = session;
    if (!s || s.won || !s.failed || modalState.open) return;
    const reason = s.failReason || L.failReasonFor(s.ctx, s.state) || 'dock';
    const bomb = reason === 'bomb';
    const actions = [];

    if (!s.reviveUsed) {
      actions.push({
        label: bomb ? 'Revive (+5 Moves)' : 'Revive',
        className: 'btn-primary',
        onClick: () => requestRevive()
      });
    }
    if (!bomb && !s.extraHoleUsed) {
      actions.push({
        label: 'Extra Hole',
        className: actions.length ? 'btn-reward' : 'btn-primary',
        onClick: () => requestExtraHole()
      });
    }
    actions.push({
      label: 'Restart level',
      className: actions.length ? 'btn-quiet' : 'btn-primary',
      onClick: () => startLevel(s.def.id, { resetStreak: true })
    });

    const canRevive = !s.reviveUsed;
    const holesWord = s.state.capacity >= 5 ? 'five' : 'four';
    const canUseExtraHole = !bomb && !s.extraHoleUsed;
    let body;
    if (bomb) {
      body = canRevive
        ? '<p>A bomb bolt ran out of moves. Revive to add <strong>+5 moves</strong> to every active bomb and move up to three docked bolts into their toolboxes, or restart the level.</p>'
        : '<p>The bomb ran out of moves again. Revive has already been used on this attempt, so restart the level to try again.</p>';
    } else if (canRevive) {
      body =
        `<p>All ${holesWord} holding holes are full. Revive to move three docked bolts into their matching toolboxes` +
        `${canUseExtraHole ? ', or use Extra Hole to unlock the fifth slot and keep playing' : ' and keep playing'}.</p>` +
        '<p><strong>Tip:</strong> finishing a toolbox opens the next one and can pull matching docked bolts out of the dock.</p>';
    } else {
      body =
        `<p>All ${holesWord} holding holes are full. Revive has already been used on this attempt` +
        `${canUseExtraHole ? ' — use Extra Hole to unlock the fifth slot' : ''}, so restart the level to try again.</p>`;
    }

    openModal({
      kicker: bomb ? 'BOMB EXPIRED' : 'OUT OF SPACE',
      title: bomb ? 'Boom! Bomb Expired!' : 'Dock Full!',
      body,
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
    const difficulty = def.difficulty || 'normal';
    const wasReplay = !!progress.cleared[def.id];
    const base = wasReplay ? WIN_COINS.replay : (WIN_COINS[difficulty] || WIN_COINS.normal);

    progress.winStreak = Math.max(0, progress.winStreak || 0) + 1;
    const streakBonus = progress.winStreak >= STREAK_BONUS_AT ? WIN_COINS.streakBonus : 0;
    const earned = base + streakBonus;
    s.coinsBase = base;
    s.streakBonus = streakBonus;
    s.wasReplay = wasReplay;
    s.coinsEarned = earned;

    progress.coins += earned;
    progress.cleared[def.id] = true;
    if (def.id < TOTAL) {
      progress.unlocked = Math.max(progress.unlocked, def.id + 1);
    }
    progress.unlocked = Math.max(1, Math.min(TOTAL, progress.unlocked));
    progress.totalWins = (progress.totalWins || 0) + 1;
    saveProgress();
    updateCoinDisplays();
    updateStreakDisplays();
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
      : `<div class="win-meta">Dock: ${s.state.dock.length}/${s.state.capacity} · 4+1 holding holes</div>`;
    const streakLine =
      `<div class="win-streak">🔥 ${progress.winStreak} win streak` +
      (s.streakBonus ? ` · +${s.streakBonus} streak bonus` : '') +
      '</div>';
    const replayLine = s.wasReplay ? '<div class="win-meta">Replay reward: +10 coins</div>' : '';

    const body =
      `<div class="win-coins"><span class="coin-icon" aria-hidden="true">✦</span><strong>+${s.coinsEarned}</strong><small>coins</small></div>` +
      streakLine +
      doubledText +
      replayLine +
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
            progress.coins += s.coinsEarned;
            s.coinsEarned *= 2;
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

  // ---------------------------------------------------------------------
  // Coin Shop + IAP preview
  // ---------------------------------------------------------------------

  function openDemoPurchase(sku, item) {
    return new Promise((resolve) => {
      openModal({
        kicker: 'DEMO STORE (Play Billing not connected yet)',
        title: item.title,
        body:
          '<p class="shop-demo-note"><strong>DEMO STORE (Play Billing not connected yet).</strong> ' +
          'No real money is charged in this browser build. A native build only grants items after verified Play Billing purchase/restore.</p>' +
          `<p><strong>${item.title}</strong> · ${item.price} / ${item.priceInr}</p>` +
          `<p>${item.blurb}</p>`,
        actions: [
          {
            label: 'Simulate purchase (demo)',
            className: 'btn-primary',
            onClick: () => resolve(true)
          },
          {
            label: 'Cancel',
            className: 'btn-quiet',
            onClick: () => resolve(false)
          }
        ],
        dismissible: true,
        onDismiss: () => resolve(false),
        cardClass: 'shop-card'
      });
    });
  }

  function adCoinsRemaining() {
    if (progress.adCoinsDate !== todayKey()) return AD_COIN_DAILY_LIMIT;
    return Math.max(0, AD_COIN_DAILY_LIMIT - (progress.adCoinsCount || 0));
  }

  function applyRemoveAds() {
    document.documentElement.classList.toggle('ads-removed', !!progress.removeAds);
    if (Ads && typeof Ads.setAdsRemoved === 'function') {
      try {
        Ads.setAdsRemoved(!!progress.removeAds);
      } catch (error) {
        console.warn('[PinGlass] Could not update the ad bridge.', error);
      }
    }
  }

  function applyIapGrant(grant) {
    if (!grant) return;
    if (grant.removeAds) progress.removeAds = true;
    progress.coins += Math.max(0, Number(grant.coins) || 0);
    if (grant.boosters) {
      for (const key of BOOSTER_KEYS) {
        progress.boosters[key] += Math.max(0, Number(grant.boosters[key]) || 0);
      }
    }
    saveProgress();
    updateCoinDisplays();
    updateBoosterDisplays();
    if (session) updateControls();
    applyRemoveAds();
  }

  function shopBodyHtml() {
    const b = progress.boosters;
    const adLeft = adCoinsRemaining();
    const bundleHtml = SHOP_BUNDLES.map((item) => {
      const affordable = progress.coins >= item.cost;
      return (
        `<button type="button" class="shop-item" data-shop-buy="${item.id}"` +
        `${affordable ? '' : ' disabled'}>` +
        `<strong>${item.label}</strong><span>${item.cost} coins</span></button>`
      );
    }).join('');
    const catalog = IAP ? IAP.getCatalog() : [];
    const iapHtml = catalog.map((item) => {
      const owned = item.id === 'pinglass_remove_ads' && progress.removeAds;
      return (
        `<button type="button" class="shop-item shop-iap" data-shop-sku="${item.id}"` +
        `${owned ? ' disabled' : ''}>` +
        `<strong>${item.title}</strong>` +
        `<span>${owned ? 'OWNED' : `${item.price} · ${item.priceInr}`}</span>` +
        `<small>${item.blurb}</small></button>`
      );
    }).join('');
    const demoNote = IAP && IAP.isDemo()
      ? 'DEMO STORE (Play Billing not connected yet). Tap a pack to see its demo confirmation; no real money is charged.'
      : 'Play Billing is not connected in this build. Packs never grant items without a verified purchase.';

    return (
      '<div class="shop-balance"><span class="coin-icon" aria-hidden="true">✦</span>' +
      `<strong>${progress.coins}</strong><span>coins</span>` +
      `<span class="shop-inventory" aria-label="Booster inventory">` +
      `↶ ${b.undo} · ⛏ ${b.drill} · ⇄ ${b.shuffle} · + ${b.extraHole}</span></div>` +
      '<h3 class="shop-heading">Coin boosters</h3>' +
      `<div class="shop-grid">${bundleHtml}</div>` +
      `<button type="button" class="shop-ad-coins" data-shop-free${adLeft <= 0 ? ' disabled' : ''}>` +
      `Watch ad · +${AD_COIN_REWARD} coins <small>${adLeft}/${AD_COIN_DAILY_LIMIT} left today</small></button>` +
      '<h3 class="shop-heading">Store packs</h3>' +
      `<p class="shop-demo-note">${demoNote}</p>` +
      `<div class="shop-grid store-packs">${iapHtml}</div>`
    );
  }

  function handleShopClose() {
    const callback = shopReturn;
    shopReturn = null;
    if (callback) callback();
    // If the shop was opened while a failed attempt was waiting for its modal,
    // restore the fail modal instead of leaving the board stuck without one.
    if (currentScreen === 'game' && session && session.failed && !session.won && !modalState.open) {
      showFailModal();
    }
  }

  function renderShopModal() {
    openModal({
      kicker: 'Grow your booster stash',
      title: 'Coin Shop',
      body: shopBodyHtml(),
      actions: [
        {
          label: 'Close',
          className: 'btn-primary',
          onClick: handleShopClose
        }
      ],
      dismissible: true,
      onDismiss: handleShopClose,
      cardClass: 'shop-card',
      keepPreviousFocus: true
    });

    els.modal.querySelectorAll('[data-shop-buy]').forEach((button) => {
      button.addEventListener('click', () => buyShopBundle(button.dataset.shopBuy));
    });
    els.modal.querySelectorAll('[data-shop-sku]').forEach((button) => {
      button.addEventListener('click', () => purchaseIapSku(button.dataset.shopSku));
    });
    const freeButton = els.modal.querySelector('[data-shop-free]');
    if (freeButton) freeButton.addEventListener('click', watchShopAdCoins);
  }

  function openShop(options) {
    setDrillMode(false);
    if (options && Object.prototype.hasOwnProperty.call(options, 'onClose')) {
      shopReturn = typeof options.onClose === 'function' ? options.onClose : null;
    } else {
      shopReturn = null;
    }
    renderShopModal();
  }

  function buyShopBundle(id) {
    const item = SHOP_BUNDLES.find((entry) => entry.id === id);
    if (!item) return;
    if (progress.coins < item.cost) {
      playSound('stuck');
      showToast(`Not enough coins — ${item.label} costs ${item.cost}.`);
      renderShopModal();
      return;
    }
    progress.coins -= item.cost;
    for (const key of BOOSTER_KEYS) {
      progress.boosters[key] += item.add[key] || 0;
    }
    saveProgress();
    updateCoinDisplays();
    updateBoosterDisplays();
    if (session) updateControls();
    playSound('coin');
    haptic([10, 20]);
    showToast(`${item.label} added to your stash.`);
    renderShopModal();
  }

  async function watchShopAdCoins() {
    if (adCoinsRemaining() <= 0) {
      showToast('Today’s free coin ads are done. Come back tomorrow.');
      renderShopModal();
      return;
    }
    const rewarded = await Ads.showRewarded('coin_shop');
    if (rewarded) {
      const today = todayKey();
      if (progress.adCoinsDate !== today) {
        progress.adCoinsDate = today;
        progress.adCoinsCount = 0;
      }
      progress.adCoinsCount = Math.min(AD_COIN_DAILY_LIMIT, (progress.adCoinsCount || 0) + 1);
      progress.coins += AD_COIN_REWARD;
      saveProgress();
      updateCoinDisplays();
      playSound('coin');
      haptic([10, 20]);
      showToast(`+${AD_COIN_REWARD} coins added.`);
    }
    renderShopModal();
  }

  async function purchaseIapSku(sku) {
    if (!IAP) {
      showToast('The store is not available in this build.');
      return;
    }
    const result = await IAP.purchase(sku);
    if (result && result.ok && result.verified) {
      const item = IAP.getItem(sku);
      applyIapGrant(item && item.grant);
      playSound('coin');
      haptic([12, 24]);
      showToast(`${item ? item.title : 'Purchase'} unlocked${IAP.isDemo() ? ' (demo)' : ''}.`);
    } else if (result && result.reason === 'billing-not-connected') {
      playSound('stuck');
      showToast('Play Billing is not connected in this build yet.');
    } else if (result && result.reason !== 'cancelled') {
      playSound('stuck');
      showToast('Purchase was not completed.');
    }
    renderShopModal();
  }

  async function restoreIapEntitlements() {
    if (!IAP || !IAP.isNativePlatform || !IAP.isNativePlatform()) return;
    try {
      const result = await IAP.restore();
      if (result && result.ok && result.verified && result.entitlements && result.entitlements.removeAds) {
        if (!progress.removeAds) {
          progress.removeAds = true;
          saveProgress();
          applyRemoveAds();
        }
      }
    } catch (error) {
      console.warn('[PinGlass] Could not restore purchases.', error);
    }
  }

  async function maybeShowInterstitial(levelId, s) {
    if (levelId <= 2) return false;
    if (progress.removeAds) return false;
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
          onClick: () => startLevel(defId, { resetStreak: true })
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
      '<div class="how-step"><div class="how-step-num">1</div><div class="how-step-copy"><strong>Unscrew a visible bolt</strong>Tap a bright bolt. Covered, frozen or locked bolts explain why they cannot move. Ice thaws as you remove other bolts, and a locked bolt needs its key bolt first.</div></div>' +
      '<div class="how-step"><div class="how-step-num">2</div><div class="how-step-copy"><strong>Fill the open toolboxes</strong>Two toolboxes are open at a time. Every toolbox needs three matching bolts. When one is full it leaves and the next toolbox opens. <span class="example-bolts" aria-hidden="true">' + example('coral') + example('coral') + example('coral') + '</span></div></div>' +
      '<div class="how-step"><div class="how-step-num">3</div><div class="how-step-copy"><strong>Use the four holding holes</strong>No matching open toolbox? The bolt waits in a holding hole. It jumps into its toolbox when that colour opens. One extra hole can be unlocked with Extra Hole.</div></div>' +
      '<div class="how-step"><div class="how-step-num">4</div><div class="how-step-copy"><strong>Do not fill every hole</strong>If all four holding holes fill up, the level is over — and bomb bolts fail if their countdown reaches zero. Revive, unlock the fifth hole for a dock fail, or restart.</div></div>' +
      '<div class="how-step"><div class="how-step-num">5</div><div class="how-step-copy"><strong>Clear the board</strong>Clear the glass to win coins. Hard levels pay 50, boss levels pay 75, and a 3+ win streak adds +10. An optional rewarded ad can double the coins.</div></div>' +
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
        '<div><strong>Remove forced ads</strong><span>' +
        (progress.removeAds
          ? 'Active on this device. Banners and interstitials are off; optional rewarded ads still work.'
          : 'Remove banners and interstitials from the Coin Shop. Rewarded ads stay optional.') +
        '</span></div>' +
        (progress.removeAds
          ? '<button class="setting-toggle" type="button" disabled>OWNED</button>'
          : '<button id="settingShop" class="setting-toggle" type="button">SHOP</button>') +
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
    const shopButton = $('settingShop');
    if (shopButton) {
      shopButton.addEventListener('click', () => {
        closeModal({ restoreFocus: false });
        openShop();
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
      body:
        '<p>This clears every cleared level, coin balance, daily streak and setting on this device. It cannot be undone.</p>' +
        '<p>Your Remove Forced Ads entitlement (if any) is kept.</p>',
      actions: [
        {
          label: 'Erase everything',
          className: 'btn-danger',
          onClick: () => {
            const keepRemoveAds = progress.removeAds === true;
            progress = defaultProgress();
            progress.removeAds = keepRemoveAds;
            saveProgress();
            applyRemoveAds();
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
        text: `I just cleared ${levelText}${movesText} in PinGlass! Think you can keep the 4+1 holding holes clear? Try to beat me:`,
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
    let bonusText = '';
    if (daily.nextStreak >= DAILY_REWARDS.length) {
      progress.boosters.drill += 1;
      progress.boosters.undo += 1;
      bonusText = ' +1 Drill +1 Undo';
    }
    saveProgress();
    updateCoinDisplays();
    updateBoosterDisplays();
    refreshMenu();
    playSound('coin');
    haptic([10, 20]);
    showToast(`Day ${daily.nextStreak} reward: +${daily.reward} coins${bonusText}`);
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
    els.btnDrill.addEventListener('click', () => {
      playSound('ui');
      setDrillMode(!drillMode);
    });
    els.btnExtraHole.addEventListener('click', () => {
      playSound('ui');
      requestExtraHole();
    });
    els.btnShuffle.addEventListener('click', () => {
      playSound('ui');
      requestShuffle();
    });
    if (els.btnShopMenu) {
      els.btnShopMenu.addEventListener('click', (event) => {
        event.stopPropagation();
        playSound('ui');
        openShop();
      });
    }
    if (els.btnShopHud) {
      els.btnShopHud.addEventListener('click', (event) => {
        event.stopPropagation();
        playSound('ui');
        openShop();
      });
    }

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
      if (drillMode) {
        setDrillMode(false);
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
    saveProgress();
    applyRemoveAds();
    try {
      Ads.initialize().catch(() => {});
      if (IAP) {
        IAP.initialize().catch(() => {});
        restoreIapEntitlements().catch(() => {});
      }
    } catch (error) {
      console.warn('[PinGlass] Optional ad/IAP setup failed.', error);
    }
    refreshMenu();
    setScreen('menu');
    fitStage();
    if (Ads.isDemo()) {
      console.info('[PinGlass] Running with DEMO ad placeholders. No ad network is connected.');
    }
    if (IAP && IAP.isDemo()) {
      console.info('[PinGlass] Coin Shop is in DEMO IAP mode. No real money is charged.');
    }
  }

  init();
})();
