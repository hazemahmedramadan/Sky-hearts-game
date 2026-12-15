import * as THREE from 'three';

/**
 * Playable Chibi Knight controller supporting on-foot platforming/combat
 * plus seamless Sky-Skiff (boat) and Pocket Kart (kart) driving modes.
 */
export class PlayerController {
  constructor(scene, assets, vfx, audio) {
    this.scene = scene;
    this.assets = assets;
    this.vfx = vfx;
    this.audio = audio;

    this.group = new THREE.Group();
    this.scene.add(this.group);

    this.rig = this.assets.instantiate('hero', 0.85);
    this.group.add(this.rig.root);

    // Core physics & state
    this.pos = new THREE.Vector3(0, 1, 0);
    this.vel = new THREE.Vector3(0, 0, 0);
    this.yaw = 0;
    this.radius = 0.55;
    this.height = 1.75;

    this.grounded = false;
    this.coyoteTimer = 0;
    this.jumpBuffer = 0;
    this.onSurface = null;

    // Health & progression
    this.maxHealth = 5;
    this.health = 5;
    this.invulnTimer = 0;
    this.flashTimer = 0;
    this.hasSpinSlash = false;
    this.hasTurboCharm = false;

    // Combat & dodge
    this.attackTimer = 0;
    this.attackCooldown = 0;
    this.attackCombo = 0;
    this.attackIsSpin = false;
    this.attackHitIds = new Set();

    this.dodgeTimer = 0;
    this.dodgeCooldown = 0;
    this.dodgeDir = new THREE.Vector3(0, 0, 1);

    // Vehicle state
    this.mode = 'foot'; // 'foot' | 'boat' | 'kart'
    this.vehicle = null;
    this.vehicleSpeed = 0;
    this.vehicleSteer = 0;
    this.boostTimer = 0;

    // Checkpoint
    this.checkpointPos = new THREE.Vector3(0, 1, 0);
    this.checkpointYaw = 0;

    this.animTime = 0;
    this.dead = false;
  }

  resetForStage(spawnPos, yaw = 0) {
    this.exitVehicle(true);
    this.pos.copy(spawnPos);
    this.vel.set(0, 0, 0);
    this.yaw = yaw;
    this.checkpointPos.copy(spawnPos);
    this.checkpointYaw = yaw;
    this.grounded = false;
    this.coyoteTimer = 0;
    this.jumpBuffer = 0;
    this.attackTimer = 0;
    this.attackCooldown = 0;
    this.dodgeTimer = 0;
    this.dodgeCooldown = 0;
    this.invulnTimer = 0;
    this.flashTimer = 0;
    this.dead = false;
    this.group.visible = true;
    this.assets.clearFlash(this.rig);
    this._syncTransform();
  }

  fullHeal() {
    this.health = this.maxHealth;
  }

  setCheckpoint(pos, yaw = this.yaw) {
    this.checkpointPos.copy(pos);
    this.checkpointYaw = yaw;
  }

  enterVehicle(mode, vehicleEntity) {
    this.mode = mode;
    this.vehicle = vehicleEntity;
    this.vehicleSpeed = 0;
    this.vehicleSteer = 0;
    this.vel.set(0, 0, 0);
    this.pos.copy(vehicleEntity.pos);
    this.yaw = vehicleEntity.yaw;
    vehicleEntity.occupied = true;
    this.audio.playSwitch();
  }

