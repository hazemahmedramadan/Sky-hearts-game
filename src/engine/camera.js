import * as THREE from 'three';

/**
 * Smooth third-person adventure camera with continuous mouse/keyboard orbit,
 * vehicle auto-follow, scenery occlusion pull-in, and screen-shake.
 */
export class AdventureCamera {
  constructor(camera, domElement) {
    this.camera = camera;
    this.domElement = domElement;
    this.yaw = 0; // camera orbits behind -Z when yaw=0 -> looks toward +Z
    this.pitch = 0.42;
    this.distance = 11.5;
    this.sensitivity = 1.0;

    this.targetPos = new THREE.Vector3();
    this.currentLook = new THREE.Vector3();
    this.shakeTimer = 0;
    this.shakeAmp = 0;

    this.lastPointerX = 0;
    this.lastPointerY = 0;
    this.pointerLocked = false;
    this.pointerLockEnabled = false;
    this._hasPointerPosition = false;
    this.touchPointerId = null;
    this.isTouchDevice = window.matchMedia?.('(pointer: coarse)').matches || navigator.maxTouchPoints > 0;

    this._bindEvents();
  }

  _bindEvents() {
    this.domElement.addEventListener('pointerdown', (e) => {
      if (!this.pointerLockEnabled) return;
      if (e.pointerType === 'mouse' && e.button === 0) {
        this.domElement.requestPointerLock?.();
      } else if (e.pointerType === 'touch') {
        this.touchPointerId = e.pointerId;
        this.lastPointerX = e.clientX;
        this.lastPointerY = e.clientY;
        this.domElement.setPointerCapture?.(e.pointerId);
        e.preventDefault();
      }
    });

    window.addEventListener('pointermove', (e) => {
      if (e.pointerType === 'touch') {
        if (e.pointerId !== this.touchPointerId) return;
        const dx = e.clientX - this.lastPointerX;
        const dy = e.clientY - this.lastPointerY;
        this.lastPointerX = e.clientX;
        this.lastPointerY = e.clientY;
        this._applyLookDelta(dx, dy, 0.42);
        return;
      }
      if (e.pointerType !== 'mouse') return;
      const locked = document.pointerLockElement === this.domElement;
      const rect = this.domElement.getBoundingClientRect();
      const overCanvas = e.clientX >= rect.left && e.clientX <= rect.right && e.clientY >= rect.top && e.clientY <= rect.bottom;
      if (!locked && !overCanvas) {
        this._hasPointerPosition = false;
        return;
      }
      if (!locked && !this._hasPointerPosition) {
        this.lastPointerX = e.clientX;
        this.lastPointerY = e.clientY;
        this._hasPointerPosition = true;
        return;
      }
      const dx = locked ? e.movementX : e.clientX - this.lastPointerX;
      const dy = locked ? e.movementY : e.clientY - this.lastPointerY;
      this.lastPointerX = e.clientX;
      this.lastPointerY = e.clientY;
      this._applyLookDelta(dx, dy);
    });

    const endTouchLook = (e) => {
      if (e.pointerId === this.touchPointerId) this.touchPointerId = null;
    };
    window.addEventListener('pointerup', endTouchLook);
    window.addEventListener('pointercancel', endTouchLook);

    document.addEventListener('pointerlockchange', () => {
      this.pointerLocked = document.pointerLockElement === this.domElement;
      this._hasPointerPosition = false;
    });

    this.domElement.addEventListener('wheel', (e) => {
      this.distance = Math.max(7.5, Math.min(18, this.distance + e.deltaY * 0.008));
    }, { passive: true });

    this.domElement.addEventListener('contextmenu', (e) => e.preventDefault());
  }

  _applyLookDelta(dx, dy, sensitivityScale = 1) {
    const sensitivity = this.sensitivity * sensitivityScale;
    this.yaw -= dx * 0.004 * sensitivity;
    this.pitch = Math.max(0.16, Math.min(1.12, this.pitch + dy * 0.0032 * sensitivity));
  }

  releasePointerLock() {
    this.pointerLockEnabled = false;
    if (document.pointerLockElement === this.domElement) document.exitPointerLock?.();
    this.pointerLocked = false;
    this._hasPointerPosition = false;
    this.touchPointerId = null;
  }

  enablePointerLock() {
    this.pointerLockEnabled = true;
  }

  setSensitivity(val) {
    this.sensitivity = Math.max(0.4, Math.min(2.2, val));
  }

  shake(amp = 0.3, dur = 0.22) {
    this.shakeAmp = Math.max(this.shakeAmp, amp);
    this.shakeTimer = Math.max(this.shakeTimer, dur);
  }

  snapTo(pos, yaw = 0) {
    this.yaw = yaw;
    this.targetPos.copy(pos);
    this.currentLook.set(pos.x, pos.y + 1.4, pos.z);
  }

  update(dt, focusPos, focusYaw, mode, collisionWorld, input) {
    // Keyboard camera orbit (Q / E)
    if (input.orbitLeft) this.yaw += 1.9 * this.sensitivity * dt;
    if (input.orbitRight) this.yaw -= 1.9 * this.sensitivity * dt;

    // On touch devices, keep the camera behind the hero. Vehicles use the same follow behavior.
    const shouldFollowHeading = this.isTouchDevice || mode === 'boat' || mode === 'kart';
    if (shouldFollowHeading && !this.pointerLocked && this.touchPointerId === null && !input.orbitLeft && !input.orbitRight) {
      const desiredYaw = focusYaw + Math.PI;
      const diff = Math.atan2(Math.sin(desiredYaw - this.yaw), Math.cos(desiredYaw - this.yaw));
      this.yaw += diff * Math.min(1, dt * (this.isTouchDevice ? 5.5 : 3.2));
    }

    const aspect = window.innerWidth / Math.max(1, window.innerHeight);
    const portraitBoost = aspect < 0.85 ? 3.0 : 0;
    const desiredDist = (mode === 'boat' ? 14.5 : mode === 'kart' ? 12.2 : this.distance) + portraitBoost;

    const lookTargetY = focusPos.y + (mode === 'boat' ? 2.1 : 1.45);
    this.currentLook.lerp(new THREE.Vector3(focusPos.x, lookTargetY, focusPos.z), Math.min(1, dt * 10));

    const horiz = Math.cos(this.pitch) * desiredDist;
    const vert = Math.sin(this.pitch) * desiredDist;

    let camX = this.currentLook.x + Math.sin(this.yaw) * horiz;
    let camY = this.currentLook.y + vert;
    let camZ = this.currentLook.z + Math.cos(this.yaw) * horiz;

    // Pull camera inward along ray if obstructed by solid towers/boulders
    if (collisionWorld) {
      for (let t = 0.9; t >= 0.35; t -= 0.12) {
        if (!collisionWorld.isPointInsideObstacle(camX, camY, camZ, 0.5)) break;
        camX = this.currentLook.x + (camX - this.currentLook.x) * t;
        camY = this.currentLook.y + (camY - this.currentLook.y) * t + 0.35;
        camZ = this.currentLook.z + (camZ - this.currentLook.z) * t;
      }
    }

    if (this.shakeTimer > 0) {
      this.shakeTimer = Math.max(0, this.shakeTimer - dt);
      const s = this.shakeAmp * (this.shakeTimer / 0.22);
      camX += (Math.random() - 0.5) * s;
      camY += (Math.random() - 0.5) * s;
      camZ += (Math.random() - 0.5) * s;
      if (this.shakeTimer <= 0) this.shakeAmp = 0;
    }

    this.camera.position.set(camX, camY, camZ);
    this.camera.lookAt(this.currentLook);
  }
}
