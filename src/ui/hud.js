import { STAGE_DEFS } from '../game/stages.js';

/**
 * Builds and updates all DOM UI: Title Screen, HUD, Touch Controls,
 * Dialogue Box, Pause Menu, Stage Map, Settings, Victory & Defeat screens.
 */
export class GameUI {
  constructor(root, handlers) {
    this.root = root;
    this.handlers = handlers;
    this.toastTimer = 0;
    this.touchMode = 'auto'; // 'auto' | 'on' | 'off'

    this._buildDOM();
    this._bindTouchControls();
  }

  _buildDOM() {
    this.root.innerHTML = `
      <div class="hud-top" id="hud-top" style="display:none;">
        <div class="hud-left">
          <div class="hud-card">
            <div class="hearts-row" id="hearts-row"></div>
            <div class="stats-row">
              <span class="stat-pill" id="stat-coins">Coins: 0</span>
              <span class="stat-pill" id="stat-shards">Shards: 0/7</span>
            </div>
          </div>
        </div>

        <div class="hud-center">
          <div class="hud-card stage-banner">
            <div class="stage-title" id="stage-title">Stage 1</div>
            <div class="stage-objective" id="stage-objective">Explore Aetherhaven</div>
          </div>
          <div class="timer-pill" id="timer-pill" style="display:none;">75s</div>
          <div class="boss-bar-wrap" id="boss-bar-wrap" style="display:none;">
            <div class="boss-bar-label">
              <span id="boss-name">King Gloop</span>
              <span id="boss-hp-text">16 / 16</span>
            </div>
            <div class="boss-bar-track">
              <div class="boss-bar-fill" id="boss-bar-fill" style="width:100%;"></div>
            </div>
          </div>
        </div>

        <div class="hud-right">
          <div class="hud-actions-top">
            <button class="icon-btn" id="btn-map" type="button">World Map</button>
            <button class="icon-btn" id="btn-settings" type="button">Settings</button>
            <button class="icon-btn" id="btn-pause" type="button">Pause</button>
          </div>
        </div>
      </div>

      <div class="hud-mid" id="hud-mid">
        <div class="toast-banner" id="toast-banner" style="display:none;"></div>
        <button class="interact-prompt" id="interact-prompt" type="button" style="display:none;"></button>
        <div class="dialogue-box" id="dialogue-box" style="display:none;">
          <div class="dialogue-speaker" id="dialogue-speaker"></div>
          <div class="dialogue-text" id="dialogue-text"></div>
          <div class="dialogue-dismiss">Press [E] or Click to continue</div>
        </div>
      </div>

      <div class="controls-hint" id="controls-hint" style="display:none;">
        WASD: Move • Mouse or Q/C: Camera • Click/J: Slash • Space: Jump • R: Spin • Shift: Dodge • E: Interact • Esc: Pause / Release Mouse
      </div>

      <div class="touch-controls" id="touch-controls">
        <div class="joystick-zone" id="joystick-zone">
          <div class="joystick-knob" id="joystick-knob"></div>
        </div>
        <div class="touch-action-pad">
          <button class="touch-btn interact" id="tbtn-use" type="button">USE</button>
          <button class="touch-btn dodge" id="tbtn-dodge" type="button">ROLL</button>
          <button class="touch-btn primary" id="tbtn-atk" type="button">SLASH</button>
          <button class="touch-btn jump" id="tbtn-jump" type="button">JUMP</button>
        </div>
      </div>

      <div class="overlay-backdrop" id="overlay-backdrop">
        <div class="modal-card" id="modal-card"></div>
      </div>
    `;

    this.els = {
      hudTop: this.root.querySelector('#hud-top'),
      heartsRow: this.root.querySelector('#hearts-row'),
      statCoins: this.root.querySelector('#stat-coins'),
      statShards: this.root.querySelector('#stat-shards'),
      stageTitle: this.root.querySelector('#stage-title'),
      stageObjective: this.root.querySelector('#stage-objective'),
      timerPill: this.root.querySelector('#timer-pill'),
      bossWrap: this.root.querySelector('#boss-bar-wrap'),
      bossName: this.root.querySelector('#boss-name'),
      bossHpText: this.root.querySelector('#boss-hp-text'),
      bossBarFill: this.root.querySelector('#boss-bar-fill'),
      toast: this.root.querySelector('#toast-banner'),
      interactPrompt: this.root.querySelector('#interact-prompt'),
      dialogueBox: this.root.querySelector('#dialogue-box'),
      dialogueSpeaker: this.root.querySelector('#dialogue-speaker'),
      dialogueText: this.root.querySelector('#dialogue-text'),
      controlsHint: this.root.querySelector('#controls-hint'),
      touchControls: this.root.querySelector('#touch-controls'),
      joystickZone: this.root.querySelector('#joystick-zone'),
      joystickKnob: this.root.querySelector('#joystick-knob'),
      overlay: this.root.querySelector('#overlay-backdrop'),
      modal: this.root.querySelector('#modal-card'),
      btnMap: this.root.querySelector('#btn-map'),
      btnSettings: this.root.querySelector('#btn-settings'),
      btnPause: this.root.querySelector('#btn-pause'),
      tbtnUse: this.root.querySelector('#tbtn-use'),
      tbtnDodge: this.root.querySelector('#tbtn-dodge'),
      tbtnAtk: this.root.querySelector('#tbtn-atk'),
      tbtnJump: this.root.querySelector('#tbtn-jump'),
    };

    this.els.btnPause.addEventListener('click', () => this.handlers.onPauseToggle?.());
    this.els.btnMap.addEventListener('click', () => this.handlers.onOpenMap?.());
    this.els.btnSettings.addEventListener('click', () => this.handlers.onOpenSettings?.());
    this.els.interactPrompt.addEventListener('click', () => this.handlers.onInteract?.());
    this.els.dialogueBox.addEventListener('click', () => this.handlers.onInteract?.());

    this.updateTouchVisibility();
    window.addEventListener('resize', () => this.updateTouchVisibility());
  }

