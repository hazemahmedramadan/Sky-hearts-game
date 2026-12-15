import * as THREE from 'three';
import { AssetLibrary } from './engine/assets.js';
import { SoundEngine } from './engine/audio.js';
import { CollisionWorld } from './engine/collision.js';
import { AdventureCamera } from './engine/camera.js';
import { VFXManager } from './engine/vfx.js';
import { InputManager } from './engine/input.js';
import { PlayerController } from './game/player.js';
import { EnemyManager } from './game/enemies.js';
import { WorldBuilder } from './game/worldBuilder.js';
import { buildStage, STAGE_DEFS } from './game/stages.js';
import { GameUI } from './ui/hud.js';

/**
 * Main Sky-Heart Chronicles game orchestrator.
 */
class SkyHeartGame {
  constructor() {
    this.canvas = document.getElementById('game-canvas');
    this.uiRoot = document.getElementById('ui-root');

    this.renderer = new THREE.WebGLRenderer({ canvas: this.canvas, antialias: true, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0xbae6fd);
    this.scene.fog = new THREE.FogExp2(0xdbeafe, 0.0068);

    this.threeCam = new THREE.PerspectiveCamera(54, window.innerWidth / window.innerHeight, 0.1, 260);
    this.advCam = new AdventureCamera(this.threeCam, this.canvas);

    this._setupLights();

    this.assets = new AssetLibrary();
    this.audio = new SoundEngine();
    this.collision = new CollisionWorld();
    this.vfx = new VFXManager(this.scene);
    this.input = new InputManager(this.canvas);

    this.settings = {
      sfx: 0.7,
      music: 0.35,
      sensitivity: 1.0,
      touchMode: 'auto',
    };

    // Campaign progression
    this.mode = 'title'; // 'title' | 'playing' | 'paused' | 'defeat' | 'victory' | 'modal'
    this.returnMode = 'title';
    this.currentStageIdx = 0;
    this.unlockedStageMax = 0;
    this.completedStages = new Set();
    this.coins = 0;
    this.chestsOpened = 0;
    this.elapsedTime = 0;
    this.portalTransitionLock = 0;

    this.dialogueQueue = [];
    this.dialogueSpeaker = '';
    this.dialogueOpen = false;

    this.player = null;
    this.enemies = null;
    this.worldBuilder = null;
    this.stageState = null;

    this.ui = new GameUI(this.uiRoot, {
      onStart: () => this.startCampaign(),
      onPauseToggle: () => this.togglePause(),
      onResume: () => this.resumeGame(),
      onRestartStage: () => this.loadStage(this.currentStageIdx, true),
      onRetryCheckpoint: () => this.retryFromCheckpoint(),
      onReturnTitle: () => this.returnToTitle(),
      onOpenMap: () => this.openMap(),
      onOpenSettings: () => this.openSettings(),
      onCloseModal: () => this.closeModal(),
      onSelectStage: (idx) => this.loadStage(idx, true),
      onPlayAgain: () => this.startFreshCampaign(),
      onSettingsChange: (s) => this.applySettings(s),
      onJoystick: (x, y, active) => this.input.setJoystick(x, y, active),
      onJump: () => this._handleJump(),
      onAttack: () => this._handleAttack(),
      onDodge: () => this._handleDodge(),
      onInteract: () => this._handleInteract(),
    });

    this.input.callbacks.onJump = () => this._handleJump();
    this.input.callbacks.onAttack = () => this._handleAttack();
    this.input.callbacks.onSpin = () => this._handleSpin();
    this.input.callbacks.onDodge = () => this._handleDodge();
    this.input.callbacks.onInteract = () => this._handleInteract();
    this.input.callbacks.onPause = () => this.togglePause();

    window.addEventListener('resize', () => this._onResize());
    this._boot();
  }

  _setupLights() {
    const hemi = new THREE.HemisphereLight(0xe0f2fe, 0x334155, 0.95);
    this.scene.add(hemi);

    const sun = new THREE.DirectionalLight(0xfffbeb, 1.55);
    sun.position.set(24, 42, 22);
    sun.castShadow = true;
    sun.shadow.mapSize.set(1024, 1024);
    sun.shadow.camera.near = 5;
    sun.shadow.camera.far = 130;
    const d = 40;
    sun.shadow.camera.left = -d;
    sun.shadow.camera.right = d;
    sun.shadow.camera.top = d;
    sun.shadow.camera.bottom = -d;
    sun.shadow.bias = -0.0008;
    this.scene.add(sun);
    this.sunLight = sun;
  }

  async _boot() {
    this.ui.showTitleScreen(0.05, this.unlockedStageMax);
    await this.assets.preloadAll((p) => {
      if (this.mode === 'title') {
        this.ui.showTitleScreen(p, this.unlockedStageMax);
      }
    });

    this.player = new PlayerController(this.scene, this.assets, this.vfx, this.audio);
    this.enemies = new EnemyManager(this.scene, this.assets, this.vfx, this.audio);
    this.worldBuilder = new WorldBuilder(this.scene, this.assets, this.collision, this.vfx, this.audio);

    // Load Stage 1 in the background behind the title screen so the 3D scene looks alive!
    this.loadStage(0, false);
    this.mode = 'title';
    this.ui.showTitleScreen(1, this.unlockedStageMax);

    this.lastTime = performance.now();
    requestAnimationFrame((t) => this._loop(t));
  }

  _onResize() {
    const w = window.innerWidth;
    const h = window.innerHeight;
    this.threeCam.aspect = w / Math.max(1, h);
    this.threeCam.updateProjectionMatrix();
    this.renderer.setSize(w, h);
    this.ui.updateTouchVisibility(this.mode === 'playing');
  }

  startCampaign() {
    this.audio.unlock();
    this.loadStage(this.currentStageIdx, true);
  }

  startFreshCampaign() {
    this.audio.unlock();
    this.coins = 0;
    this.chestsOpened = 0;
    this.elapsedTime = 0;
    this.completedStages.clear();
    this.unlockedStageMax = 0;
    this.player.hasSpinSlash = false;
    this.player.hasTurboCharm = false;
    this.loadStage(0, true);
  }

  loadStage(stageIdx, enterPlaying = true) {
    this.currentStageIdx = stageIdx;
    this.unlockedStageMax = Math.max(this.unlockedStageMax, stageIdx);
    this.vfx.clearDynamic();
    this.dialogueQueue = [];
    this.dialogueOpen = false;
    this.ui.hideDialogue();

    const hooks = {
      toast: (msg) => this.ui.showToast(msg, 3.2),
    };

    this.stageState = buildStage(stageIdx, this.worldBuilder, this.enemies, this.player, hooks);
    this.collision.voidY = this.stageState.def.voidY;

    this.scene.background.setHex(this.stageState.def.skyHorizon);
    this.scene.fog.color.setHex(this.stageState.def.fogColor);
    this.audio.setMood(this.stageState.def.mood);

    this.player.fullHeal();
    this.player.resetForStage(this.stageState.spawnPos, this.stageState.spawnYaw);
    this.advCam.snapTo(this.player.pos, this.stageState.spawnYaw + Math.PI);

    if (enterPlaying) {
      this.mode = 'playing';
      this.advCam.enablePointerLock();
      this.ui.hideModal();
      this.ui.setHUDVisible(true);
      this.ui.showToast(`Stage ${this.stageState.def.num}: ${this.stageState.def.name}`, 2.6);
    }
  }

  retryFromCheckpoint() {
    this.audio.unlock();
    this.dialogueQueue = [];
    this.dialogueOpen = false;
    this.ui.hideDialogue();
    this.player.dead = false;
    this.player.fullHeal();
    this.player.respawnAtCheckpoint(false);
    this.mode = 'playing';
    this.advCam.enablePointerLock();
    this.ui.hideModal();
    this.ui.setHUDVisible(true);
  }

  togglePause() {
    if (this.mode === 'playing') {
      this.advCam.releasePointerLock();
      this.mode = 'paused';
      this.ui.hideDialogue();
      this.ui.setHUDVisible(false);
      this.ui.showPauseMenu();
    } else if (this.mode === 'paused') {
      this.resumeGame();
    }
  }

  resumeGame() {
    this.audio.unlock();
    this.mode = 'playing';
    this.advCam.enablePointerLock();
    this.ui.hideModal();
    this.ui.setHUDVisible(true);
    if (this.dialogueOpen && this.currentDialogueLine) {
      this.ui.showDialogue(this.dialogueSpeaker, this.currentDialogueLine);
    }
  }

  returnToTitle() {
    this.advCam.releasePointerLock();
    this.dialogueQueue = [];
    this.dialogueOpen = false;
    this.ui.hideDialogue();
    this.mode = 'title';
    this.ui.showTitleScreen(1, this.unlockedStageMax);
  }

  openMap() {
    this.returnMode = this.mode === 'playing' ? 'paused' : this.mode;
    if (this.mode === 'playing') {
      this.advCam.releasePointerLock();
      this.ui.hideDialogue();
      this.ui.setHUDVisible(false);
    }
    this.mode = 'modal';
    this.ui.showStageSelect(this.unlockedStageMax, this.completedStages);
  }

  openSettings() {
    this.returnMode = this.mode === 'playing' ? 'paused' : this.mode;
    if (this.mode === 'playing') {
      this.advCam.releasePointerLock();
      this.ui.hideDialogue();
      this.ui.setHUDVisible(false);
    }
    this.mode = 'modal';
    this.ui.showSettings(this.settings);
  }

  closeModal() {
    if (this.returnMode === 'paused') {
      this.mode = 'paused';
      this.ui.showPauseMenu();
    } else if (this.returnMode === 'victory') {
      this.mode = 'victory';
      this.ui.showVictoryScreen({
        shards: this.completedStages.size,
        coins: this.coins,
        chests: this.chestsOpened,
        elapsed: this.elapsedTime,
      });
    } else {
      this.mode = 'title';
      this.ui.showTitleScreen(1, this.unlockedStageMax);
    }
  }

  applySettings(s) {
    this.settings = { ...this.settings, ...s };
    this.audio.setVolumes(this.settings.sfx, this.settings.music);
    this.advCam.setSensitivity(this.settings.sensitivity);
    this.ui.updateTouchVisibility(this.mode === 'playing');
  }

  _handleJump() {
    if (this.mode !== 'playing') return;
    this.audio.unlock();
    if (this.dialogueOpen) {
      this._advanceDialogue();
      return;
    }
    this.player.triggerJump();
  }

  _handleAttack() {
    if (this.mode !== 'playing') return;
    this.audio.unlock();
    if (this.dialogueOpen) {
      this._advanceDialogue();
      return;
    }
    this.player.triggerAttack(false);
  }

  _handleSpin() {
    if (this.mode !== 'playing') return;
    this.audio.unlock();
    if (this.dialogueOpen) return;
    if (this.player.hasSpinSlash) {
      this.player.triggerAttack(true);
    }
  }

  _handleDodge() {
    if (this.mode !== 'playing') return;
    this.audio.unlock();
    if (this.dialogueOpen) return;
    this.player.triggerDodge();
  }

  _handleInteract() {
    if (this.mode !== 'playing') return;
    this.audio.unlock();

    if (this.dialogueOpen) {
      this._advanceDialogue();
      return;
    }

    const near = this.worldBuilder.findNearestInteraction(this.player);
    if (!near) return;

    if (near.type === 'exit_vehicle') {
      this.player.exitVehicle(false, this.collision);
    } else if (near.type === 'enter_vehicle') {
      this.player.enterVehicle(near.target.kind, near.target);
    } else if (near.type === 'chest') {
      const chest = near.target;
      chest.opened = true;
      this.chestsOpened++;
      this.coins += chest.coins;
      this.player.health = Math.min(this.player.maxHealth, this.player.health + 1);
      this.audio.playShard();
      this.vfx.burst(chest.x, chest.y + 1.0, chest.z, 0xfbbf24, 20, 6, 1.0);
      this.ui.showToast(`Chest opened! +${chest.coins} Coins & +1 Heart!`, 2.6);
    } else if (near.type === 'broadsword') {
      near.target.claimed = true;
      this.player.hasSpinSlash = true;
      this.audio.playShard();
      this.vfx.burst(near.target.x, near.target.y + 1.5, near.target.z, 0xfbbf24, 24, 6.5, 1.1);
      this.ui.showToast('Sky-Blade Awakened! Press [R] for Whirlwind Spin Slash!', 3.6);
    } else if (near.type === 'rocket') {
      const r = near.target;
      if (!r.ready) {
        this.ui.showToast(`Need ${3 - r.coresFound} more Hyper-Cores to fuel the Rocket!`, 2.5);
      } else {
        r.launched = true;
        this.audio.playShard();
        this.vfx.burst(r.x, r.y + 1.2, r.z, 0xf97316, 28, 8, 1.3);
        this.stageState.shardUnlocked = true;
        this.worldBuilder.skyShard.unlocked = true;
        this.worldBuilder.skyShard.grp.visible = true;
        this.stageState.objectiveText = 'Rocket Fueled! Claim Sky-Shard #6 & Enter the Citadel Portal!';
        this.ui.showToast('Rocket Thrusters Ignited! Claim Sky-Shard #6!', 3.2);
      }
    } else if (near.type === 'npc') {
      this.dialogueSpeaker = near.target.name;
      this.dialogueQueue = [...near.target.lines];
      this.dialogueOpen = true;
      this._advanceDialogue();
    }
  }

  _advanceDialogue() {
    if (this.dialogueQueue.length === 0) {
      this.dialogueOpen = false;
      this.currentDialogueLine = '';
      this.ui.hideDialogue();
      return;
    }
    const line = this.dialogueQueue.shift();
    this.currentDialogueLine = line;
    this.ui.showDialogue(this.dialogueSpeaker, line);
  }

  _loop(now) {
    const dt = Math.min(0.05, Math.max(0.001, (now - this.lastTime) / 1000));
    this.lastTime = now;
    const timeSec = now / 1000;

    if (this.mode === 'title') {
      // Gentle showcase orbit around Aetherhaven while on Title Screen
      this.advCam.yaw += dt * 0.16;
      this.advCam.update(dt, new THREE.Vector3(0, 1.2, 0), 0, 'foot', this.collision, { orbitLeft: false, orbitRight: false });
      this.vfx.update(dt, timeSec, new THREE.Vector3(0, 0, 0));
      this.worldBuilder?.update(dt, timeSec, this.player, this.advCam, {});
    } else if (this.mode === 'playing') {
      this.elapsedTime += dt;
      if (this.portalTransitionLock > 0) this.portalTransitionLock -= dt;

      this.input.update();
      this.player.update(dt, this.input, this.advCam.yaw, this.collision);

      // Keep sun shadow camera centered near player
      if (this.sunLight) {
        this.sunLight.position.set(this.player.pos.x + 24, this.player.pos.y + 42, this.player.pos.z + 22);
        this.sunLight.target.position.copy(this.player.pos);
        this.sunLight.target.updateMatrixWorld();
      }

      // Stage 4 cloud-sea foot safeguard
      if (this.currentStageIdx === 3 && this.player.mode === 'foot' && this.player.pos.y < -0.15) {
        this.player.respawnAtCheckpoint(true);
      }

      this.enemies.update(dt, this.player, this.collision, this.advCam, (enemy) => {
        this.coins += enemy.kind === 'boss' ? 25 : enemy.kind === 'beetle' ? 4 : 2;
        this.stageState?.onEnemyDefeated?.(enemy);
      });

      this.worldBuilder.update(dt, timeSec, this.player, this.advCam, {
        onPickup: (pk) => {
          if (pk.kind === 'coin') {
            this.coins++;
            this.audio.playCoin();
          } else if (pk.kind === 'heart') {
            this.player.health = Math.min(this.player.maxHealth, this.player.health + 1);
            this.audio.playHeart();
            this.ui.showToast('Heart Restored!', 1.8);
          } else if (pk.kind === 'quest' || pk.kind === 'ring') {
            this.audio.playSwitch();
          }
          this.stageState?.onPickup?.(pk);
        },
        onCheckpoint: () => {
          this.player.health = Math.min(this.player.maxHealth, this.player.health + 1);
          this.ui.showToast('Checkpoint Activated! (+1 Heart)', 2.4);
        },
        onSkyShard: () => {
          this.stageState.shardCollected = true;
          this.completedStages.add(this.currentStageIdx);
          if (this.currentStageIdx === 6) {
            // Final Victory!
            this.audio.setMood('victory');
            this.audio.playVictory();
            this.advCam.releasePointerLock();
            this.mode = 'victory';
            this.ui.setHUDVisible(false);
            this.ui.showVictoryScreen({
              shards: this.completedStages.size,
              coins: this.coins,
              chests: this.chestsOpened,
              elapsed: this.elapsedTime,
            });
          } else {
            this.unlockedStageMax = Math.max(this.unlockedStageMax, this.currentStageIdx + 1);
            if (this.stageState.portal) {
              this.worldBuilder.unlockPortal(this.stageState.portal);
              this.stageState.objectiveText = `Step into the Sky-Portal to ${this.stageState.portal.label}!`;
            }
            this.ui.showToast(`Sky-Shard #${this.currentStageIdx + 1} Restored! Enter the Sky-Portal!`, 3.6);
          }
        },
        onPortal: (pt) => {
          if (this.portalTransitionLock > 0) return;
          this.portalTransitionLock = 1.0;
          this.audio.playCheckpoint();
          this.loadStage(pt.targetStageIdx, true);
        },
      });

      this.stageState?.onUpdate?.(dt);

      if (this.player.dead) {
        this.advCam.releasePointerLock();
        this.dialogueQueue = [];
        this.dialogueOpen = false;
        this.ui.hideDialogue();
        this.mode = 'defeat';
        this.ui.setHUDVisible(false);
        this.ui.showDefeatScreen();
      }

      this.advCam.update(dt, this.player.pos, this.player.yaw, this.player.mode, this.collision, this.input);
      this.vfx.update(dt, timeSec, this.player.pos);

      const near = this.worldBuilder.findNearestInteraction(this.player);
      const boss = this.enemies.getBoss();
      this.ui.updateHUD(dt, {
        health: this.player.health,
        maxHealth: this.player.maxHealth,
        coins: this.coins,
        shards: this.completedStages.size,
        stageNum: this.stageState.def.num,
        stageName: this.stageState.def.name,
        objectiveText: this.stageState.objectiveText,
        timer: this.stageState.timer,
        boss: boss ? { name: boss.name, hp: boss.hp, maxHp: boss.maxHp } : null,
        interactLabel: near ? near.label : null,
        dialogueOpen: this.dialogueOpen,
      });
    }

    this.renderer.render(this.scene, this.threeCam);
    requestAnimationFrame((t) => this._loop(t));
  }
}

new SkyHeartGame();