  exitVehicle(silent = false, collisionWorld = null) {
    if (this.mode === 'foot' || !this.vehicle) {
      this.mode = 'foot';
      this.vehicle = null;
      return;
    }
    const v = this.vehicle;
    v.occupied = false;

    let placed = false;
    if (collisionWorld) {
      for (const dist of [2.2, 3.0, 1.5]) {
        for (let i = 0; i < 8; i++) {
          const ang = v.yaw + (i * Math.PI) / 4;
          const tx = v.pos.x + Math.sin(ang) * dist;
          const tz = v.pos.z + Math.cos(ang) * dist;
          const g = collisionWorld.sampleGround(tx, tz, v.pos.y + 1.5, 1.5);
          if (g.y > -Infinity) {
            this.pos.set(tx, g.y + 0.15, tz);
            placed = true;
            break;
          }
        }
        if (placed) break;
      }
    }

    if (!placed) {
      const sideOffset = new THREE.Vector3(Math.cos(v.yaw) * 1.6, 0.5, -Math.sin(v.yaw) * 1.6);
      this.pos.copy(v.pos).add(sideOffset);
    }

    this.vel.set(0, 2.0, 0);
    this.mode = 'foot';
    this.vehicle = null;
    if (!silent) this.audio.playJump();
  }

  triggerJump() {
    this.jumpBuffer = 0.14;
  }

  triggerDodge() {
    if (this.dead || this.mode !== 'foot') return;
    if (this.dodgeCooldown > 0 || this.dodgeTimer > 0) return;
    this.dodgeTimer = 0.24;
    this.dodgeCooldown = 0.55;
    this.invulnTimer = Math.max(this.invulnTimer, 0.28);
    this.dodgeDir.set(Math.sin(this.yaw), 0, Math.cos(this.yaw)).normalize();
    this.vfx.burst(this.pos.x, this.pos.y + 0.3, this.pos.z, 0xe2e8f0, 7, 3.2, 0.7);
    this.audio.playDodge();
  }

  triggerAttack(spin = false) {
    if (this.dead || this.mode !== 'foot') return;
    if (this.attackCooldown > 0) return;
    this.attackIsSpin = spin && this.hasSpinSlash;
    this.attackTimer = this.attackIsSpin ? 0.36 : 0.24;
    this.attackCooldown = this.attackIsSpin ? 0.58 : 0.3;
    this.attackHitIds.clear();
    if (!this.attackIsSpin) {
      this.attackCombo = (this.attackCombo + 1) % 3;
    }
    const col = this.attackIsSpin ? 0xfbbf24 : 0x7dd3fc;
    this.vfx.spawnSlashArc(this.pos.x, this.pos.y, this.pos.z, this.yaw, col, this.attackIsSpin);
    this.audio.playSlash(this.attackIsSpin ? 3 : this.attackCombo);
  }

  takeDamage(amount = 1, knockFrom = null, camera = null) {
    if (this.dead || this.invulnTimer > 0) return false;
    this.health = Math.max(0, this.health - amount);
    this.invulnTimer = 1.25;
    this.flashTimer = 0.25;
    this.assets.flashRig(this.rig, 0xff3b5c, 1.1);
    this.audio.playPlayerHurt();
    this.vfx.burst(this.pos.x, this.pos.y + 0.9, this.pos.z, 0xfb7185, 12, 4.5, 0.9);
    if (camera) camera.shake(0.32, 0.24);

    if (knockFrom && this.mode === 'foot') {
      const dx = this.pos.x - knockFrom.x;
      const dz = this.pos.z - knockFrom.z;
      const len = Math.hypot(dx, dz) || 1;
      this.vel.x = (dx / len) * 7.5;
      this.vel.z = (dz / len) * 7.5;
      this.vel.y = 5.2;
      this.grounded = false;
    }

    if (this.health <= 0) {
      this.dead = true;
    }
    return true;
  }

  respawnAtCheckpoint(damageHeart = true) {
    if (damageHeart) {
      this.health = Math.max(0, this.health - 1);
      this.invulnTimer = 1.4;
      this.audio.playPlayerHurt();
      if (this.health <= 0) {
        this.dead = true;
        return;
      }
    }
    if (this.vehicle) {
      this.vehicle.pos.copy(this.checkpointPos);
      this.vehicle.yaw = this.checkpointYaw;
      this.vehicleSpeed = 0;
    }
    this.pos.copy(this.checkpointPos);
    this.vel.set(0, 0, 0);
    this.yaw = this.checkpointYaw;
    this.vfx.burst(this.pos.x, this.pos.y + 1, this.pos.z, 0x38bdf8, 14, 4.5, 0.9);
  }