  _bindTouchControls() {
    const zone = this.els.joystickZone;
    const knob = this.els.joystickKnob;
    let joyPointerId = null;
    const maxR = 38;

    const updateStick = (clientX, clientY) => {
      const rect = zone.getBoundingClientRect();
      const cx = rect.left + rect.width / 2;
      const cy = rect.top + rect.height / 2;
      let dx = clientX - cx;
      let dy = clientY - cy;
      const dist = Math.hypot(dx, dy);
      if (dist > maxR) {
        dx = (dx / dist) * maxR;
        dy = (dy / dist) * maxR;
      }
      knob.style.transform = `translate(${dx}px, ${dy}px)`;
      this.handlers.onJoystick?.(dx / maxR, dy / maxR, true);
    };

    zone.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      joyPointerId = e.pointerId;
      zone.setPointerCapture?.(e.pointerId);
      updateStick(e.clientX, e.clientY);
    });

    zone.addEventListener('pointermove', (e) => {
      if (e.pointerId !== joyPointerId) return;
      updateStick(e.clientX, e.clientY);
    });

    const endStick = (e) => {
      if (e.pointerId !== joyPointerId) return;
      joyPointerId = null;
      knob.style.transform = 'translate(0px, 0px)';
      this.handlers.onJoystick?.(0, 0, false);
    };
    zone.addEventListener('pointerup', endStick);
    zone.addEventListener('pointercancel', endStick);

    const bindTouchBtn = (btn, fn) => {
      btn.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        btn.classList.add('pressed');
        fn?.();
      });
      const release = () => btn.classList.remove('pressed');
      btn.addEventListener('pointerup', release);
      btn.addEventListener('pointercancel', release);
    };

    bindTouchBtn(this.els.tbtnJump, () => this.handlers.onJump?.());
    bindTouchBtn(this.els.tbtnAtk, () => this.handlers.onAttack?.());
    bindTouchBtn(this.els.tbtnDodge, () => this.handlers.onDodge?.());
    bindTouchBtn(this.els.tbtnUse, () => this.handlers.onInteract?.());
  }

  updateTouchVisibility(playing = false) {
    const isCoarse = window.matchMedia?.('(pointer: coarse)').matches || 'ontouchstart' in window || window.innerWidth <= 720;
    const showTouch = playing && (this.touchMode === 'on' || (this.touchMode === 'auto' && isCoarse));
    this.els.touchControls.classList.toggle('active', showTouch);
    this.els.controlsHint.style.display = playing && !showTouch ? 'block' : 'none';
  }

  setHUDVisible(visible) {
    this.els.hudTop.style.display = visible ? 'flex' : 'none';
    this.updateTouchVisibility(visible);
  }

  showToast(msg, duration = 3.0) {
    this.els.toast.textContent = msg;
    this.els.toast.style.display = 'block';
    this.toastTimer = duration;
  }

  showDialogue(speaker, text) {
    this.els.dialogueSpeaker.textContent = speaker;
    this.els.dialogueText.textContent = text;
    this.els.dialogueBox.style.display = 'block';
  }

  hideDialogue() {
    this.els.dialogueBox.style.display = 'none';
  }

  updateHUD(dt, state) {
    if (this.toastTimer > 0) {
      this.toastTimer -= dt;
      if (this.toastTimer <= 0) {
        this.els.toast.style.display = 'none';
      }
    }

    // Hearts
    let heartsHtml = '';
    for (let i = 0; i < state.maxHealth; i++) {
      const filled = i < state.health;
      heartsHtml += `<span class="heart-icon ${filled ? '' : 'empty'}">${filled ? '&#10084;' : '&#9825;'}</span>`;
    }
    this.els.heartsRow.setAttribute('aria-label', `Health: ${state.health} of ${state.maxHealth}`);
    if (this.els.heartsRow.innerHTML !== heartsHtml) {
      this.els.heartsRow.innerHTML = heartsHtml;
    }

    this.els.statCoins.textContent = `Coins: ${state.coins}`;
    this.els.statShards.textContent = `Shards: ${state.shards}/7`;
    this.els.stageTitle.textContent = `Stage ${state.stageNum}: ${state.stageName}`;
    this.els.stageObjective.textContent = state.objectiveText;

    // Timer
    if (state.timer !== null && state.timer !== undefined) {
      this.els.timerPill.style.display = 'inline-block';
      this.els.timerPill.textContent = `${Math.ceil(state.timer)}s`;
      this.els.timerPill.classList.toggle('urgent', state.timer <= 15);
    } else {
      this.els.timerPill.style.display = 'none';
    }

    // Boss bar
    if (state.boss) {
      this.els.bossWrap.style.display = 'block';
      this.els.bossName.textContent = state.boss.name;
      this.els.bossHpText.textContent = `${state.boss.hp} / ${state.boss.maxHp}`;
      this.els.bossBarFill.style.width = `${Math.max(0, (state.boss.hp / state.boss.maxHp) * 100)}%`;
    } else {
      this.els.bossWrap.style.display = 'none';
    }

    // Contextual interact prompt
    if (state.interactLabel && !state.dialogueOpen) {
      this.els.interactPrompt.textContent = state.interactLabel;
      this.els.interactPrompt.style.display = 'inline-block';
    } else {
      this.els.interactPrompt.style.display = 'none';
    }
  }

  hideModal() {
    this.els.overlay.style.display = 'none';
  }

  showTitleScreen(loadProgress = 1, unlockedStage = 0) {
    const ready = loadProgress >= 1;
    this.setHUDVisible(false);
    this.els.overlay.style.display = 'flex';
    this.els.modal.innerHTML = `
      <div class="game-badge">3D Fantasy Sky Adventure</div>
      <h1 class="modal-title">Sky-Heart Chronicles</h1>
      <p class="modal-subtitle">
        King Gloop has shattered the Sky-Heart Crystal, sending the floating islands drifting apart.
        Guide <strong>Pip the Chibi Knight</strong> across seven sky realms, master vehicles and crystal ruins,
        and restore the Sky-Heart!
      </p>
      ${
        !ready
          ? `<div class="loading-bar-wrap"><div class="loading-bar-fill" style="width:${Math.round(loadProgress * 100)}%"></div></div>
             <div style="font-size:12px;color:#cbd5e1;">Loading sky islands &amp; models (${Math.round(loadProgress * 100)}%)...</div>`
          : ''
      }
      <div class="btn-stack">
        <button class="primary-btn" id="start-game-btn" type="button" ${ready ? '' : 'disabled'}>
          ${unlockedStage > 0 ? 'Start / Continue Adventure' : 'Start Adventure'}
        </button>
        <div class="btn-row">
          <button class="secondary-btn" id="title-map-btn" type="button" ${ready ? '' : 'disabled'}>Stage Select</button>
          <button class="secondary-btn" id="title-settings-btn" type="button">Settings</button>
        </div>
      </div>
    `;

    this.els.modal.querySelector('#start-game-btn')?.addEventListener('click', () => this.handlers.onStart?.());
    this.els.modal.querySelector('#title-map-btn')?.addEventListener('click', () => this.handlers.onOpenMap?.());
    this.els.modal.querySelector('#title-settings-btn')?.addEventListener('click', () => this.handlers.onOpenSettings?.());
  }

  showPauseMenu() {
    this.els.overlay.style.display = 'flex';
    this.els.modal.innerHTML = `
      <div class="game-badge">Paused</div>
      <h2 class="modal-title">Take a Breather</h2>
      <p class="modal-subtitle">Ready to jump back into the sky islands?</p>
      <div class="btn-stack">
        <button class="primary-btn" id="resume-btn" type="button">Resume</button>
        <button class="secondary-btn" id="restart-stage-btn" type="button">Restart Current Stage</button>
        <button class="secondary-btn" id="pause-map-btn" type="button">World Map / Stage Select</button>
        <button class="secondary-btn" id="pause-settings-btn" type="button">Settings</button>
        <button class="secondary-btn" id="pause-title-btn" type="button">Return to Title</button>
      </div>
    `;
    this.els.modal.querySelector('#resume-btn').addEventListener('click', () => this.handlers.onResume?.());
    this.els.modal.querySelector('#restart-stage-btn').addEventListener('click', () => this.handlers.onRestartStage?.());
    this.els.modal.querySelector('#pause-map-btn').addEventListener('click', () => this.handlers.onOpenMap?.());
    this.els.modal.querySelector('#pause-settings-btn').addEventListener('click', () => this.handlers.onOpenSettings?.());
    this.els.modal.querySelector('#pause-title-btn').addEventListener('click', () => this.handlers.onReturnTitle?.());
  }

  showStageSelect(unlockedMax, completedSet) {
    this.els.overlay.style.display = 'flex';
    const tiles = STAGE_DEFS.map((st) => {
      const unlocked = st.id <= unlockedMax;
      const done = completedSet.has(st.id);
      return `
        <button class="stage-tile ${done ? 'completed' : ''}" data-stage="${st.id}" type="button" ${unlocked ? '' : 'disabled'}>
          <div class="stage-tile-num">Stage ${st.num} ${done ? '• Cleared' : unlocked ? '' : '• Locked'}</div>
          <div class="stage-tile-name">${st.name}</div>
        </button>
      `;
    }).join('');

    this.els.modal.innerHTML = `
      <div class="game-badge">Sky Archipelago</div>
      <h2 class="modal-title">World Map</h2>
      <p class="modal-subtitle">Travel to any unlocked floating island.</p>
      <div class="stage-grid">${tiles}</div>
      <button class="secondary-btn" id="close-map-btn" type="button">Back</button>
    `;

    this.els.modal.querySelectorAll('.stage-tile').forEach((btn) => {
      btn.addEventListener('click', () => {
        const idx = Number(btn.dataset.stage);
        this.handlers.onSelectStage?.(idx);
      });
    });
    this.els.modal.querySelector('#close-map-btn').addEventListener('click', () => this.handlers.onCloseModal?.());
  }

  showSettings(settings) {
    this.els.overlay.style.display = 'flex';
    this.els.modal.innerHTML = `
      <div class="game-badge">Preferences</div>
      <h2 class="modal-title">Settings</h2>
      <div class="settings-group">
        <label class="setting-row">
          <span>Sound Effects</span>
          <input type="range" id="set-sfx" min="0" max="1" step="0.05" value="${settings.sfx}" />
        </label>
        <label class="setting-row">
          <span>Music Volume</span>
          <input type="range" id="set-music" min="0" max="1" step="0.05" value="${settings.music}" />
        </label>
        <label class="setting-row">
          <span>Camera Sensitivity</span>
          <input type="range" id="set-sens" min="0.4" max="2.0" step="0.1" value="${settings.sensitivity}" />
        </label>
        <label class="setting-row">
          <span>Touch Controls</span>
          <select id="set-touch">
            <option value="auto" ${settings.touchMode === 'auto' ? 'selected' : ''}>Auto-Detect</option>
            <option value="on" ${settings.touchMode === 'on' ? 'selected' : ''}>Always Show</option>
            <option value="off" ${settings.touchMode === 'off' ? 'selected' : ''}>Always Hide</option>
          </select>
        </label>
      </div>
      <button class="primary-btn" id="close-settings-btn" type="button">Done</button>
    `;

    const sfxEl = this.els.modal.querySelector('#set-sfx');
    const musEl = this.els.modal.querySelector('#set-music');
    const sensEl = this.els.modal.querySelector('#set-sens');
    const touchEl = this.els.modal.querySelector('#set-touch');

    const emit = () => {
      this.touchMode = touchEl.value;
      this.handlers.onSettingsChange?.({
        sfx: Number(sfxEl.value),
        music: Number(musEl.value),
        sensitivity: Number(sensEl.value),
        touchMode: touchEl.value,
      });
    };

    sfxEl.addEventListener('input', emit);
    musEl.addEventListener('input', emit);
    sensEl.addEventListener('input', emit);
    touchEl.addEventListener('change', emit);
    this.els.modal.querySelector('#close-settings-btn').addEventListener('click', () => this.handlers.onCloseModal?.());
  }

  showDefeatScreen() {
    this.els.overlay.style.display = 'flex';
    this.els.modal.innerHTML = `
      <div class="game-badge">Knight Down</div>
      <h2 class="modal-title">Out of Hearts!</h2>
      <p class="modal-subtitle">
        Pip tumbled into the cloud sea, but the Sky-Heart’s magic stands ready to revive you.
      </p>
      <div class="btn-stack">
        <button class="primary-btn" id="retry-cp-btn" type="button">Retry from Checkpoint</button>
        <button class="secondary-btn" id="restart-full-btn" type="button">Restart Stage</button>
        <button class="secondary-btn" id="defeat-title-btn" type="button">Title Screen</button>
      </div>
    `;
    this.els.modal.querySelector('#retry-cp-btn').addEventListener('click', () => this.handlers.onRetryCheckpoint?.());
    this.els.modal.querySelector('#restart-full-btn').addEventListener('click', () => this.handlers.onRestartStage?.());
    this.els.modal.querySelector('#defeat-title-btn').addEventListener('click', () => this.handlers.onReturnTitle?.());
  }

  showVictoryScreen(stats) {
    this.els.overlay.style.display = 'flex';
    const mins = Math.floor(stats.elapsed / 60);
    const secs = Math.floor(stats.elapsed % 60).toString().padStart(2, '0');
    this.els.modal.innerHTML = `
      <div class="game-badge">Sky-Heart Restored!</div>
      <h2 class="modal-title">Victory Across the Skies!</h2>
      <p class="modal-subtitle">
        With King Gloop defeated and all seven Sky-Shards reunited, the Sky-Heart Crystal shines once more over Aetherhaven!
      </p>
      <div class="summary-grid">
        <div class="summary-cell"><div class="summary-val">${stats.shards}/7</div><div class="summary-lbl">Sky-Shards</div></div>
        <div class="summary-cell"><div class="summary-val">${stats.coins}</div><div class="summary-lbl">Star Coins</div></div>
        <div class="summary-cell"><div class="summary-val">${stats.chests}</div><div class="summary-lbl">Chests Opened</div></div>
        <div class="summary-cell"><div class="summary-val">${mins}:${secs}</div><div class="summary-lbl">Adventure Time</div></div>
      </div>
      <div class="btn-stack">
        <button class="primary-btn" id="victory-replay-btn" type="button">Play Again</button>
        <button class="secondary-btn" id="victory-map-btn" type="button">Explore Any Island</button>
      </div>
    `;
    this.els.modal.querySelector('#victory-replay-btn').addEventListener('click', () => this.handlers.onPlayAgain?.());
    this.els.modal.querySelector('#victory-map-btn').addEventListener('click', () => this.handlers.onOpenMap?.());
  }
}
