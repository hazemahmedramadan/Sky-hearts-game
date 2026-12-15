import * as THREE from 'three';

/**
 * Pooled particle bursts, melee slash arcs, telegraph rings, and ambient clouds/motes.
 */
export class VFXManager {
  constructor(scene) {
    this.scene = scene;
    this.group = new THREE.Group();
    this.scene.add(this.group);

    this.particles = [];
    this.slashes = [];
    this.rings = [];
    this.clouds = [];
    this.motes = null;

    this._particleGeo = new THREE.OctahedronGeometry(0.14, 0);
    this._slashGeo = new THREE.RingGeometry(1.1, 2.35, 18, 1, -Math.PI * 0.45, Math.PI * 0.9);
    this._slashGeo.rotateX(-Math.PI / 2);

    this._initClouds();
    this._initMotes();
  }

  _initClouds() {
    const cloudMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.95,
      metalness: 0.0,
      transparent: true,
      opacity: 0.85,
    });
    const puffGeo = new THREE.IcosahedronGeometry(1, 1);

    for (let i = 0; i < 24; i++) {
      const c = new THREE.Group();
      const puffs = 3 + (i % 3);
      for (let p = 0; p < puffs; p++) {
        const m = new THREE.Mesh(puffGeo, cloudMat);
        m.position.set((p - 1) * 2.2, (p % 2) * 0.6, ((p * 7) % 3 - 1) * 1.1);
        const s = 2.4 + (p % 2) * 1.1;
        m.scale.set(s * 1.4, s * 0.72, s);
        c.add(m);
      }
      const angle = (i / 24) * Math.PI * 2;
      const dist = 28 + (i % 5) * 16;
      c.position.set(Math.cos(angle) * dist, -6 - (i % 4) * 3.5, Math.sin(angle) * dist);
      c.userData = { speed: 0.5 + (i % 4) * 0.28, baseY: c.position.y, phase: i * 0.9 };
      this.group.add(c);
      this.clouds.push(c);
    }
  }

  _initMotes() {
    const count = 90;
    const positions = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      positions[i * 3] = (Math.random() - 0.5) * 70;
      positions[i * 3 + 1] = Math.random() * 14 - 1;
      positions[i * 3 + 2] = (Math.random() - 0.5) * 70;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const mat = new THREE.PointsMaterial({
      color: 0xfef08a,
      size: 0.22,
      transparent: true,
      opacity: 0.72,
    });
    this.motes = new THREE.Points(geo, mat);
    this.group.add(this.motes);
  }

  burst(x, y, z, color = 0xfbbf24, count = 12, speed = 5.5, scale = 1) {
    for (let i = 0; i < count; i++) {
      const mat = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 1 });
      const mesh = new THREE.Mesh(this._particleGeo, mat);
      mesh.position.set(x, y, z);
      mesh.scale.setScalar(scale * (0.7 + Math.random() * 0.7));
      const a = Math.random() * Math.PI * 2;
      const up = 0.35 + Math.random() * 0.95;
      const spd = speed * (0.5 + Math.random() * 0.8);
      this.group.add(mesh);
      this.particles.push({
        mesh,
        vx: Math.cos(a) * spd,
        vy: up * spd,
        vz: Math.sin(a) * spd,
        life: 0.48 + Math.random() * 0.25,
        maxLife: 0.7,
        gravity: 11,
      });
    }
  }

  spawnSlashArc(x, y, z, yaw, color = 0x7dd3fc, isSpin = false) {
    const geo = isSpin
      ? new THREE.RingGeometry(1.1, 3.2, 28, 1, 0, Math.PI * 2)
      : this._slashGeo;
    if (isSpin) geo.rotateX(-Math.PI / 2);
    const mat = new THREE.MeshBasicMaterial({
      color,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.9,
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(x, y + 0.9, z);
    mesh.rotation.y = yaw - Math.PI / 2;
    this.group.add(mesh);
    this.slashes.push({ mesh, life: isSpin ? 0.32 : 0.18, maxLife: isSpin ? 0.32 : 0.18, isSpin, ownGeo: isSpin });
  }

  spawnShockwaveRing(x, y, z, maxRadius = 6, color = 0xfb7185, duration = 0.55) {
    const geo = new THREE.RingGeometry(0.75, 1.0, 28);
    geo.rotateX(-Math.PI / 2);
    const mat = new THREE.MeshBasicMaterial({
      color,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.9,
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(x, y + 0.08, z);
    this.group.add(mesh);
    this.rings.push({ mesh, life: duration, maxLife: duration, maxRadius });
  }

  update(dt, time, anchorPos) {
    // Drifting ambient clouds
    for (const c of this.clouds) {
      c.position.x += c.userData.speed * dt;
      c.position.y = c.userData.baseY + Math.sin(time * 0.6 + c.userData.phase) * 0.45;
      if (c.position.x > 85) c.position.x = -85;
    }

    if (this.motes && anchorPos) {
      this.motes.position.x = anchorPos.x;
      this.motes.position.z = anchorPos.z;
      this.motes.rotation.y = time * 0.05;
    }

    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life -= dt;
      if (p.life <= 0) {
        this.group.remove(p.mesh);
        p.mesh.material.dispose();
        this.particles.splice(i, 1);
        continue;
      }
      p.vy -= p.gravity * dt;
      p.mesh.position.x += p.vx * dt;
      p.mesh.position.y += p.vy * dt;
      p.mesh.position.z += p.vz * dt;
      p.mesh.rotation.x += 8 * dt;
      p.mesh.rotation.y += 6 * dt;
      const t = Math.max(0, p.life / p.maxLife);
      p.mesh.material.opacity = t;
      p.mesh.scale.setScalar(Math.max(0.05, t));
    }

    for (let i = this.slashes.length - 1; i >= 0; i--) {
      const s = this.slashes[i];
      s.life -= dt;
      if (s.life <= 0) {
        this.group.remove(s.mesh);
        s.mesh.material.dispose();
        if (s.ownGeo) s.mesh.geometry.dispose();
        this.slashes.splice(i, 1);
        continue;
      }
      const prog = 1 - s.life / s.maxLife;
      s.mesh.scale.setScalar(1 + prog * 0.45);
      if (s.isSpin) s.mesh.rotation.y += dt * 16;
      s.mesh.material.opacity = 1 - prog;
    }

    for (let i = this.rings.length - 1; i >= 0; i--) {
      const r = this.rings[i];
      r.life -= dt;
      if (r.life <= 0) {
        this.group.remove(r.mesh);
        r.mesh.material.dispose();
        r.mesh.geometry.dispose();
        this.rings.splice(i, 1);
        continue;
      }
      const prog = 1 - r.life / r.maxLife;
      r.mesh.scale.setScalar(0.5 + prog * r.maxRadius);
      r.mesh.material.opacity = (1 - prog) * 0.9;
    }
  }

  clearDynamic() {
    for (const p of this.particles) {
      this.group.remove(p.mesh);
      p.mesh.material.dispose();
    }
    this.particles.length = 0;
    for (const s of this.slashes) {
      this.group.remove(s.mesh);
      s.mesh.material.dispose();
      if (s.ownGeo) s.mesh.geometry.dispose();
    }
    this.slashes.length = 0;
    for (const r of this.rings) {
      this.group.remove(r.mesh);
      r.mesh.material.dispose();
      r.mesh.geometry.dispose();
    }
    this.rings.length = 0;
  }
}
