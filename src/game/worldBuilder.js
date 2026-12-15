import * as THREE from 'three';

/**
 * Helper that constructs stylized low-poly sky-islands, bridges, checkpoints,
 * pickups, chests, switches, hazards, vehicles, and stage portals using
 * the discovered GLTF models + matching procedural geometry.
 */
export class WorldBuilder {
  constructor(scene, assets, collision, vfx, audio) {
    this.scene = scene;
    this.assets = assets;
    this.collision = collision;
    this.vfx = vfx;
    this.audio = audio;

    this.root = new THREE.Group();
    this.scene.add(this.root);

    this.animatedProps = [];
    this.movingPlatforms = [];
    this.pickups = [];
    this.chests = [];
    this.switches = [];
    this.gates = [];
    this.hazards = [];
    this.checkpoints = [];
    this.npcs = [];
    this.vehicles = [];
    this.portals = [];
    this.skyShard = null;
    this.broadswordPedestal = null;
    this.rocketShip = null;

    this._sharedGeos = {
      coin: new THREE.OctahedronGeometry(0.42, 0),
      core: new THREE.OctahedronGeometry(0.55, 0),
      shard: new THREE.OctahedronGeometry(0.75, 0),
      heart: new THREE.DodecahedronGeometry(0.36, 0),
      ring: new THREE.TorusGeometry(2.1, 0.22, 8, 24),
      portalRing: new THREE.TorusGeometry(1.75, 0.16, 10, 28),
      portalDisc: new THREE.CircleGeometry(1.6, 24),
    };
  }

  clear() {
    while (this.root.children.length > 0) {
      const child = this.root.children[0];
      this.root.remove(child);
    }
    this.animatedProps.length = 0;
    this.movingPlatforms.length = 0;
    this.pickups.length = 0;
    this.chests.length = 0;
    this.switches.length = 0;
    this.gates.length = 0;
    this.hazards.length = 0;
    this.checkpoints.length = 0;
    this.npcs.length = 0;
    this.vehicles.length = 0;
    this.portals.length = 0;
    this.skyShard = null;
    this.broadswordPedestal = null;
    this.rocketShip = null;
    this.collision.clear();
  }

  addFloatingIsland(x, y, z, radius, depth = 7, turfColor = 0x34d399, rockColor = 0x64748b) {
    const grp = new THREE.Group();
    grp.position.set(x, y, z);

    const segs = Math.max(10, Math.min(20, Math.round(radius * 1.4)));
    const turfGeo = new THREE.CylinderGeometry(radius, radius * 0.96, 0.55, segs);
    const turfMat = new THREE.MeshStandardMaterial({ color: turfColor, roughness: 0.78, flatShading: true });
    const turf = new THREE.Mesh(turfGeo, turfMat);
    turf.position.y = -0.275;
    turf.receiveShadow = true;
    turf.castShadow = true;
    grp.add(turf);

    const rockGeo = new THREE.CylinderGeometry(radius * 0.94, radius * 0.25, depth, segs);
    const rockMat = new THREE.MeshStandardMaterial({ color: rockColor, roughness: 0.88, flatShading: true });
    const rock = new THREE.Mesh(rockGeo, rockMat);
    rock.position.y = -0.55 - depth * 0.5;
    rock.castShadow = true;
    rock.receiveShadow = true;
    grp.add(rock);

    this.root.add(grp);
    this.collision.addCylinderSurface(x, z, radius - 0.12, y, y - 4);
    return grp;
  }

  addSkyDeck(x, y, z, halfW, halfD, rotY = 0, topColor = 0x94a3b8, trimColor = 0x475569) {
    const grp = new THREE.Group();
    grp.position.set(x, y, z);
    grp.rotation.y = rotY;

    const topGeo = new THREE.BoxGeometry(halfW * 2, 0.45, halfD * 2);
    const topMat = new THREE.MeshStandardMaterial({ color: topColor, roughness: 0.75, flatShading: true });
    const top = new THREE.Mesh(topGeo, topMat);
    top.position.y = -0.225;
    top.receiveShadow = true;
    top.castShadow = true;
    grp.add(top);

    const underGeo = new THREE.BoxGeometry(halfW * 1.86, 1.3, halfD * 1.86);
    const underMat = new THREE.MeshStandardMaterial({ color: trimColor, roughness: 0.85, flatShading: true });
    const under = new THREE.Mesh(underGeo, underMat);
    under.position.y = -1.1;
    grp.add(under);

    this.root.add(grp);
    this.collision.addBoxSurface(x, z, halfW, halfD, y, rotY, y - 4);
    return grp;
  }

