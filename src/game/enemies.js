import * as THREE from 'three';

/**
 * Manages Goblin Imps, Spiky Beetles, and the Slime King Boss with readable
 * telegraphs, grounded movement, hit flashes, and reward drops.
 */
export class EnemyManager {
  constructor(scene, assets, vfx, audio) {
    this.scene = scene;
    this.assets = assets;
    this.vfx = vfx;
    this.audio = audio;

    this.group = new THREE.Group();
    this.scene.add(this.group);

    this.enemies = [];
    this.projectiles = [];
    this.telegraphs = [];
    this.nextId = 1;
  }

  clear() {
    for (const e of this.enemies) {
      this.group.remove(e.rig.root);
    }
    this.enemies.length = 0;

    for (const p of this.projectiles) {
      this.group.remove(p.mesh);
      p.mesh.geometry.dispose();
      p.mesh.material.dispose();
    }
    this.projectiles.length = 0;

    for (const t of this.telegraphs) {
      this.group.remove(t.mesh);
      t.mesh.geometry.dispose();
      t.mesh.material.dispose();
    }
    this.telegraphs.length = 0;
  }

  spawnGoblin(x, y, z, patrolRadius = 3.5) {
    const rig = this.assets.instantiate('goblin', 0.95);
    rig.root.position.set(x, y, z);
    this.group.add(rig.root);

    const enemy = {
      id: this.nextId++,
      kind: 'goblin',
      rig,
      pos: new THREE.Vector3(x, y, z),
      vel: new THREE.Vector3(),
      home: new THREE.Vector3(x, y, z),
      patrolRadius,
      yaw: Math.random() * Math.PI * 2,
      radius: 0.65,
      hp: 3,
      maxHp: 3,
      state: 'patrol', // patrol | chase | windup | recover
      stateTimer: 0,
      flashTimer: 0,
      invulnTimer: 0,
      animTime: Math.random() * 6,
      dead: false,
    };
    this.enemies.push(enemy);
    return enemy;
  }

  spawnBeetle(x, y, z, patrolRadius = 4.0) {
    const rig = this.assets.instantiate('beetle', 1.0);
    rig.root.position.set(x, y, z);
    this.group.add(rig.root);

    const enemy = {
      id: this.nextId++,
      kind: 'beetle',
      rig,
      pos: new THREE.Vector3(x, y, z),
      vel: new THREE.Vector3(),
      home: new THREE.Vector3(x, y, z),
      patrolRadius,
      yaw: Math.random() * Math.PI * 2,
      radius: 0.95,
      hp: 4,
      maxHp: 4,
      state: 'patrol', // patrol | chase | windup | charge | stunned
      stateTimer: 0,
      chargeDir: new THREE.Vector3(0, 0, 1),
      flashTimer: 0,
      invulnTimer: 0,
      animTime: Math.random() * 6,
      dead: false,
    };
    this.enemies.push(enemy);
    return enemy;
  }

  spawnSlimeKing(x, y, z, arenaCenter, arenaRadius = 17) {
    const rig = this.assets.instantiate('slimeKing', 2.15);
    rig.root.position.set(x, y, z);
    this.group.add(rig.root);

    const boss = {
      id: this.nextId++,
      kind: 'boss',
      name: 'King Gloop, The Slime King',
      rig,
      pos: new THREE.Vector3(x, y, z),
      vel: new THREE.Vector3(),
      home: new THREE.Vector3(x, y, z),
      arenaCenter: arenaCenter.clone(),
      arenaRadius,
      yaw: Math.PI,
      radius: 1.95,
      hp: 20,
      maxHp: 20,
      phase2: false,
      state: 'idle', // idle | leap_windup | leap_air | dizzy | barrage_windup | dash_windup | dash
      stateTimer: 1.2,
      attackIndex: 0,
      leapStart: new THREE.Vector3(),
      leapTarget: new THREE.Vector3(),
      dashDir: new THREE.Vector3(),
      flashTimer: 0,
      invulnTimer: 0,
      animTime: 0,
      dead: false,
    };
    this.enemies.push(boss);
    return boss;
  }

  getBoss() {
    return this.enemies.find((e) => e.kind === 'boss' && !e.dead) || null;
  }

  aliveCount() {
    return this.enemies.filter((e) => !e.dead).length;
  }

