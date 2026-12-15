/*
 * BoltJam — browser prototype controller.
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
  const TOTAL = LEVELS.length;
  const STORAGE_KEY = 'boltjam.progress.v1';
  const INTERSTITIAL_COOLDOWN_MS = 90000;
  const INTERSTITIAL_EVERY_WINS = 3;
  const MAX_HINT_MS = 4200;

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
    btnLevels: $('btnLevels'),
    btnHow: $('btnHow'),
    btnSettings: $('btnSettings'),
    btnLevelsBack: $('btnLevelsBack'),
    levelGrid: $('levelGrid'),
    levelProgressText: $('levelProgressText'),
    btnPause: $('btnPause'),
    btnHelpGame: $('btnHelpGame'),
    hudLevelLabel: $('hudLevelLabel'),
    hudLevelName: $('hudLevelName'),
    boardHint: $('boardHint'),
    board: $('board'),
    tray: $('tray'),
    btnUndo: $('btnUndo'),
    btnRestart: $('btnRestart'),
    btnHint: $('btnHint'),
    modalOverlay: $('modalOverlay'),
    modal: $('modal'),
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

  function reportError(error) {
    console.error('[BoltJam]', error);
    showToast('Something went wrong. Please try again.');
  }

  // ---------------------------------------------------------------------
  // Progress (saved only on this device)
  // ---------------------------------------------------------------------

  function defaultProgress() {
    return {
      version: 1,
      unlocked: 1,
      bestStars: {},
      sound: true,
      tutorialSeen: false,
      totalWins: 0
    };
  }

  function normalizeProgress(raw) {
    const p = defaultProgress();
    if (!raw || typeof raw !== 'object') return p;
    p.unlocked = Math.max(1, Math.min(TOTAL, Number.parseInt(raw.unlocked, 10) || 1));
    if (raw.bestStars && typeof raw.bestStars === 'object') {
      for (const [key, value] of Object.entries(raw.bestStars)) {
        const id = Number.parseInt(key, 10);
        const stars = Math.max(0, Math.min(3, Number.parseInt(value, 10) || 0));
        if (id >= 1 && id <= TOTAL && stars > 0) p.bestStars[id] = stars;
      }
    }
    for (let id = 1; id <= TOTAL; id += 1) {
      if (p.bestStars[id]) p.unlocked = Math.max(p.unlocked, Math.min(TOTAL, id + 1));
    }
    if (typeof raw.sound === 'boolean') p.sound = raw.sound;
    if (typeof raw.tutorialSeen === 'boolean') p.tutorialSeen = raw.tutorialSeen;
    p.totalWins = Math.max(0, Number.parseInt(raw.totalWins, 10) || 0);
    return p;
  }

  function loadProgress() {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      return normalizeProgress(raw ? JSON.parse(raw) : null);
    } catch (error) {
      console.warn('[BoltJam] Could not read saved progress.', error);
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

  function starsForLevel(id) {
    return progress.bestStars[id] || 0;
  }

  function clearedCount() {
    return LEVELS.filter((level) => starsForLevel(level.id) > 0).length;
  }

  function firstIncompleteId() {
    for (const level of LEVELS) {
      if (!starsForLevel(level.id)) return level.id;
    }
    return null;
  }

  function currentPlayId() {
    return firstIncompleteId() || 1;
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
        case 'stuck':
          tone(ctx, 250, 0, 0.15, 'triangle', 0.04, 190);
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
   * so a callback may safely open another modal (demo ad → gameplay action).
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
      const reasonLabel = reason === 'extra_box' ? 'extra box' : reason === 'hint' ? 'hint' : 'reward';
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
    els.playSub.textContent = next
      ? `Continue · Level ${id}`
      : 'Play again · Level 1';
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
      hideBoardHint();
    }
  }

  function renderLevelGrid() {
    const next = firstIncompleteId();
    els.levelGrid.innerHTML = LEVELS.map((level) => {
      const stars = starsForLevel(level.id);
      const locked = level.id > progress.unlocked;
      const completed = stars > 0;
      const isCurrent = next === level.id && !locked;
      const classes = [
        'level-tile',
        completed ? 'completed' : '',
        locked ? 'locked' : '',
        isCurrent ? 'current' : ''
      ].filter(Boolean).join(' ');

      const starHtml = [0, 1, 2]
        .map((i) => `<span class="${i < stars ? '' : 'star-empty'}">${i < stars ? '★' : '☆'}</span>`)
        .join('');

      const meta = locked ? 'Locked' : level.name;
      const squeeze = level.colors.length > level.boxSlots;
      const starsLabel = completed ? ` ${stars} of 3 stars.` : ' Not cleared yet.';
      const label = `Level ${level.id}: ${level.name}.${locked ? ' Locked.' : starsLabel}${squeeze ? ' Squeeze level.' : ''}`;

      return (
        `<button class="${classes}" type="button" data-level="${level.id}"` +
        `${locked ? ' disabled' : ''} aria-label="${label}">` +
        `<span class="tile-num">${pad2(level.id)}</span>` +
        `<span class="tile-stars" aria-hidden="true">${starHtml}</span>` +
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
    if (oldSession && oldSession.hintTimer) window.clearTimeout(oldSession.hintTimer);
    clearHintHighlight();

    const ctx = L.buildLevel(def);
    const newSession = {
      def,
      ctx,
      removed: L.freshRemoved(ctx),
      boxes: L.freshBoxes(def.boxSlots),
      history: [],
      extraBoxesUsed: 0,
      undosUsed: 0,
      hintsUsed: 0,
      moves: 0,
      won: false,
      stars: 0,
      stuckPrompted: false,
      hintIndex: -1,
      hintTimer: null,
      startedAt: Date.now()
    };
    session = newSession;

    closeModal({ restoreFocus: false });
    setScreen('game');
    updateHud();
    buildBoardDom({ animate: true });
    renderTray();
    updateExposure(false);
    updateControls();
    showBoardHint();
    playSound('ui');

    if (!progress.tutorialSeen) {
      progress.tutorialSeen = true;
      saveProgress();
      window.setTimeout(() => {
        if (session === newSession && currentScreen === 'game') {
          openHowTo({ firstTime: true });
        }
      }, 260);
    }
  }

  function updateHud() {
    if (!session) return;
    els.hudLevelLabel.textContent = `LEVEL ${pad2(session.def.id)}`;
    els.hudLevelName.textContent = session.def.name;
  }

  function updateControls() {
    const noSession = !session;
    const won = noSession || session.won;
    els.btnUndo.disabled = noSession || won || session.history.length === 0;
    els.btnRestart.disabled = noSession || won;
    els.btnHint.disabled = noSession || won;
  }

  function showBoardHint() {
    if (!session) return;
    if (session.def.id <= 4) {
      els.boardHint.textContent = 'Tap any bolt you can see.';
      els.boardHint.classList.remove('fade');
    } else {
      els.boardHint.textContent = '';
      els.boardHint.classList.add('fade');
    }
  }

  function hideBoardHint() {
    els.boardHint.classList.add('fade');
  }

  function buildBoardDom(options) {
    if (!session) return;
    const animate = !!(options && options.animate);
    const s = session;
    els.board.innerHTML = '';
    plateEls = new Map();
    screwEls = new Map();

    s.def.plates.forEach((plateDef, plateIndex) => {
      if (L.plateIsCleared(s.ctx, plateIndex, s.removed)) return;

      const plate = s.ctx.plates[plateIndex];
      const tint = L.PLATE_TINTS[(plateDef.tint || 0) % L.PLATE_TINTS.length];
      const plateEl = document.createElement('div');
      plateEl.className = 'plate' + (animate ? ' enter' : '');
      plateEl.dataset.plate = String(plateIndex);
      plateEl.style.left = `${plate.x - plate.w / 2}px`;
      plateEl.style.top = `${plate.y - plate.h / 2}px`;
      plateEl.style.width = `${plate.w}px`;
      plateEl.style.height = `${plate.h}px`;
      plateEl.style.zIndex = String(10 + plateIndex);
      plateEl.style.setProperty('--rot', `${plate.rot || 0}deg`);
      plateEl.style.setProperty('--plate-radius', `${plate.radius}px`);
      plateEl.style.setProperty('--plate-base', tint.base);
      plateEl.style.setProperty('--plate-edge', tint.edge);
      plateEl.style.setProperty('--plate-glow', tint.glow);

      if (animate) {
        plateEl.style.setProperty('--enter-delay', `${plateIndex * 70}ms`);
        window.setTimeout(() => {
          plateEl.classList.remove('enter');
        }, 780 + plateIndex * 70);
      }

      plate.screws.forEach((screw) => {
        if (s.removed[screw.index]) return;
        const color = L.COLOR_BY_ID[screw.color];
        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'screw';
        button.dataset.screw = String(screw.index);
        button.dataset.plate = String(plateIndex);
        button.style.left = `${screw.x}px`;
        button.style.top = `${screw.y}px`;
        button.style.setProperty('--bolt', color.hex);
        button.style.setProperty('--bolt-dark', color.dark);
        button.style.setProperty('--bolt-light', color.light);
        button.setAttribute('aria-label', `${color.name} bolt. Tap to unscrew.`);
        const glyph = document.createElement('span');
        glyph.className = 'screw-glyph';
        glyph.textContent = color.glyph;
        glyph.setAttribute('aria-hidden', 'true');
        button.appendChild(glyph);
        plateEl.appendChild(button);
        screwEls.set(screw.index, button);
      });

      els.board.appendChild(plateEl);
      plateEls.set(plateIndex, plateEl);
    });

    updateExposure(false);
  }

  function updateExposure(animateReveal) {
    if (!session) return;
    const s = session;
    for (const [index, button] of screwEls.entries()) {
      if (s.removed[index] || !button.isConnected) continue;
      const exposed = L.isExposed(s.ctx, index, s.removed);
      const wasCovered = button.classList.contains('covered');
      button.classList.toggle('covered', !exposed);
      button.disabled = !exposed;
      button.setAttribute('aria-disabled', String(!exposed));
      if (animateReveal && wasCovered && exposed) {
        button.classList.remove('reveal');
        // Force a reflow so the animation restarts.
        void button.offsetWidth;
        button.classList.add('reveal');
        window.setTimeout(() => button.classList.remove('reveal'), 700);
      }
    }
  }

  function renderTray(options) {
    if (!session) return;
    const opts = options || {};
    const boxes = session.boxes;
    els.tray.dataset.boxCount = String(boxes.length);
    els.tray.style.gridTemplateColumns = `repeat(${boxes.length}, minmax(0, 1fr))`;
    els.tray.innerHTML = boxes
      .map((box, index) => {
        const color = box ? L.COLOR_BY_ID[box.color] : null;
        const style = color
          ? ` style="--box:${color.hex};--box-dark:${color.dark};--box-light:${color.light};--box-glow:${hexToRgba(color.hex, 0.3)}"`
          : '';
        const glyph = color ? color.glyph : '?';
        const countText = color ? `${box.count}/3` : '0/3';
        const holes = [0, 1, 2]
          .map((holeIndex) => {
            const filled = !!color && holeIndex < box.count;
            return `<span class="hole${filled ? ' filled' : ''}">${filled ? color.glyph : ''}</span>`;
          })
          .join('');
        return (
          `<div class="box${color ? ' active' : ''}" data-box="${index}"${style}>` +
          '<div class="box-head">' +
          `<span class="box-badge" aria-hidden="true">${glyph}</span>` +
          `<span class="box-count">${countText}</span>` +
          '</div>' +
          `<div class="box-holes" aria-hidden="true">${holes}</div>` +
          `<div class="box-foot">BOX ${index + 1}</div>` +
          '</div>'
        );
      })
      .join('');

    if (typeof opts.burstIndex === 'number' && opts.burstIndex >= 0) {
      const target = els.tray.children[opts.burstIndex];
      if (target) target.classList.add('burst');
    }
    if (typeof opts.popIndex === 'number' && opts.popIndex >= 0) {
      const target = els.tray.children[opts.popIndex];
      if (target) target.classList.add('pop');
    }
  }

  // ---------------------------------------------------------------------
  // Hint highlight
  // ---------------------------------------------------------------------

  function clearHintHighlight() {
    if (session && session.hintTimer) {
      window.clearTimeout(session.hintTimer);
      session.hintTimer = null;
    }
    if (session) session.hintIndex = -1;
    document.querySelectorAll('.screw.hint-pulse').forEach((el) => {
      el.classList.remove('hint-pulse');
    });
  }

  function highlightScrew(index) {
    if (!session) return;
    clearHintHighlight();
    const s = session;
    const button = screwEls.get(index);
    if (!button || !button.isConnected) return;
    button.classList.add('hint-pulse');
    s.hintIndex = index;
    s.hintTimer = window.setTimeout(() => {
      if (session !== s) return;
      button.classList.remove('hint-pulse');
      if (s.hintIndex === index) s.hintIndex = -1;
    }, MAX_HINT_MS);
    playSound('ui');
    showToast('Safe next bolt highlighted.', 1800);
  }

  // ---------------------------------------------------------------------
  // Playing a move
  // ---------------------------------------------------------------------

  function handleScrewClick(event) {
    if (!session || session.won) return;
    const button = event.target.closest('.screw');
    if (!button || button.disabled || button.classList.contains('removing')) return;
    const index = Number(button.dataset.screw);
    if (!Number.isInteger(index)) return;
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

  function makeMove(index) {
    if (!session || session.won) return;
    const s = session;
    if (s.removed[index]) return;
    if (!L.isExposed(s.ctx, index, s.removed)) return;

    const color = L.COLOR_BY_ID[s.ctx.screws[index].color];
    const slot = L.findBoxSlot(s.boxes, color.id);
    if (slot === -1) {
      if (!L.hasAnyLegalMove(s.ctx, s.removed, s.boxes)) {
        showStuckModal();
      } else {
        playSound('stuck');
        showToast(`No free box for ${color.name} yet. Finish a box first.`);
        els.tray.classList.remove('shake');
        void els.tray.offsetWidth;
        els.tray.classList.add('shake');
        window.setTimeout(() => els.tray.classList.remove('shake'), 420);
      }
      return;
    }

    const previousBoxes = s.boxes.map((box) => (box ? { ...box } : null));
    const next = L.nextStateForMove(s.ctx, s.removed, s.boxes, index);
    if (!next) return;

    s.history.push({
      removed: Uint8Array.from(s.removed),
      boxes: previousBoxes,
      moves: s.moves
    });
    s.removed = next.removed;
    s.boxes = next.boxes;
    s.moves += 1;
    s.stuckPrompted = false;

    clearHintHighlight();
    hideBoardHint();
    s.hintIndex = -1;

    const screwButton = screwEls.get(index);
    if (screwButton) {
      screwButton.classList.add('removing');
      screwButton.classList.remove('hint-pulse', 'reveal');
      screwButton.disabled = true;
      window.setTimeout(() => {
        if (screwButton.isConnected) screwButton.remove();
      }, 290);
    }

    if (next.boxCompleted) playSound('box');
    else playSound('remove');

    let droppedSomething = false;
    for (const plateIndex of next.droppedPlates) {
      dropPlateDom(plateIndex);
      droppedSomething = true;
    }
    if (droppedSomething) {
      window.setTimeout(() => {
        if (session === s) playSound('drop');
      }, 70);
    }

    const newlyOpened = !previousBoxes[slot] && !next.boxCompleted;
    renderTray({
      burstIndex: next.boxCompleted ? slot : -1,
      popIndex: newlyOpened ? slot : -1
    });

    updateExposure(true);
    updateControls();
    updateHud();

    if (L.allScrewsRemoved(s.removed)) {
      s.won = true;
      updateControls();
      window.setTimeout(() => {
        if (session === s) handleWin();
      }, 520);
      return;
    }

    if (!L.hasAnyLegalMove(s.ctx, s.removed, s.boxes) && !s.stuckPrompted) {
      s.stuckPrompted = true;
      window.setTimeout(() => {
        if (session !== s || s.won) return;
        if (!L.hasAnyLegalMove(s.ctx, s.removed, s.boxes)) showStuckModal();
      }, 480);
    }
  }

  function undoMove() {
    if (!session || !session.history.length) return;
    const s = session;
    clearHintHighlight();
    closeModal({ restoreFocus: false });

    const snapshot = s.history.pop();
    s.removed = Uint8Array.from(snapshot.removed);
    let restoredBoxes = snapshot.boxes.map((box) => (box ? { ...box } : null));
    while (restoredBoxes.length < s.boxes.length) restoredBoxes.push(null);
    s.boxes = restoredBoxes;
    s.moves = snapshot.moves;
    s.undosUsed += 1;
    s.stuckPrompted = false;
    s.won = false;
    s.hintIndex = -1;

    buildBoardDom({ animate: false });
    renderTray();
    updateExposure(false);
    updateControls();
    playSound('ui');
  }

  // ---------------------------------------------------------------------
  // Winning
  // ---------------------------------------------------------------------

  function handleWin() {
    if (!session || !session.won) return;
    const s = session;
    const def = s.def;
    const helpers = s.extraBoxesUsed + s.undosUsed + s.hintsUsed;
    const stars = L.starsForHelpers(helpers);
    s.stars = stars;

    const previousBest = starsForLevel(def.id);
    progress.bestStars[def.id] = Math.max(previousBest, stars);
    if (def.id < TOTAL) {
      progress.unlocked = Math.max(progress.unlocked, def.id + 1);
    }
    progress.totalWins = (progress.totalWins || 0) + 1;
    progress.unlocked = Math.min(TOTAL, progress.unlocked);
    saveProgress();
    winsSinceInterstitial += 1;

    playSound('win');
    els.screenFlash.classList.remove('flash');
    void els.screenFlash.offsetWidth;
    els.screenFlash.classList.add('flash');

    const finalLevel = def.id === TOTAL;
    const starHtml = [1, 2, 3]
      .map(
        (value) =>
          `<span class="win-star${value <= stars ? '' : ' dim'}" style="--star-delay:${(value - 1) * 130}ms" aria-hidden="true">★</span>`
      )
      .join('');
    const helperText = helpers === 0
      ? 'No helpers used'
      : `${helpers} helper${helpers === 1 ? '' : 's'} used`;

    const body =
      `<div class="win-stars" aria-label="${stars} of 3 stars">${starHtml}</div>` +
      `<div class="win-meta">✦ ${helperText}</div>` +
      (finalLevel
        ? `<p style="margin-top:18px">That is every level in this first build. More levels and fresh mechanics are next.</p>`
        : '');

    const actions = [
      {
        label: finalLevel ? 'Back to menu' : 'Next level',
        className: 'btn-primary',
        onClick: async () => {
          if (finalLevel) {
            await maybeShowInterstitial();
            setScreen('menu');
            return;
          }
          await maybeShowInterstitial();
          startLevel(Math.min(TOTAL, def.id + 1));
        }
      },
      {
        label: 'Levels',
        className: 'btn-secondary',
        onClick: () => setScreen('levels')
      },
      {
        label: 'Replay',
        className: 'btn-quiet',
        onClick: () => startLevel(def.id)
      }
    ];

    openModal({
      kicker: finalLevel ? 'PROTOTYPE COMPLETE' : 'NICE WORK',
      title: finalLevel ? `You finished all ${TOTAL}!` : 'Level cleared!',
      body,
      actions,
      dismissible: false,
      cardClass: 'win-card'
    });
  }

  async function maybeShowInterstitial() {
    if (winsSinceInterstitial < INTERSTITIAL_EVERY_WINS) return false;
    const now = Date.now();
    if (now - lastInterstitialAt < INTERSTITIAL_COOLDOWN_MS) return false;
    lastInterstitialAt = now;
    const shown = await Ads.showInterstitial('level_complete');
    if (shown) winsSinceInterstitial = 0;
    return shown;
  }

  // ---------------------------------------------------------------------
  // Stuck / extra box / hint
  // ---------------------------------------------------------------------

  function showStuckModal() {
    if (!session || session.won) return;
    if (L.hasAnyLegalMove(session.ctx, session.removed, session.boxes)) return;
    if (modalState.open) return;

    const actions = [];
    if (session.boxes.length < L.MAX_BOX_SLOTS) {
      actions.push({
        label: 'Watch ad · add 1 box',
        className: 'btn-primary',
        onClick: addExtraBoxWithAd
      });
    }
    if (session.history.length > 0) {
      actions.push({
        label: 'Undo last move',
        className: 'btn-secondary',
        onClick: () => {
          undoMove();
        }
      });
    }
    actions.push({
      label: 'Restart level',
      className: 'btn-secondary',
      onClick: askRestart
    });
    actions.push({
      label: 'Close',
      className: 'btn-quiet'
    });

    openModal({
      kicker: 'BOXES FULL',
      title: 'No room for that colour',
      body:
        '<p>Every box is waiting for a different colour. Add one more box just for this level, undo your last move, or start the level again.</p>' +
        '<p><strong>Tip:</strong> finishing a box of three frees its space for a new colour.</p>',
      actions,
      dismissible: true
    });
  }

  async function addExtraBoxWithAd() {
    const s = session;
    if (!s || s.won) return;
    const rewarded = await Ads.showRewarded('extra_box');
    if (!rewarded || session !== s || s.won) {
      if (session === s && !s.won && !L.hasAnyLegalMove(s.ctx, s.removed, s.boxes)) {
        showStuckModal();
      }
      return;
    }
    if (s.boxes.length >= L.MAX_BOX_SLOTS) {
      showToast('That is already the maximum number of boxes.');
      return;
    }
    s.boxes.push(null);
    s.extraBoxesUsed += 1;
    s.stuckPrompted = false;
    renderTray({ popIndex: s.boxes.length - 1 });
    updateControls();
    playSound('ui');
    showToast('Extra box added for this level.');
  }

  function requestHint() {
    if (!session || session.won) return;
    const s = session;
    if (!L.hasAnyLegalMove(s.ctx, s.removed, s.boxes)) {
      showStuckModal();
      return;
    }

    openModal({
      kicker: 'HINT',
      title: 'A little nudge',
      body:
        '<p>Watch a short rewarded ad to highlight a bolt that keeps the level solvable.</p>' +
        '<p><strong>Prototype note:</strong> this opens a demo placeholder, not a real ad.</p>',
      actions: [
        {
          label: 'Watch ad · get a hint',
          className: 'btn-primary',
          onClick: async () => {
            if (session !== s || s.won) return;
            if (!L.hasAnyLegalMove(s.ctx, s.removed, s.boxes)) {
              showStuckModal();
              return;
            }
            const solved = L.solve(s.ctx, s.removed, s.boxes, {
              nodeLimit: 350000,
              timeLimitMs: 4000
            });
            if (!solved.found) {
              showNoSafeMoveModal();
              return;
            }
            const firstMove = solved.solution[0];
            const rewarded = await Ads.showRewarded('hint');
            if (!rewarded || session !== s || s.won) return;
            s.hintsUsed += 1;
            highlightScrew(firstMove);
          }
        },
        {
          label: 'Not now',
          className: 'btn-secondary'
        }
      ],
      dismissible: true
    });
  }

  function showNoSafeMoveModal() {
    if (!session) return;
    const actions = [];
    if (session.history.length > 0) {
      actions.push({
        label: 'Undo last move',
        className: 'btn-primary',
        onClick: () => undoMove()
      });
    }
    actions.push({
      label: 'Restart level',
      className: 'btn-secondary',
      onClick: askRestart
    });
    actions.push({
      label: 'Close',
      className: 'btn-quiet'
    });
    openModal({
      kicker: 'NO SAFE MOVE FOUND',
      title: 'That path looks stuck',
      body:
        '<p>I could not find a way to finish from this exact position. Undo your last move or restart the level.</p>',
      actions,
      dismissible: true
    });
  }

  // ---------------------------------------------------------------------
  // Pause, restart, quit, settings, how-to
  // ---------------------------------------------------------------------

  function openPause() {
    if (!session) return;
    openModal({
      kicker: 'PAUSED',
      title: `Level ${session.def.id} · ${session.def.name}`,
      body: '<p>Boxes are patient. Take your time.</p>',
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
      body: '<p>All moves and extra boxes from this attempt will be cleared. Stars already won stay safe.</p>',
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
      body: '<p>Progress in this attempt will be lost. Your stars and unlocked levels are safe.</p>',
      actions: [
        {
          label: 'Quit to menu',
          className: 'btn-danger',
          onClick: () => {
            clearHintHighlight();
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
    const example = (colorId) => {
      const c = L.COLOR_BY_ID[colorId];
      return `<span class="example-bolt" style="--ex:${c.hex};--ex-dark:${c.dark}">${c.glyph}</span>`;
    };
    const body =
      '<div class="how-steps">' +
      '<div class="how-step"><div class="how-step-num">1</div><div class="how-step-copy"><strong>Unscrew a visible bolt</strong>Tap a bright bolt on the top glass. A bolt under another plate is dimmed and cannot be tapped.</div></div>' +
      '<div class="how-step"><div class="how-step-num">2</div><div class="how-step-copy"><strong>Fill a box with 3 of a colour</strong>A new flower opens a box for that colour. The third matching bolt clears the box and frees its space. <span class="example-bolts" aria-hidden="true">' + example('coral') + example('coral') + example('coral') + '</span></div></div>' +
      '<div class="how-step"><div class="how-step-num">3</div><div class="how-step-copy"><strong>Drop the glass</strong>When a plate loses its last bolt, it falls away and shows what is underneath.</div></div>' +
      '<div class="how-step"><div class="how-step-num">4</div><div class="how-step-copy"><strong>Watch your box space</strong>Squeeze levels have more colours than boxes. If every box is busy with another colour, finish a box, undo, or add one extra box with a rewarded ad.</div></div>' +
      '</div>';

    openModal({
      kicker: firstTime ? 'QUICK TOUR' : 'HOW TO PLAY',
      title: firstTime ? 'How BoltJam works' : 'Solve the glass',
      body,
      actions: [
        {
          label: firstTime ? 'Let’s play' : 'Got it',
          className: 'btn-primary'
        }
      ],
      dismissible: !firstTime
    });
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
        '<div><strong>Reset progress</strong><span>Clear every star and unlocked level on this device.</span></div>' +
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
        progress.sound = !progress.sound;
        saveProgress();
        soundToggle.classList.toggle('on', progress.sound);
        soundToggle.textContent = progress.sound ? 'ON' : 'OFF';
        if (progress.sound) playSound('ui');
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

  function openResetConfirm() {
    openModal({
      kicker: 'RESET PROGRESS',
      title: 'Erase all progress?',
      body: '<p>This clears every star and unlocked level on this device. It cannot be undone.</p>',
      actions: [
        {
          label: 'Erase everything',
          className: 'btn-danger',
          onClick: () => {
            progress = defaultProgress();
            saveProgress();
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
    els.btnUndo.addEventListener('click', () => {
      playSound('ui');
      undoMove();
    });
    els.btnRestart.addEventListener('click', () => {
      playSound('ui');
      askRestart();
    });
    els.btnHint.addEventListener('click', () => {
      playSound('ui');
      requestHint();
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
      if (currentScreen === 'game' && session) {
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
    // Make the source of every advertised flow obvious in DevTools.
    if (Ads.isDemo()) {
      console.info('[BoltJam] Running with DEMO ad placeholders. No ad network is connected.');
    }
  }

  init();
})();