  update(dt, input, cameraYaw, collisionWorld) {
    this.animTime += dt;

    if (this.invulnTimer > 0) this.invulnTimer = Math.max(0, this.invulnTimer - dt);
    if (this.flashTimer > 0) {
      this.flashTimer = Math.max(0, this.flashTimer - dt);
      if (this.flashTimer <= 0) this.assets.clearFlash(this.rig);
    }
    if (this.attackTimer > 0) this.attackTimer = Math.max(0, this.attackTimer - dt);
    if (this.attackCooldown > 0) this.attackCooldown = Math.max(0, this.attackCooldown - dt);
    if (this.dodgeTimer > 0) this.dodgeTimer = Math.max(0, this.dodgeTimer - dt);
    if (this.dodgeCooldown > 0) this.dodgeCooldown = Math.max(0, this.dodgeCooldown - dt);
    if (this.jumpBuffer > 0) this.jumpBuffer = Math.max(0, this.jumpBuffer - dt);
    if (this.boostTimer > 0) this.boostTimer = Math.max(0, this.boostTimer - dt);

    // Invulnerability blink feedback
    this.group.visible = this.invulnTimer <= 0 || Math.floor(this.invulnTimer * 16) % 2 === 0;

    if (this.dead) return;

    if (this.mode === 'boat') {
      this._updateBoat(dt, input, collisionWorld);
    } else if (this.mode === 'kart') {
      this._updateKart(dt, input, collisionWorld);
    } else {
      this._updateFoot(dt, input, cameraYaw, collisionWorld);
    }

    this._animateHeroRig(dt);
    this._syncTransform();
  }