  addRamp(x, yStart, z, halfLen, halfW, startY, endY, rotY = 0, color = 0xcbd5e1) {
    const rise = endY - startY;
    const run = halfLen * 2;
    const len = Math.hypot(run, rise);
    const angle = Math.atan2(rise, run);
    const midY = (startY + endY) * 0.5;

    const grp = new THREE.Group();
    grp.position.set(x, midY, z);
    grp.rotation.y = rotY;

    const mesh = new THREE.Mesh(
      new THREE.BoxGeometry(len, 0.35, halfW * 2),
      new THREE.MeshStandardMaterial({ color, roughness: 0.75 })
    );
    mesh.rotation.z = angle;
    mesh.position.y = -0.175;
    mesh.receiveShadow = true;
    mesh.castShadow = true;
    grp.add(mesh);

    this.root.add(grp);
    this.collision.addRampSurface(x, z, halfLen, halfW, startY, endY, rotY);
    return grp;
  }

  addWoodenBridge(x, deckY, z, scale = 2.0, rotY = 0) {
    const baseY = deckY - 0.34 * scale;
    const rig = this.assets.instantiate('bridge', scale);
    rig.root.position.set(x, baseY, z);
    rig.root.rotation.y = rotY;
    this.root.add(rig.root);
    this.collision.addArchBridgeSurface(x, z, baseY, scale, rotY);
    return rig;
  }

  addProp(key, x, y, z, scale = 1, rotY = 0, obstacleRadius = 0, animType = null) {
    const rig = this.assets.instantiate(key, scale);
    rig.root.position.set(x, y, z);
    rig.root.rotation.y = rotY;
    this.root.add(rig.root);

    if (obstacleRadius > 0) {
      this.collision.addCylinderObstacle(x, z, obstacleRadius, y - 0.5, y + 6 * scale);
    }

    if (animType) {
      this.animatedProps.push({ rig, animType, basePos: new THREE.Vector3(x, y, z), phase: Math.random() * 6 });
    }
    return rig;
  }

  addSkySteppingIsland(x, topY, z, scale = 2.2, rotY = 0) {
    // GrassCap top is at y = 1.09 * scale
    const modelY = topY - 1.09 * scale;
    const rig = this.assets.instantiate('skyIsland', scale);
    rig.root.position.set(x, modelY, z);
    rig.root.rotation.y = rotY;
    this.root.add(rig.root);
    this.collision.addCylinderSurface(x, z, 1.18 * scale, topY, topY - 4);
    this.animatedProps.push({ rig, animType: 'canopy', basePos: new THREE.Vector3(x, modelY, z), phase: Math.random() * 6 });
    return rig;
  }

  addJumpPad(x, y, z, scale = 1.15, boostVy = 17.5, rotY = 0) {
    const rig = this.assets.instantiate('jumpPad', scale);
    rig.root.position.set(x, y, z);
    rig.root.rotation.y = rotY;
    this.root.add(rig.root);

    this.collision.addJumpPad({
      x,
      y,
      z,
      radius: 1.35 * scale,
      boostVy,
      rig,
      cooldown: 0,
      bounceAnim: 0,
    });
    return rig;
  }

  addMovingPlatform(x1, y1, z1, x2, y2, z2, radius = 2.3, speed = 0.75, phase = 0, color = 0x38bdf8) {
    const grp = new THREE.Group();
    const disc = new THREE.Mesh(
      new THREE.CylinderGeometry(radius, radius * 0.85, 0.5, 10),
      new THREE.MeshStandardMaterial({ color, roughness: 0.45, metalness: 0.2, flatShading: true })
    );
    disc.position.y = -0.25;
    disc.receiveShadow = true;
    disc.castShadow = true;
    grp.add(disc);

    const rim = new THREE.Mesh(
      new THREE.TorusGeometry(radius * 0.92, 0.08, 6, 16),
      new THREE.MeshStandardMaterial({ color: 0xfef08a, emissive: 0xf59e0b, emissiveIntensity: 0.5 })
    );
    rim.rotation.x = Math.PI / 2;
    rim.position.y = -0.05;
    grp.add(rim);

    grp.position.set(x1, y1, z1);
    this.root.add(grp);

    const surface = this.collision.addMovingSurface({
      x: x1,
      z: z1,
      radius: radius - 0.1,
      topY: y1,
      minY: y1 - 3,
    });

    const plat = {
      grp,
      surface,
      p1: new THREE.Vector3(x1, y1, z1),
      p2: new THREE.Vector3(x2, y2, z2),
      speed,
      phase,
    };
    this.movingPlatforms.push(plat);
    return plat;
  }