  _addTelegraphRing(x, y, z, radius, duration, color = 0xfb7185, onExpire = null) {
    const geo = new THREE.RingGeometry(radius * 0.25, radius, 28);
    geo.rotateX(-Math.PI / 2);
    const mat = new THREE.MeshBasicMaterial({
      color,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.55,
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(x, y + 0.08, z);
    this.group.add(mesh);
    this.telegraphs.push({ mesh, life: duration, maxLife: duration, onExpire, x, y, z, radius });
  }

  _spawnSlimeOrb(startPos, targetPos, arenaY) {
    const geo = new THREE.SphereGeometry(0.45, 12, 10);
    const mat = new THREE.MeshStandardMaterial({
      color: 0xd946ef,
      emissive: 0xa21caf,
      emissiveIntensity: 0.9,
      roughness: 0.3,
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.copy(startPos);
    this.group.add(mesh);

    const flightTime = 0.95;
    this._addTelegraphRing(targetPos.x, arenaY, targetPos.z, 1.5, flightTime, 0xe879f9);
    this.projectiles.push({
      mesh,
      start: startPos.clone(),
      target: new THREE.Vector3(targetPos.x, arenaY + 0.3, targetPos.z),
      elapsed: 0,
      duration: flightTime,
      arcHeight: 6.5,
      radius: 1.35,
    });
  }

  update(dt, player, world, camera, onEnemyDefeated) {
    // Check player melee hitbox against enemies
    const hitbox = player.getAttackHitbox();
    if (hitbox) {
      for (const e of this.enemies) {
        if (e.dead || player.attackHitIds.has(e.id) || e.invulnTimer > 0) continue;
        const dx = e.pos.x - hitbox.center.x;
        const dz = e.pos.z - hitbox.center.z;
        const dy = Math.abs(e.pos.y - player.pos.y);
        const reach = hitbox.radius + e.radius;
        if (dx * dx + dz * dz <= reach * reach && dy < 2.4) {
          player.attackHitIds.add(e.id);
          this._damageEnemy(e, hitbox.damage, player.pos, camera, onEnemyDefeated);
        }
      }
    }

    // Update telegraphs
    for (let i = this.telegraphs.length - 1; i >= 0; i--) {
      const t = this.telegraphs[i];
      t.life -= dt;
      const p = 1 - Math.max(0, t.life) / t.maxLife;
      t.mesh.material.opacity = 0.35 + Math.sin(p * Math.PI * 6) * 0.25;
      t.mesh.scale.setScalar(0.65 + p * 0.35);
      if (t.life <= 0) {
        this.group.remove(t.mesh);
        t.mesh.geometry.dispose();
        t.mesh.material.dispose();
        if (t.onExpire) t.onExpire();
        this.telegraphs.splice(i, 1);
      }
    }

    // Update projectiles
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const pr = this.projectiles[i];
      pr.elapsed += dt;
      const u = Math.min(1, pr.elapsed / pr.duration);
      pr.mesh.position.lerpVectors(pr.start, pr.target, u);
      pr.mesh.position.y += Math.sin(u * Math.PI) * pr.arcHeight;
      pr.mesh.rotation.y += dt * 6;
      if (u >= 1) {
        this.vfx.burst(pr.target.x, pr.target.y, pr.target.z, 0xe879f9, 10, 4.5, 0.8);
        const dx = player.pos.x - pr.target.x;
        const dz = player.pos.z - pr.target.z;
        if (dx * dx + dz * dz < pr.radius * pr.radius && Math.abs(player.pos.y - pr.target.y) < 1.8) {
          player.takeDamage(1, pr.target, camera);
        }
        this.group.remove(pr.mesh);
        pr.mesh.geometry.dispose();
        pr.mesh.material.dispose();
        this.projectiles.splice(i, 1);
      }
    }

    // Update each enemy
    for (let i = this.enemies.length - 1; i >= 0; i--) {
      const e = this.enemies[i];
      if (e.dead) continue;
      e.animTime += dt;
      if (e.invulnTimer > 0) e.invulnTimer = Math.max(0, e.invulnTimer - dt);
      if (e.flashTimer > 0) {
        e.flashTimer = Math.max(0, e.flashTimer - dt);
        if (e.flashTimer <= 0) this.assets.clearFlash(e.rig);
      }

      if (e.kind === 'goblin') {
        this._updateGoblin(e, dt, player, world, camera);
      } else if (e.kind === 'beetle') {
        this._updateBeetle(e, dt, player, world, camera);
      } else if (e.kind === 'boss') {
        this._updateBoss(e, dt, player, world, camera);
      }

      e.rig.root.position.copy(e.pos);
      e.rig.root.rotation.y = e.yaw;
    }
  }

  _damageEnemy(e, dmg, sourcePos, camera, onEnemyDefeated) {
    e.hp = Math.max(0, e.hp - dmg);
    e.flashTimer = 0.16;
    e.invulnTimer = 0.18;
    this.assets.flashRig(e.rig, 0xffffff, 1.3);
    this.audio.playHit(e.kind === 'boss');
    this.vfx.burst(e.pos.x, e.pos.y + 0.9, e.pos.z, 0xfef08a, 10, 4.5, 0.85);
    if (camera) camera.shake(e.kind === 'boss' ? 0.22 : 0.12, 0.12);

    if (e.kind !== 'boss' && e.state !== 'charge') {
      const dx = e.pos.x - sourcePos.x;
      const dz = e.pos.z - sourcePos.z;
      const len = Math.hypot(dx, dz) || 1;
      e.vel.x = (dx / len) * 6.5;
      e.vel.z = (dz / len) * 6.5;
    }

    if (e.kind === 'boss' && !e.phase2 && e.hp > 0 && e.hp <= e.maxHp * 0.5) {
      e.phase2 = true;
      this.vfx.burst(e.pos.x, e.pos.y + 1.5, e.pos.z, 0xfb7185, 22, 8, 1.2);
      // Summon 2 Goblin Imps in arena
      this.spawnGoblin(e.arenaCenter.x - 7, e.arenaCenter.y, e.arenaCenter.z + 4, 5);
      this.spawnGoblin(e.arenaCenter.x + 7, e.arenaCenter.y, e.arenaCenter.z + 4, 5);
    }

    if (e.hp <= 0) {
      e.dead = true;
      this.vfx.burst(
        e.pos.x,
        e.pos.y + 1,
        e.pos.z,
        e.kind === 'boss' ? 0xfbbf24 : 0x34d399,
        e.kind === 'boss' ? 36 : 16,
        e.kind === 'boss' ? 9.5 : 5.5,
        e.kind === 'boss' ? 1.4 : 1
      );
      if (e.kind === 'boss') {
        this.audio.playShard();
        camera?.shake(0.5, 0.4);
      }
      this.group.remove(e.rig.root);
      if (onEnemyDefeated) onEnemyDefeated(e);
    }
  }

  _moveEnemyGrounded(e, dt, world) {
    const nextX = e.pos.x + e.vel.x * dt;
    const nextZ = e.pos.z + e.vel.z * dt;
    const g = world.sampleGround(nextX, nextZ, e.pos.y + 0.8, 0.85);
    if (g.y > -Infinity) {
      e.pos.x = nextX;
      e.pos.z = nextZ;
      e.pos.y = g.y;
    } else {
      e.vel.x = 0;
      e.vel.z = 0;
    }
    world.resolveHorizontal(e.pos, e.radius, 1.5);
  }

  _updateGoblin(e, dt, player, world, camera) {
    const toP = new THREE.Vector3().subVectors(player.pos, e.pos);
    toP.y = 0;
    const dist = toP.length();

    if (e.state === 'patrol') {
      const angle = e.animTime * 0.9 + e.id;
      const targetX = e.home.x + Math.cos(angle) * (e.patrolRadius * 0.6);
      const targetZ = e.home.z + Math.sin(angle) * (e.patrolRadius * 0.6);
      const dx = targetX - e.pos.x;
      const dz = targetZ - e.pos.z;
      const d = Math.hypot(dx, dz) || 1;
      e.vel.x += ((dx / d) * 2.4 - e.vel.x) * dt * 6;
      e.vel.z += ((dz / d) * 2.4 - e.vel.z) * dt * 6;
      e.yaw = Math.atan2(e.vel.x, e.vel.z);
      if (dist < 12.5 && player.mode === 'foot') e.state = 'chase';
    } else if (e.state === 'chase') {
      if (dist > 15 || player.mode !== 'foot') {
        e.state = 'patrol';
      } else if (dist < 1.85) {
        e.state = 'windup';
        e.stateTimer = 0.38;
        e.vel.set(0, 0, 0);
        this.assets.flashRig(e.rig, 0xfbbf24, 0.75);
      } else {
        toP.normalize();
        e.vel.x += (toP.x * 4.8 - e.vel.x) * dt * 7;
        e.vel.z += (toP.z * 4.8 - e.vel.z) * dt * 7;
        e.yaw = Math.atan2(toP.x, toP.z);
      }
    } else if (e.state === 'windup') {
      e.stateTimer -= dt;
      e.vel.multiplyScalar(0.85);
      if (dist > 0.01) e.yaw = Math.atan2(toP.x, toP.z);
      if (e.stateTimer <= 0) {
        this.assets.clearFlash(e.rig);
        if (dist < 2.25 && Math.abs(player.pos.y - e.pos.y) < 1.6) {
          player.takeDamage(1, e.pos, camera);
        }
        e.state = 'recover';
        e.stateTimer = 0.55;
      }
    } else if (e.state === 'recover') {
      e.stateTimer -= dt;
      e.vel.multiplyScalar(0.88);
      if (e.stateTimer <= 0) e.state = 'chase';
    }

    this._moveEnemyGrounded(e, dt, world);

    // Procedural goblin animation
    const spd = Math.hypot(e.vel.x, e.vel.z);
    const swing = Math.sin(e.animTime * 11) * Math.min(1, spd / 3);
    const legL = e.rig.roles.legL?.[0];
    const legR = e.rig.roles.legR?.[0];
    const armL = e.rig.roles.armL?.[0];
    const armR = e.rig.roles.armR?.[0];
    if (legL) legL.rotation.x = swing * 0.6;
    if (legR) legR.rotation.x = -swing * 0.6;
    if (armL) armL.rotation.x = e.state === 'windup' ? -1.4 : -swing * 0.5;
    if (armR) armR.rotation.x = e.state === 'windup' ? -1.8 : swing * 0.5;
  }

  _updateBeetle(e, dt, player, world, camera) {
    const toP = new THREE.Vector3().subVectors(player.pos, e.pos);
    toP.y = 0;
    const dist = toP.length();

    if (e.state === 'patrol') {
      const angle = e.animTime * 0.65 + e.id;
      const tx = e.home.x + Math.cos(angle) * e.patrolRadius * 0.5;
      const tz = e.home.z + Math.sin(angle) * e.patrolRadius * 0.5;
      const dx = tx - e.pos.x;
      const dz = tz - e.pos.z;
      const d = Math.hypot(dx, dz) || 1;
      e.vel.x = (dx / d) * 2.2;
      e.vel.z = (dz / d) * 2.2;
      e.yaw = Math.atan2(e.vel.x, e.vel.z);
      if (dist < 13 && Math.abs(player.pos.y - e.pos.y) < 2.2) {
        e.state = 'chase';
      }
    } else if (e.state === 'chase') {
      if (dist > 16) {
        e.state = 'patrol';
      } else if (dist < 7.5) {
        e.state = 'windup';
        e.stateTimer = 0.68;
        e.vel.set(0, 0, 0);
        e.chargeDir.copy(toP).normalize();
        e.yaw = Math.atan2(e.chargeDir.x, e.chargeDir.z);
        this.assets.flashRig(e.rig, 0xfb7185, 0.9);
      } else {
        toP.normalize();
        e.vel.x = toP.x * 3.1;
        e.vel.z = toP.z * 3.1;
        e.yaw = Math.atan2(toP.x, toP.z);
      }
    } else if (e.state === 'windup') {
      e.stateTimer -= dt;
      e.rig.root.position.x += Math.sin(e.animTime * 45) * 0.04;
      if (e.stateTimer <= 0) {
        this.assets.clearFlash(e.rig);
        e.state = 'charge';
        e.stateTimer = 0.68;
      }
    } else if (e.state === 'charge') {
      e.stateTimer -= dt;
      e.vel.x = e.chargeDir.x * 12.8;
      e.vel.z = e.chargeDir.z * 12.8;
      if (dist < e.radius + player.radius + 0.25 && Math.abs(player.pos.y - e.pos.y) < 1.5) {
        player.takeDamage(1, e.pos, camera);
      }
      if (e.stateTimer <= 0) {
        e.state = 'stunned';
        e.stateTimer = 1.35;
        e.vel.set(0, 0, 0);
      }
    } else if (e.state === 'stunned') {
      e.stateTimer -= dt;
      if (e.stateTimer <= 0) e.state = 'chase';
    }

    this._moveEnemyGrounded(e, dt, world);

    // Contact bump even when chasing
    if (e.state !== 'stunned' && dist < e.radius + player.radius && Math.abs(player.pos.y - e.pos.y) < 1.3) {
      player.takeDamage(1, e.pos, camera);
    }

    // Scuttling legs animation
    const spd = Math.hypot(e.vel.x, e.vel.z);
    const scuttle = Math.sin(e.animTime * 18) * Math.min(1, spd / 3 + 0.15);
    (e.rig.roles.legL || []).forEach((l, idx) => {
      l.rotation.z = scuttle * 0.32 * (idx % 2 === 0 ? 1 : -1);
    });
    (e.rig.roles.legR || []).forEach((l, idx) => {
      l.rotation.z = -scuttle * 0.32 * (idx % 2 === 0 ? 1 : -1);
    });
  }

  _updateBoss(b, dt, player, world, camera) {
    const toP = new THREE.Vector3().subVectors(player.pos, b.pos);
    toP.y = 0;
    const dist = toP.length();

    // Rotate crown & aura continuously
    const crown = b.rig.roles.crown?.[0];
    if (crown) crown.rotation.y += dt * (b.state === 'barrage_windup' ? 6 : 1.4);
    const aura = b.rig.roles.aura?.[0];
    if (aura) aura.rotation.y -= dt * 2.2;

    if (b.state === 'idle') {
      if (dist > 0.1) {
        const targetYaw = Math.atan2(toP.x, toP.z);
        const diff = Math.atan2(Math.sin(targetYaw - b.yaw), Math.cos(targetYaw - b.yaw));
        b.yaw += diff * Math.min(1, dt * 4);
      }
      // Gentle hop toward player
      const hop = Math.abs(Math.sin(b.animTime * 3.5));
      b.rig.root.scale.set(2.15 * (1 + (1 - hop) * 0.08), 2.15 * (0.94 + hop * 0.12), 2.15 * (1 + (1 - hop) * 0.08));
      if (dist > 3.5) {
        toP.normalize();
        b.pos.x += toP.x * 2.4 * dt;
        b.pos.z += toP.z * 2.4 * dt;
      }
      b.stateTimer -= dt;
      if (b.stateTimer <= 0) {
        b.rig.root.scale.setScalar(2.15);
        const pattern = b.attackIndex % (b.phase2 ? 3 : 2);
        b.attackIndex++;
        if (pattern === 0) {
          b.state = 'leap_windup';
          b.stateTimer = 0.78;
          b.leapStart.copy(b.pos);
          b.leapTarget.set(
            Math.max(b.arenaCenter.x - b.arenaRadius + 3, Math.min(b.arenaCenter.x + b.arenaRadius - 3, player.pos.x)),
            b.arenaCenter.y,
            Math.max(b.arenaCenter.z - b.arenaRadius + 3, Math.min(b.arenaCenter.z + b.arenaRadius - 3, player.pos.z))
          );
          this._addTelegraphRing(b.leapTarget.x, b.arenaCenter.y, b.leapTarget.z, 4.2, 1.55, 0xfb7185);
          this.assets.flashRig(b.rig, 0xfb7185, 0.7);
        } else if (pattern === 1) {
          b.state = 'barrage_windup';
          b.stateTimer = 0.85;
          this.assets.flashRig(b.rig, 0xe879f9, 0.8);
        } else {
          b.state = 'dash_windup';
          b.stateTimer = 0.65;
          b.dashDir.copy(toP.lengthSq() > 0.01 ? toP.normalize() : new THREE.Vector3(0, 0, 1));
          b.yaw = Math.atan2(b.dashDir.x, b.dashDir.z);
          this.assets.flashRig(b.rig, 0xfbbf24, 0.85);
        }
      }
    } else if (b.state === 'leap_windup') {
      b.stateTimer -= dt;
      b.rig.root.scale.set(2.45, 1.65, 2.45);
      if (b.stateTimer <= 0) {
        this.assets.clearFlash(b.rig);
        b.rig.root.scale.setScalar(2.15);
        b.state = 'leap_air';
        b.stateTimer = 0.82;
      }
    } else if (b.state === 'leap_air') {
      b.stateTimer -= dt;
      const u = 1 - Math.max(0, b.stateTimer) / 0.82;
      b.pos.lerpVectors(b.leapStart, b.leapTarget, u);
      b.pos.y = b.arenaCenter.y + Math.sin(u * Math.PI) * 8.0;
      if (b.stateTimer <= 0) {
        b.pos.y = b.arenaCenter.y;
        this.audio.playBossSlam();
        camera?.shake(0.45, 0.35);
        this.vfx.spawnShockwaveRing(b.pos.x, b.arenaCenter.y, b.pos.z, 8.8, 0xfb7185, 0.65);
        this.vfx.burst(b.pos.x, b.arenaCenter.y + 0.4, b.pos.z, 0xfb7185, 18, 7, 1.1);
        const dHit = Math.hypot(player.pos.x - b.pos.x, player.pos.z - b.pos.z);
        if (dHit < 7.2 && player.pos.y < b.arenaCenter.y + 1.45) {
          player.takeDamage(1, b.pos, camera);
        }
        b.state = 'dizzy';
        b.stateTimer = 1.65;
      }
    } else if (b.state === 'barrage_windup') {
      b.stateTimer -= dt;
      if (b.stateTimer <= 0) {
        this.assets.clearFlash(b.rig);
        const count = b.phase2 ? 5 : 3;
        for (let k = 0; k < count; k++) {
          const spreadAngle = (k - (count - 1) / 2) * 0.48;
          const baseAng = Math.atan2(player.pos.x - b.pos.x, player.pos.z - b.pos.z) + spreadAngle;
          const range = 5 + (k % 2) * 3.5;
          const tx = Math.max(b.arenaCenter.x - b.arenaRadius + 2, Math.min(b.arenaCenter.x + b.arenaRadius - 2, b.pos.x + Math.sin(baseAng) * range));
          const tz = Math.max(b.arenaCenter.z - b.arenaRadius + 2, Math.min(b.arenaCenter.z + b.arenaRadius - 2, b.pos.z + Math.cos(baseAng) * range));
          this._spawnSlimeOrb(new THREE.Vector3(b.pos.x, b.pos.y + 2.4, b.pos.z), new THREE.Vector3(tx, b.arenaCenter.y, tz), b.arenaCenter.y);
        }
        b.state = 'idle';
        b.stateTimer = b.phase2 ? 1.5 : 1.9;
      }
    } else if (b.state === 'dash_windup') {
      b.stateTimer -= dt;
      b.rig.root.scale.set(2.35, 1.8, 2.35);
      if (b.stateTimer <= 0) {
        this.assets.clearFlash(b.rig);
        b.rig.root.scale.setScalar(2.15);
        b.state = 'dash';
        b.stateTimer = 0.72;
      }
    } else if (b.state === 'dash') {
      b.stateTimer -= dt;
      b.pos.x += b.dashDir.x * 16.5 * dt;
      b.pos.z += b.dashDir.z * 16.5 * dt;
      // Keep inside circular arena
      const dx = b.pos.x - b.arenaCenter.x;
      const dz = b.pos.z - b.arenaCenter.z;
      const d = Math.hypot(dx, dz);
      if (d > b.arenaRadius - 2.2) {
        b.pos.x = b.arenaCenter.x + (dx / d) * (b.arenaRadius - 2.2);
        b.pos.z = b.arenaCenter.z + (dz / d) * (b.arenaRadius - 2.2);
        b.stateTimer = 0;
      }
      if (dist < b.radius + player.radius + 0.3 && Math.abs(player.pos.y - b.pos.y) < 1.8) {
        player.takeDamage(1, b.pos, camera);
      }
      if (b.stateTimer <= 0) {
        b.state = 'dizzy';
        b.stateTimer = 1.45;
      }
    } else if (b.state === 'dizzy') {
      b.stateTimer -= dt;
      b.rig.root.scale.set(2.4, 1.65, 2.4);
      if (b.stateTimer <= 0) {
        b.rig.root.scale.setScalar(2.15);
        b.state = 'idle';
        b.stateTimer = b.phase2 ? 0.95 : 1.3;
      }
    }

    // Touch damage if player walks directly into boss while boss isn't dizzy
    if (b.state !== 'dizzy' && b.state !== 'leap_air' && dist < b.radius + player.radius - 0.15 && Math.abs(player.pos.y - b.pos.y) < 1.8) {
      player.takeDamage(1, b.pos, camera);
    }
  }
}