  _updateFoot(dt, input, cameraYaw, world) {
    // Carry hero along moving platform if standing on one
    if (this.grounded && this.onSurface && this.onSurface.type === 'moving') {
      this.pos.x += this.onSurface.dx;
      this.pos.y += this.onSurface.dy;
      this.pos.z += this.onSurface.dz;
    }

    const baseSpeed = this.hasTurboCharm ? 9.2 : 8.0;
    const sinY = Math.sin(cameraYaw);
    const cosY = Math.cos(cameraYaw);

    // Camera-relative movement direction
    // Camera sits at (+sin(yaw), +cos(yaw)) looking toward (-sin(yaw), -cos(yaw)).
    // input.moveY is -1 for W/Up (forward) and +1 for S/Down (backward).
    const fwd = -input.moveY;
    const moveX = input.moveX * cosY + fwd * (-sinY);
    const moveZ = input.moveX * (-sinY) + fwd * (-cosY);
    const mag = Math.hypot(moveX, moveZ);

    if (this.dodgeTimer > 0) {
      this.vel.x = this.dodgeDir.x * 15.5;
      this.vel.z = this.dodgeDir.z * 15.5;
    } else if (mag > 0.05) {
      const nx = moveX / mag;
      const nz = moveZ / mag;
      const spd = baseSpeed * Math.min(1, mag);
      this.vel.x += (nx * spd - this.vel.x) * Math.min(1, dt * 14);
      this.vel.z += (nz * spd - this.vel.z) * Math.min(1, dt * 14);
      const targetYaw = Math.atan2(nx, nz);
      const diff = Math.atan2(Math.sin(targetYaw - this.yaw), Math.cos(targetYaw - this.yaw));
      this.yaw += diff * Math.min(1, dt * 14);
    } else {
      const decel = this.grounded ? 14 : 4;
      this.vel.x += (0 - this.vel.x) * Math.min(1, dt * decel);
      this.vel.z += (0 - this.vel.z) * Math.min(1, dt * decel);
    }

    // Small forward lunge during attack
    if (this.attackTimer > 0.14) {
      this.pos.x += Math.sin(this.yaw) * 3.2 * dt;
      this.pos.z += Math.cos(this.yaw) * 3.2 * dt;
    }

    if (this.grounded) {
      this.coyoteTimer = 0.12;
    } else {
      this.coyoteTimer = Math.max(0, this.coyoteTimer - dt);
    }

    if (this.jumpBuffer > 0 && this.coyoteTimer > 0) {
      this.vel.y = 11.4;
      this.grounded = false;
      this.coyoteTimer = 0;
      this.jumpBuffer = 0;
      this.audio.playJump();
      this.vfx.burst(this.pos.x, this.pos.y + 0.15, this.pos.z, 0xe2e8f0, 6, 2.5, 0.65);
    }

    // Gravity
    this.vel.y -= 28 * dt;
    this.pos.x += this.vel.x * dt;
    this.pos.y += this.vel.y * dt;
    this.pos.z += this.vel.z * dt;

    world.resolveHorizontal(this.pos, this.radius, this.height);

    // Sample walkable ground
    const ground = world.sampleGround(this.pos.x, this.pos.z, this.pos.y + 0.35, 0.72);
    if (ground.y > -Infinity && this.pos.y <= ground.y + 0.08 && this.vel.y <= 0.5) {
      if (!this.grounded && this.vel.y < -8) {
        this.vfx.burst(this.pos.x, ground.y + 0.1, this.pos.z, 0xdbeafe, 5, 2.2, 0.55);
      }
      this.pos.y = ground.y;
      this.vel.y = 0;
      this.grounded = true;
      this.onSurface = ground.surface;
    } else {
      this.grounded = false;
      this.onSurface = null;
    }

    // Jump pads
    for (const pad of world.jumpPads) {
      if (pad.cooldown > 0) {
        pad.cooldown -= dt;
        continue;
      }
      const dx = this.pos.x - pad.x;
      const dz = this.pos.z - pad.z;
      if (dx * dx + dz * dz < pad.radius * pad.radius && Math.abs(this.pos.y - pad.y) < 1.3) {
        this.vel.y = pad.boostVy || 17.5;
        this.grounded = false;
        pad.cooldown = 0.35;
        pad.bounceAnim = 0.35;
        this.audio.playBounce();
        this.vfx.burst(pad.x, pad.y + 0.6, pad.z, 0xfbbf24, 14, 5, 0.9);
      }
    }

    // Void rescue
    if (this.pos.y < world.voidY) {
      this.respawnAtCheckpoint(true);
    }
  }

  _updateBoat(dt, input, world) {
    const v = this.vehicle;
    const throttle = -input.moveY; // W/Up = -1 in input.moveY -> forward +1
    const steer = -input.moveX;

    if (this.jumpBuffer > 0 && this.boostTimer <= 0) {
      this.boostTimer = 0.85;
      this.jumpBuffer = 0;
      this.audio.playBounce();
      this.vfx.burst(v.pos.x, v.pos.y + 0.5, v.pos.z, 0x38bdf8, 10, 4.5, 0.85);
    }

    const maxSpd = this.boostTimer > 0 ? 18 : 12.2;
    const accel = throttle * 18;
    if (Math.abs(throttle) > 0.05) {
      this.vehicleSpeed += accel * dt;
    } else {
      this.vehicleSpeed *= Math.pow(0.22, dt);
    }
    this.vehicleSpeed = Math.max(-5.5, Math.min(maxSpd, this.vehicleSpeed));

    const turnRate = 2.15 * (0.4 + 0.6 * Math.min(1, Math.abs(this.vehicleSpeed) / 6 + 0.3));
    v.yaw += steer * turnRate * dt;

    v.pos.x += Math.sin(v.yaw) * this.vehicleSpeed * dt;
    v.pos.z += Math.cos(v.yaw) * this.vehicleSpeed * dt;
    v.pos.y = 0;

    // Keep within Cloud Strait bounds
    v.pos.x = Math.max(-58, Math.min(58, v.pos.x));
    v.pos.z = Math.max(-135, Math.min(28, v.pos.z));

    world.resolveHorizontal(v.pos, 1.55, 2.0);
    v.rig.root.position.set(v.pos.x, v.pos.y + Math.sin(this.animTime * 2.5) * 0.12, v.pos.z);
    v.rig.root.rotation.y = v.yaw;
    v.rig.root.rotation.z = -steer * 0.08;
    v.rig.root.rotation.x = -this.vehicleSpeed * 0.008;

    // Hero stands on boat deck near helm
    const helmOffset = new THREE.Vector3(0, 0.72, -0.55).applyAxisAngle(new THREE.Vector3(0, 1, 0), v.yaw);
    this.pos.copy(v.pos).add(helmOffset);
    this.yaw = v.yaw;
  }