  addCoin(x, y, z) {
    const mat = new THREE.MeshStandardMaterial({
      color: 0xfbbf24,
      emissive: 0xd97706,
      emissiveIntensity: 0.55,
      metalness: 0.45,
      roughness: 0.25,
    });
    const mesh = new THREE.Mesh(this._sharedGeos.coin, mat);
    mesh.position.set(x, y + 0.85, z);
    mesh.castShadow = true;
    this.root.add(mesh);
    this.pickups.push({ kind: 'coin', mesh, baseY: y + 0.85, x, y, z, radius: 1.3, collected: false, phase: Math.random() * 6 });
  }

  addHeart(x, y, z) {
    const mat = new THREE.MeshStandardMaterial({
      color: 0xfb7185,
      emissive: 0xe11d48,
      emissiveIntensity: 0.65,
      roughness: 0.3,
    });
    const mesh = new THREE.Mesh(this._sharedGeos.heart, mat);
    mesh.position.set(x, y + 0.95, z);
    this.root.add(mesh);
    this.pickups.push({ kind: 'heart', mesh, baseY: y + 0.95, x, y, z, radius: 1.3, collected: false, phase: Math.random() * 6 });
  }

  addQuestCore(x, y, z, color = 0x38bdf8, label = 'Power Core') {
    const mat = new THREE.MeshStandardMaterial({
      color,
      emissive: color,
      emissiveIntensity: 0.85,
      roughness: 0.2,
    });
    const mesh = new THREE.Mesh(this._sharedGeos.core, mat);
    mesh.position.set(x, y + 1.15, z);
    this.root.add(mesh);
    this.pickups.push({ kind: 'quest', label, mesh, baseY: y + 1.15, x, y, z, radius: 1.65, collected: false, phase: Math.random() * 6 });
  }

  addRingCheckpoint(x, y, z, rotY = 0) {
    const mat = new THREE.MeshStandardMaterial({
      color: 0xfbbf24,
      emissive: 0xf59e0b,
      emissiveIntensity: 0.85,
    });
    const mesh = new THREE.Mesh(this._sharedGeos.ring, mat);
    mesh.position.set(x, y + 1.8, z);
    mesh.rotation.y = rotY;
    this.root.add(mesh);
    this.pickups.push({ kind: 'ring', mesh, baseY: y + 1.8, x, y: y + 1.8, z, radius: 3.1, collected: false, phase: Math.random() * 6 });
  }

  addSkyShard(x, y, z, visible = true) {
    const grp = new THREE.Group();
    grp.position.set(x, y + 1.6, z);
    grp.visible = visible;

    const shardMat = new THREE.MeshStandardMaterial({
      color: 0x67e8f9,
      emissive: 0x06b6d4,
      emissiveIntensity: 1.1,
      roughness: 0.15,
      metalness: 0.2,
    });
    const crystal = new THREE.Mesh(this._sharedGeos.shard, shardMat);
    crystal.scale.set(0.75, 1.45, 0.75);
    grp.add(crystal);

    const halo = new THREE.Mesh(
      new THREE.TorusGeometry(1.15, 0.08, 8, 24),
      new THREE.MeshBasicMaterial({ color: 0xfef08a, transparent: true, opacity: 0.85 })
    );
    halo.rotation.x = Math.PI / 2;
    grp.add(halo);

    this.root.add(grp);
    this.skyShard = { grp, crystal, halo, x, y, z, baseY: y + 1.6, unlocked: visible, collected: false };
    return this.skyShard;
  }

  addChest(x, y, z, rotY = 0, coins = 5) {
    const rig = this.assets.instantiate('chest', 0.95);
    rig.root.position.set(x, y, z);
    rig.root.rotation.y = rotY;
    this.root.add(rig.root);
    this.collision.addCylinderObstacle(x, z, 0.85, y, y + 1.5);
    const chest = { rig, x, y, z, coins, opened: false, lidAngle: 0 };
    this.chests.push(chest);
    return chest;
  }

