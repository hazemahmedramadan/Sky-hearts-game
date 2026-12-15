/**
 * Unified Keyboard, Mouse, and Touch Virtual-Joystick input controller.
 */
export class InputManager {
  constructor(canvas) {
    this.canvas = canvas;
    this.keys = new Set();

    this.moveX = 0;
    this.moveY = 0;
    this.orbitLeft = false;
    this.orbitRight = false;

    this.joyActive = false;
    this.joyX = 0;
    this.joyY = 0;

    this.callbacks = {
      onJump: null,
      onAttack: null,
      onSpin: null,
      onDodge: null,
      onInteract: null,
      onPause: null,
    };

    this._bindKeyboard();
    this._bindMouse();
  }

  _bindKeyboard() {
    window.addEventListener('keydown', (e) => {
      const code = e.code;
      if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(code)) {
        e.preventDefault();
      }
      const firstPress = !this.keys.has(code);
      this.keys.add(code);

      if (!firstPress) return;
      if (code === 'Space') this.callbacks.onJump?.();
      else if (code === 'KeyJ') this.callbacks.onAttack?.();
      else if (code === 'KeyR') this.callbacks.onSpin?.();
      else if (code === 'ShiftLeft' || code === 'ShiftRight' || code === 'KeyK') this.callbacks.onDodge?.();
      else if (code === 'KeyE' || code === 'KeyF' || code === 'Enter') this.callbacks.onInteract?.();
      else if (code === 'Escape' || code === 'KeyP') this.callbacks.onPause?.();
    });

    window.addEventListener('keyup', (e) => {
      this.keys.delete(e.code);
    });

    window.addEventListener('blur', () => {
      this.keys.clear();
    });
  }

  _bindMouse() {
    this.canvas.addEventListener('pointerdown', (e) => {
      if (e.pointerType === 'mouse' && e.button === 0 && !e.shiftKey) {
        this.callbacks.onAttack?.();
      }
    });
  }

  setJoystick(x, y, active) {
    this.joyX = Math.max(-1, Math.min(1, x));
    this.joyY = Math.max(-1, Math.min(1, y));
    this.joyActive = active;
  }

  update() {
    let kx = 0;
    let ky = 0;
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) kx -= 1;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) kx += 1;
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) ky -= 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) ky += 1;

    if (kx !== 0 || ky !== 0) {
      const len = Math.hypot(kx, ky);
      this.moveX = kx / len;
      this.moveY = ky / len;
    } else if (this.joyActive) {
      this.moveX = this.joyX;
      this.moveY = this.joyY;
    } else {
      this.moveX = 0;
      this.moveY = 0;
    }

    this.orbitLeft = this.keys.has('KeyQ');
    this.orbitRight = this.keys.has('KeyC');
  }
}