  _updateKart(dt, input, world) {
    const v = this.vehicle;
    const throttle = -input.moveY;
    const steer = -input.moveX;

    if (this.jumpBuffer > 0 && v.grounded) {
      v.vy = 9.5;
      v.grounded = false;
      this.jumpBuffer = 0;
      this.audio.playJump();
    }

    const maxSpd = this.boostTimer > 0 ? 25 : 17.5;
    if (Math.abs(throttle) > 0.05) {
      this.vehicleSpeed += throttle * 24 * dt;
    } else {
      this.vehicleSpeed *= Math.pow(0.25, dt);
    }
    this.vehicleSpeed = Math.max(-7, Math.min(maxSpd, this.vehicleSpeed));

    const turnRate = 2.35 * Math.min(1, Math.abs(this.vehicleSpeed) / 5 + 0.35);
    const dirSign = this.vehicleSpeed >= -0.5 ? 1 : -1;
    v.yaw += steer * turnRate * dirSign * dt;
    this.vehicleSteer += (steer * 0.45 - this.vehicleSteer) * Math.min(1, dt * 10);

    v.pos.x += Math.sin(v.yaw) * this.vehicleSpeed * dt;
    v.pos.z += Math.cos(v.yaw) * this.vehicleSpeed * dt;
    v.vy = (v.vy || 0) - 26 * dt;
    v.pos.y += v.vy * dt;

    world.resolveHorizontal(v.pos, 1.25, 1.4);

    const g = world.sampleGround(v.pos.x, v.pos.z, v.pos.y + 0.5, 0.9);
    if (g.y > -Infinity && v.pos.y <= g.y + 0.08 && v.vy <= 0.5) {
      v.pos.y = g.y;
      v.vy = 0;
      v.grounded = true;
    } else {
      v.grounded = false;
    }

    if (v.pos.y < world.voidY) {
      this.respawnAtCheckpoint(true);
      v.vy = 0;
    }

    // Check jump pads while in kart
    for (const pad of world.jumpPads) {
      if (pad.cooldown > 0) {
        pad.cooldown -= dt;
        continue;
      }
      const dx = v.pos.x - pad.x;
      const dz = v.pos.z - pad.z;
      if (dx * dx + dz * dz < (pad.radius + 0.7) ** 2 && Math.abs(v.pos.y - pad.y) < 1.5) {
        v.vy = 14.5;
        v.grounded = false;
        this.boostTimer = Math.max(this.boostTimer, 1.2);
        pad.cooldown = 0.35;
        this.audio.playBounce();
      }
    }

    v.rig.root.position.copy(v.pos);
    v.rig.root.rotation.y = v.yaw;

    // Spin wheels on PocketKart
    const wheels = v.rig.roles.wheel || [];
    for (const w of wheels) {
      w.rotation.x += this.vehicleSpeed * dt * 1.8;
      if (w.name === 'WheelFL' || w.name === 'WheelFR') {
        w.rotation.y = this.vehicleSteer;
      }
    }

    // Seat Pip inside BucketSeat
    const seatOffset = new THREE.Vector3(0, 0.58, -0.18).applyAxisAngle(new THREE.Vector3(0, 1, 0), v.yaw);
    this.pos.copy(v.pos).add(seatOffset);
    this.yaw = v.yaw;
  }