  addSwitch(x, y, z, onActivate, color = 0x38bdf8) {
    const grp = new THREE.Group();
    grp.position.set(x, y, z);

    const base = new THREE.Mesh(
      new THREE.CylinderGeometry(0.95, 1.1, 0.26, 8),
      new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.7 })
    );
    base.position.y = 0.13;
    grp.add(base);

    const padMat = new THREE.MeshStandardMaterial({
      color,
      emissive: color,
      emissiveIntensity: 0.9,
      roughness: 0.3,
    });
    const pad = new THREE.Mesh(new THREE.CylinderGeometry(0.68, 0.72, 0.22, 8), padMat);
    pad.position.y = 0.3;
    grp.add(pad);

    this.root.add(grp);
    const sw = { grp, pad, padMat, x, y, z, activated: false, onActivate };
    this.switches.push(sw);
    return sw;
  }

  addEnergyGate(x, y, z, width = 5.2, height = 3.8, rotY = 0, color = 0xf43f5e) {
    const grp = new THREE.Group();
    grp.position.set(x, y, z);
    grp.rotation.y = rotY;

    const pillarGeo = new THREE.CylinderGeometry(0.32, 0.38, height, 8);
    const pillarMat = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.7 });
    const pL = new THREE.Mesh(pillarGeo, pillarMat);
    pL.position.set(-width * 0.5, height * 0.5, 0);
    const pR = new THREE.Mesh(pillarGeo, pillarMat);
    pR.position.set(width * 0.5, height * 0.5, 0);
    grp.add(pL, pR);

    const barrierMat = new THREE.MeshStandardMaterial({
      color,
      emissive: color,
      emissiveIntensity: 0.85,
      transparent: true,
      opacity: 0.58,
      side: THREE.DoubleSide,
    });
    const barrier = new THREE.Mesh(new THREE.PlaneGeometry(width - 0.5, height - 0.4), barrierMat);
    barrier.position.set(0, height * 0.5, 0);
    grp.add(barrier);

    this.root.add(grp);
    const obs = this.collision.addBoxObstacle(x, z, width * 0.5, 0.45, rotY, y, y + height);
    const gate = { grp, barrier, obs, open: false };
    this.gates.push(gate);
    return gate;
  }

  addCheckpointShrine(x, y, z, scale = 1.25, rotY = 0) {
    const rig = this.assets.instantiate('shrine', scale);
    rig.root.position.set(x, y, z);
    rig.root.rotation.y = rotY;
    this.root.add(rig.root);
    this.collision.addCylinderObstacle(x, z, 0.9 * scale, y, y + 2.5 * scale);
    const cp = { rig, x, y, z, radius: 3.2, activated: false };
    this.checkpoints.push(cp);
    this.animatedProps.push({ rig, animType: 'shrine', basePos: new THREE.Vector3(x, y, z), phase: 0 });
    return cp;
  }

  addNPC(key, name, x, y, z, rotY, lines, scale = 0.9) {
    const rig = this.assets.instantiate(key, scale);
    rig.root.position.set(x, y, z);
    rig.root.rotation.y = rotY;
    this.root.add(rig.root);
    this.collision.addCylinderObstacle(x, z, 0.75, y, y + 2.2);
    const npc = { rig, name, x, y, z, lines, talked: false };
    this.npcs.push(npc);
    this.animatedProps.push({ rig, animType: 'npc', basePos: new THREE.Vector3(x, y, z), phase: Math.random() * 6 });
    return npc;
  }

  addVehicle(kind, x, y, z, yaw = 0, scale = 1.1) {
    const key = kind === 'boat' ? 'boat' : 'kart';
    const rig = this.assets.instantiate(key, scale);
    rig.root.position.set(x, y, z);
    rig.root.rotation.y = yaw;
    this.root.add(rig.root);

    // Hide square water plaque on pirate boat so it floats naturally in the cloud sea
    if (kind === 'boat' && rig.byName.WaterBase) {
      rig.byName.WaterBase.visible = false;
    }

    const v = {
      kind,
      rig,
      pos: new THREE.Vector3(x, y, z),
      yaw,
      vy: 0,
      grounded: true,
      occupied: false,
    };
    this.vehicles.push(v);
    return v;
  }

  addPortal(x, y, z, targetStageIdx, label = 'Next Island', unlocked = false) {
    const grp = new THREE.Group();
    grp.position.set(x, y + 1.9, z);

    const ringMat = new THREE.MeshStandardMaterial({
      color: unlocked ? 0x38bdf8 : 0x64748b,
      emissive: unlocked ? 0x0284c7 : 0x1e293b,
      emissiveIntensity: unlocked ? 1.0 : 0.2,
    });
    const ring = new THREE.Mesh(this._sharedGeos.portalRing, ringMat);
    grp.add(ring);

    const discMat = new THREE.MeshBasicMaterial({
      color: 0x7dd3fc,
      transparent: true,
      opacity: unlocked ? 0.45 : 0.08,
      side: THREE.DoubleSide,
    });
    const disc = new THREE.Mesh(this._sharedGeos.portalDisc, discMat);
    grp.add(disc);

    this.root.add(grp);
    const portal = { grp, ring, ringMat, disc, discMat, x, y, z, targetStageIdx, label, unlocked };
    this.portals.push(portal);
    return portal;
  }

  addVentHazard(x, y, z, radius = 1.6, cycleOffset = 0) {
    const grp = new THREE.Group();
    grp.position.set(x, y, z);

    const ring = new THREE.Mesh(
      new THREE.CylinderGeometry(radius, radius * 1.1, 0.2, 12),
      new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.7 })
    );
    ring.position.y = 0.1;
    grp.add(ring);

    const flameMat = new THREE.MeshStandardMaterial({
      color: 0xf97316,
      emissive: 0xea580c,
      emissiveIntensity: 1.0,
      transparent: true,
      opacity: 0.85,
    });
    const flame = new THREE.Mesh(new THREE.CylinderGeometry(radius * 0.55, radius * 0.8, 3.2, 10), flameMat);
    flame.position.y = 1.6;
    flame.visible = false;
    grp.add(flame);

    this.root.add(grp);
    const hz = { kind: 'vent', grp, ring, flame, flameMat, x, y, z, radius, cycleOffset, active: false, warn: false };
    this.hazards.push(hz);
    return hz;
  }

  addSweepingBeam(x, y, z, length = 6.5, speed = 1.35, phase = 0) {
    const grp = new THREE.Group();
    grp.position.set(x, y, z);

    const hub = new THREE.Mesh(
      new THREE.CylinderGeometry(0.65, 0.75, 1.1, 10),
      new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.6 })
    );
    hub.position.y = 0.55;
    grp.add(hub);

    const beam = new THREE.Mesh(
      new THREE.BoxGeometry(length, 0.35, 0.35),
      new THREE.MeshStandardMaterial({ color: 0xfb7185, emissive: 0xe11d48, emissiveIntensity: 1.1 })
    );
    beam.position.set(length * 0.5, 0.75, 0);
    grp.add(beam);

    this.root.add(grp);
    const hz = { kind: 'beam', grp, x, y, z, length, speed, angle: phase };
    this.hazards.push(hz);
    return hz;
  }

  addSpikeHazard(x, y, z, radius = 1.55, cycleOffset = 0) {
    const grp = new THREE.Group();
    grp.position.set(x, y, z);
    const plate = new THREE.Mesh(
      new THREE.CylinderGeometry(radius, radius, 0.18, 12),
      new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.72 })
    );
    plate.position.y = 0.09;
    grp.add(plate);
    const spikeGeo = new THREE.ConeGeometry(0.2, 0.78, 5);
    const spikeMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, metalness: 0.45, roughness: 0.35 });
    const spikes = [];
    for (let i = 0; i < 8; i++) {
      const angle = (i / 8) * Math.PI * 2;
      const spike = new THREE.Mesh(spikeGeo, spikeMat);
      spike.position.set(Math.cos(angle) * radius * 0.62, -0.28, Math.sin(angle) * radius * 0.62);
      grp.add(spike);
      spikes.push(spike);
    }
    this.root.add(grp);
    const hz = { kind: 'spikes', grp, spikes, x, y, z, radius, cycleOffset, active: false, warn: false };
    this.hazards.push(hz);
    return hz;
  }

  addCrusherHazard(x, y, z, width = 2.2, cycleOffset = 0) {
    const grp = new THREE.Group();
    grp.position.set(x, y, z);
    const supportMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.7 });
    const headMat = new THREE.MeshStandardMaterial({ color: 0xf97316, emissive: 0x9a3412, emissiveIntensity: 0.45, roughness: 0.4 });
    const left = new THREE.Mesh(new THREE.BoxGeometry(0.24, 3.8, 0.24), supportMat);
    const right = left.clone();
    left.position.set(-width * 0.5, 1.9, 0);
    right.position.set(width * 0.5, 1.9, 0);
    const head = new THREE.Mesh(new THREE.BoxGeometry(width + 0.55, 0.5, 1.1), headMat);
    head.position.set(0, 3.3, 0);
    grp.add(left, right, head);
    this.root.add(grp);
    const hz = { kind: 'crusher', grp, head, headMat, x, y, z, width, cycleOffset, active: false, warn: false };
    this.hazards.push(hz);
    return hz;
  }

  unlockPortal(portal) {
    if (!portal || portal.unlocked) return;
    portal.unlocked = true;
    portal.ringMat.color.setHex(0x38bdf8);
    portal.ringMat.emissive.setHex(0x0284c7);
    portal.ringMat.emissiveIntensity = 1.0;
    portal.discMat.opacity = 0.48;
    this.vfx.burst(portal.x, portal.y + 1.8, portal.z, 0x38bdf8, 18, 6, 1.0);
  }

  openGate(gate) {
    if (!gate || gate.open) return;
    gate.open = true;
    gate.barrier.visible = false;
    gate.obs.active = false;
    this.audio.playSwitch();
    this.vfx.burst(gate.grp.position.x, gate.grp.position.y + 1.8, gate.grp.position.z, 0x34d399, 16, 5.5, 1);
  }

  update(dt, time, player, camera, callbacks) {
    // Moving platforms
    for (const p of this.movingPlatforms) {
      const prevX = p.surface.x;
      const prevY = p.surface.topY;
      const prevZ = p.surface.z;
      const t = (Math.sin(time * p.speed + p.phase) + 1) * 0.5;
      const nx = p.p1.x + (p.p2.x - p.p1.x) * t;
      const ny = p.p1.y + (p.p2.y - p.p1.y) * t;
      const nz = p.p1.z + (p.p2.z - p.p1.z) * t;
      p.grp.position.set(nx, ny, nz);
      p.surface.x = nx;
      p.surface.topY = ny;
      p.surface.z = nz;
      p.surface.dx = nx - prevX;
      p.surface.dy = ny - prevY;
      p.surface.dz = nz - prevZ;
    }

    // Animated props (windmills, shrines, trees, banners, jump pads)
    for (const ap of this.animatedProps) {
      if (ap.animType === 'windmill') {
        const prop = ap.rig.roles.propeller?.[0];
        if (prop) prop.rotation.z -= dt * 1.45;
      } else if (ap.animType === 'shrine') {
        const crown = ap.rig.roles.crown?.[0];
        const aura = ap.rig.roles.aura?.[0];
        if (crown) {
          crown.rotation.y += dt * 1.1;
          crown.position.y = crown.userData.restPos.y + Math.sin(time * 2.2) * 0.08;
        }
        if (aura) aura.rotation.y -= dt * 1.4;
      } else if (ap.animType === 'canopy') {
        for (const c of ap.rig.roles.canopy || []) {
          c.rotation.z = Math.sin(time * 1.4 + ap.phase) * 0.035;
        }
      } else if (ap.animType === 'npc') {
        const head = ap.rig.roles.head?.[0];
        if (head && head.userData.restRot) {
          head.rotation.y = Math.sin(time * 1.5 + ap.phase) * 0.2;
        }
        ap.rig.root.position.y = ap.basePos.y + Math.sin(time * 2.4 + ap.phase) * 0.04;
      } else if (ap.animType === 'rocket') {
        const aura = ap.rig.roles.aura?.[0];
        if (aura) {
          const s = 0.85 + Math.sin(time * 18) * 0.22;
          aura.scale.set(s, 0.8 + Math.cos(time * 20) * 0.3, s);
        }
      }
    }

    for (const pad of this.collision.jumpPads) {
      if (pad.bounceAnim > 0) {
        pad.bounceAnim = Math.max(0, pad.bounceAnim - dt);
        const cap = pad.rig.roles.canopy?.[0];
        if (cap && cap.userData.restPos) {
          cap.position.y = cap.userData.restPos.y + Math.sin((pad.bounceAnim / 0.35) * Math.PI) * 0.35;
        }
      }
    }

    // Chests lid animation
    for (const c of this.chests) {
      if (c.opened && c.lidAngle > -1.65) {
        c.lidAngle = Math.max(-1.65, c.lidAngle - dt * 5.2);
        const lid = c.rig.roles.lid?.[0];
        if (lid) lid.rotation.x = c.lidAngle;
      }
    }

    // Pickups
    for (const pk of this.pickups) {
      if (pk.collected) continue;
      pk.mesh.rotation.y += dt * (pk.kind === 'ring' ? 1.5 : 2.3);
      pk.mesh.position.y = pk.baseY + Math.sin(time * 2.8 + pk.phase) * 0.16;

      const d = Math.hypot(player.pos.x - pk.x, player.pos.z - pk.z);
      const dy = Math.abs(player.pos.y + 0.8 - pk.mesh.position.y);
      if (d < pk.radius && dy < 2.2) {
        pk.collected = true;
        pk.mesh.visible = false;
        const col = pk.kind === 'heart' ? 0xfb7185 : pk.kind === 'quest' ? 0x38bdf8 : 0xfbbf24;
        this.vfx.burst(pk.x, pk.mesh.position.y, pk.z, col, 12, 4.5, 0.85);
        if (callbacks.onPickup) callbacks.onPickup(pk);
      }
    }

    // Sky-Shard
    if (this.skyShard && this.skyShard.unlocked && !this.skyShard.collected) {
      this.skyShard.grp.visible = true;
      this.skyShard.crystal.rotation.y += dt * 1.8;
      this.skyShard.halo.rotation.z += dt * 2.2;
      this.skyShard.grp.position.y = this.skyShard.baseY + Math.sin(time * 2.4) * 0.25;
      const d = Math.hypot(player.pos.x - this.skyShard.x, player.pos.z - this.skyShard.z);
      const dy = Math.abs(player.pos.y - this.skyShard.y);
      if (d < 2.1 && dy < 2.8) {
        this.skyShard.collected = true;
        this.skyShard.grp.visible = false;
        this.audio.playShard();
        this.vfx.burst(this.skyShard.x, this.skyShard.baseY, this.skyShard.z, 0x67e8f9, 26, 7.5, 1.2);
        if (callbacks.onSkyShard) callbacks.onSkyShard();
      }
    }

    // Switches (step on OR strike with sword)
    const hitbox = player.getAttackHitbox();
    for (const sw of this.switches) {
      if (sw.activated) continue;
      const dPlayer = Math.hypot(player.pos.x - sw.x, player.pos.z - sw.z);
      const hitByStep = dPlayer < 1.2 && Math.abs(player.pos.y - sw.y) < 1.3;
      const hitBySword = hitbox && Math.hypot(hitbox.center.x - sw.x, hitbox.center.z - sw.z) < hitbox.radius + 0.9 && Math.abs(player.pos.y - sw.y) < 1.8;
      if (hitByStep || hitBySword) {
        sw.activated = true;
        sw.pad.position.y = 0.18;
        sw.padMat.color.setHex(0x34d399);
        sw.padMat.emissive.setHex(0x10b981);
        this.audio.playSwitch();
        this.vfx.burst(sw.x, sw.y + 0.6, sw.z, 0x34d399, 14, 4.5, 0.9);
        if (sw.onActivate) sw.onActivate(sw);
      }
    }

    // Checkpoints
    for (const cp of this.checkpoints) {
      if (cp.activated) continue;
      const d = Math.hypot(player.pos.x - cp.x, player.pos.z - cp.z);
      if (d < cp.radius && Math.abs(player.pos.y - cp.y) < 2.2) {
        cp.activated = true;
        player.setCheckpoint(new THREE.Vector3(cp.x, cp.y + 0.4, cp.z + 2.4), 0);
        this.audio.playCheckpoint();
        this.vfx.burst(cp.x, cp.y + 1.5, cp.z, 0x34d399, 18, 5, 1);
        if (callbacks.onCheckpoint) callbacks.onCheckpoint(cp);
      }
    }

    // Hazards
    for (const hz of this.hazards) {
      if (hz.kind === 'vent') {
        const cycle = (time + hz.cycleOffset) % 3.6;
        hz.warn = cycle >= 1.6 && cycle < 2.4;
        hz.active = cycle >= 2.4;
        hz.flame.visible = hz.warn || hz.active;
        if (hz.warn) {
          hz.flame.scale.set(0.7, 0.25, 0.7);
          hz.flameMat.color.setHex(0xfbbf24);
          hz.flameMat.opacity = 0.45;
        } else if (hz.active) {
          hz.flame.scale.set(1, 0.9 + Math.sin(time * 28) * 0.15, 1);
          hz.flameMat.color.setHex(0xf43f5e);
          hz.flameMat.opacity = 0.88;
          const d = Math.hypot(player.pos.x - hz.x, player.pos.z - hz.z);
          if (d < hz.radius * 0.9 && Math.abs(player.pos.y - hz.y) < 2.4) {
            player.takeDamage(1, new THREE.Vector3(hz.x, hz.y, hz.z), camera);
          }
        }
      } else if (hz.kind === 'beam') {
        hz.angle += hz.speed * dt;
        hz.grp.rotation.y = hz.angle;
        // Distance from player to rotating line segment
        const bx = Math.cos(-hz.angle) * hz.length;
        const bz = Math.sin(-hz.angle) * hz.length;
        const px = player.pos.x - hz.x;
        const pz = player.pos.z - hz.z;
        const t = Math.max(0, Math.min(1, (px * bx + pz * bz) / (hz.length * hz.length)));
        const cx = bx * t;
        const cz = bz * t;
        const d = Math.hypot(px - cx, pz - cz);
        if (d < 0.72 && Math.abs(player.pos.y - hz.y) < 1.35) {
          player.takeDamage(1, new THREE.Vector3(hz.x + cx, hz.y, hz.z + cz), camera);
        }
      } else if (hz.kind === 'spikes') {
        const cycle = (time + hz.cycleOffset) % 3.8;
        hz.warn = cycle >= 1.65 && cycle < 2.45;
        hz.active = cycle >= 2.45 && cycle < 3.2;
        const extension = hz.active ? 1 : hz.warn ? 0.35 + 0.12 * Math.sin(time * 18) : 0;
        for (const spike of hz.spikes) spike.position.y = -0.28 + extension * 0.46;
        const d = Math.hypot(player.pos.x - hz.x, player.pos.z - hz.z);
        if (hz.active && d < hz.radius * 0.8 && Math.abs(player.pos.y - hz.y) < 1.7) {
          player.takeDamage(1, new THREE.Vector3(hz.x, hz.y, hz.z), camera);
        }
      } else if (hz.kind === 'crusher') {
        const cycle = (time + hz.cycleOffset) % 3.5;
        hz.warn = cycle >= 1.4 && cycle < 2.05;
        hz.active = cycle >= 2.05 && cycle < 2.65;
        const drop = hz.active ? 2.48 : hz.warn ? 0.25 + 0.12 * Math.sin(time * 20) : 0;
        hz.head.position.y = 3.3 - drop;
        hz.headMat.emissiveIntensity = hz.warn ? 1.4 : hz.active ? 1.0 : 0.45;
        const d = Math.hypot(player.pos.x - hz.x, player.pos.z - hz.z);
        if (hz.active && d < hz.width * 0.48 + 0.5 && Math.abs(player.pos.y - hz.y) < 1.8) {
          player.takeDamage(1, new THREE.Vector3(hz.x, hz.y, hz.z), camera);
        }
      }
    }

    // Portals
    for (const pt of this.portals) {
      pt.ring.rotation.z += dt * (pt.unlocked ? 1.4 : 0.25);
      if (pt.unlocked) {
        const d = Math.hypot(player.pos.x - pt.x, player.pos.z - pt.z);
        if (d < 1.85 && Math.abs(player.pos.y - pt.y) < 2.5) {
          if (callbacks.onPortal) callbacks.onPortal(pt);
        }
      }
    }
  }

  /**
   * Returns the closest contextual interaction (chest, NPC, broadsword monument,
   * vehicle mount/dismount, or rocket launchpad) if within range.
   */
  findNearestInteraction(player) {
    if (player.mode !== 'foot') {
      return {
        type: 'exit_vehicle',
        label: player.mode === 'boat' ? 'Disembark Sky-Skiff [E]' : 'Exit Pocket Kart [E]',
        dist: 0,
      };
    }

    let best = null;
    let bestDist = 3.2;

    for (const c of this.chests) {
      if (c.opened) continue;
      const d = Math.hypot(player.pos.x - c.x, player.pos.z - c.z);
      if (d < bestDist && Math.abs(player.pos.y - c.y) < 2) {
        bestDist = d;
        best = { type: 'chest', target: c, label: 'Open Treasure Chest [E]', dist: d };
      }
    }

    if (this.broadswordPedestal && !this.broadswordPedestal.claimed) {
      const b = this.broadswordPedestal;
      const d = Math.hypot(player.pos.x - b.x, player.pos.z - b.z);
      if (d < 3.4 && Math.abs(player.pos.y - b.y) < 2.2) {
        best = { type: 'broadsword', target: b, label: 'Claim Sky-Blade Blessing [E]', dist: d };
      }
    }

    if (this.rocketShip && !this.rocketShip.launched) {
      const r = this.rocketShip;
      const d = Math.hypot(player.pos.x - r.x, player.pos.z - r.z);
      if (d < 3.8 && Math.abs(player.pos.y - r.y) < 2.4) {
        best = {
          type: 'rocket',
          target: r,
          label: r.ready ? 'Launch Starforge Rocket! [E]' : `Inspect Rocket (${r.coresFound}/3 Cores) [E]`,
          dist: d,
        };
      }
    }

    for (const n of this.npcs) {
      const d = Math.hypot(player.pos.x - n.x, player.pos.z - n.z);
      if (d < bestDist && Math.abs(player.pos.y - n.y) < 2.2) {
        bestDist = d;
        best = { type: 'npc', target: n, label: `Talk to ${n.name} [E]`, dist: d };
      }
    }

    for (const v of this.vehicles) {
      if (v.occupied) continue;
      const d = Math.hypot(player.pos.x - v.pos.x, player.pos.z - v.pos.z);
      if (d < 3.6 && Math.abs(player.pos.y - v.pos.y) < 2.5) {
        best = {
          type: 'enter_vehicle',
          target: v,
          label: v.kind === 'boat' ? 'Board Sky-Skiff [E]' : 'Drive Pocket Kart [E]',
          dist: d,
        };
      }
    }

    return best;
  }
}