  _animateHeroRig(dt) {
    const r = this.rig;
    const speed = this.mode === 'foot' ? Math.hypot(this.vel.x, this.vel.z) : 0;
    const moving = speed > 0.6 && this.grounded && this.mode === 'foot';
    const stride = moving ? Math.sin(this.animTime * 13) : 0;

    const bootL = r.byName.KnightBootL;
    const bootR = r.byName.KnightBootR;
    if (bootL && bootL.userData.restPos) {
      bootL.position.z = bootL.userData.restPos.z + stride * 0.16;
      bootL.position.y = bootL.userData.restPos.y + Math.max(0, stride) * 0.12;
      bootL.rotation.x = -stride * 0.45;
    }
    if (bootR && bootR.userData.restPos) {
      bootR.position.z = bootR.userData.restPos.z - stride * 0.16;
      bootR.position.y = bootR.userData.restPos.y + Math.max(0, -stride) * 0.12;
      bootR.rotation.x = stride * 0.45;
    }

    const body = r.roles.body?.[0];
    if (body && body.userData.restPos) {
      const bob = moving ? Math.abs(stride) * 0.06 : Math.sin(this.animTime * 2.8) * 0.025;
      body.position.y = body.userData.restPos.y + bob;
      body.rotation.x = moving ? 0.12 : 0;
    }

    const cape = r.byName.KnightCape;
    if (cape && cape.userData.restRot) {
      cape.rotation.x = cape.userData.restRot.x + (moving ? 0.35 + Math.sin(this.animTime * 16) * 0.14 : Math.sin(this.animTime * 3) * 0.06);
    }

    const head = r.roles.head?.[0];
    if (head && head.userData.restPos) {
      head.position.y = head.userData.restPos.y + (moving ? Math.abs(stride) * 0.05 : Math.sin(this.animTime * 2.8) * 0.02);
    }

    const armL = r.roles.armL?.[0];
    if (armL && armL.userData.restRot) {
      armL.rotation.x = this.dodgeTimer > 0 ? -0.9 : stride * 0.35;
    }

    const armR = r.roles.armR?.[0];
    if (armR && armR.userData.restRot) {
      if (this.attackTimer > 0) {
        const dur = this.attackIsSpin ? 0.36 : 0.24;
        const p = 1 - this.attackTimer / dur;
        if (this.attackIsSpin) {
          armR.rotation.x = -1.2;
          armR.rotation.z = -0.5;
        } else if (this.attackCombo === 1) {
          armR.rotation.x = -1.4 + p * 2.3;
          armR.rotation.y = 0.6 - p * 1.4;
        } else {
          armR.rotation.x = -1.3 + p * 2.4;
          armR.rotation.y = -0.6 + p * 1.3;
        }
      } else {
        armR.rotation.x = -stride * 0.35;
        armR.rotation.y = 0;
        armR.rotation.z = 0;
      }
    }

    // Spin visual during dodge or spin slash
    if (this.dodgeTimer > 0) {
      r.root.rotation.x = (1 - this.dodgeTimer / 0.24) * Math.PI * 2;
    } else if (this.attackTimer > 0 && this.attackIsSpin) {
      r.root.rotation.y = (1 - this.attackTimer / 0.36) * Math.PI * 2;
    } else {
      r.root.rotation.x = 0;
      r.root.rotation.y = 0;
    }
  }

  _syncTransform() {
    this.group.position.copy(this.pos);
    this.group.rotation.y = this.yaw;
  }

  getAttackHitbox() {
    if (this.attackTimer <= 0 || this.mode !== 'foot') return null;
    if (this.attackIsSpin) {
      return {
        center: this.pos.clone(),
        radius: 3.3,
        damage: 2,
        isSpin: true,
      };
    }
    const forward = new THREE.Vector3(Math.sin(this.yaw), 0, Math.cos(this.yaw));
    return {
      center: this.pos.clone().addScaledVector(forward, 1.35),
      radius: 1.95,
      damage: 1,
      isSpin: false,
    };
  }
}
