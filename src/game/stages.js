import * as THREE from 'three';

export const STAGE_DEFS = [
  {
    id: 0,
    num: 1,
    name: 'Aetherhaven Village',
    subtitle: 'Safe Introduction',
    mood: 'haven',
    skyTop: 0x38bdf8,
    skyHorizon: 0xe0f2fe,
    fogColor: 0xdbeafe,
    voidY: -10,
  },
  {
    id: 1,
    num: 2,
    name: 'Whisperwind Grove',
    subtitle: 'Exploration & Stepping Isles',
    mood: 'adventure',
    skyTop: 0x0ea5e9,
    skyHorizon: 0xbaf6e5,
    fogColor: 0xcffafe,
    voidY: -11,
  },
  {
    id: 2,
    num: 3,
    name: 'Sunken Spire Ruins',
    subtitle: 'Switches & Moving Platforms',
    mood: 'adventure',
    skyTop: 0x4f46e5,
    skyHorizon: 0xc7d2fe,
    fogColor: 0xc7d2fe,
    voidY: -12,
  },
  {
    id: 3,
    num: 4,
    name: 'Cloudburst Strait',
    subtitle: 'Sky-Skiff Sea Crossing',
    mood: 'adventure',
    skyTop: 0x0284c7,
    skyHorizon: 0xfef3c7,
    fogColor: 0xe0f2fe,
    voidY: -9,
  },
  {
    id: 4,
    num: 5,
    name: 'Skyway Speedway',
    subtitle: 'Pocket Kart Ring Challenge',
    mood: 'race',
    skyTop: 0xf97316,
    skyHorizon: 0xfef08a,
    fogColor: 0xfef3c7,
    voidY: -10,
  },
  {
    id: 5,
    num: 6,
    name: 'Starforge Sky-Dock',
    subtitle: 'Bolt & The Rocket Launch',
    mood: 'adventure',
    skyTop: 0x1e293b,
    skyHorizon: 0x38bdf8,
    fogColor: 0x334155,
    voidY: -12,
  },
  {
    id: 6,
    num: 7,
    name: 'Slime Citadel',
    subtitle: 'Fortress & King Gloop',
    mood: 'boss',
    skyTop: 0x3b0764,
    skyHorizon: 0xf43f5e,
    fogColor: 0x4c1d95,
    voidY: -12,
  },
];

/**
 * Builds the requested campaign stage using WorldBuilder and EnemyManager,
 * returning stage runtime state (objective text, spawn, completion checks, timer).
 */
export function buildStage(stageIdx, wb, enemies, player, hooks) {
  wb.clear();
  enemies.clear();

  const def = STAGE_DEFS[stageIdx] || STAGE_DEFS[0];
  const state = {
    def,
    spawnPos: new THREE.Vector3(0, 0.2, 6),
    spawnYaw: Math.PI,
    objectiveText: '',
    shardUnlocked: false,
    shardCollected: false,
    timer: null,
    timerActive: false,
    portal: null,
    onEnemyDefeated: null,
    onPickup: null,
    onUpdate: null,
  };

  if (stageIdx === 0) buildStage1(wb, enemies, player, state, hooks);
  else if (stageIdx === 1) buildStage2(wb, enemies, player, state, hooks);
  else if (stageIdx === 2) buildStage3(wb, enemies, player, state, hooks);
  else if (stageIdx === 3) buildStage4(wb, enemies, player, state, hooks);
  else if (stageIdx === 4) buildStage5(wb, enemies, player, state, hooks);
  else if (stageIdx === 5) buildStage6(wb, enemies, player, state, hooks);
  else buildStage7(wb, enemies, player, state, hooks);

  return state;
}

// ============================================================================
// STAGE 1: Aetherhaven Village (Safe Introduction)
// ============================================================================
function buildStage1(wb, enemies, player, state, hooks) {
  state.spawnPos.set(0, 0.2, 8);
  state.spawnYaw = Math.PI;

  // Main Hub Island + Shrine Altar + Sword Monument Isle
  wb.addFloatingIsland(0, 0, 0, 14.5, 9, 0x4ade80, 0x64748b);
  wb.addFloatingIsland(22, 0.5, -0.5, 6.8, 6.5, 0x34d399, 0x64748b);
  wb.addWoodenBridge(15.0, 0.25, -0.25, 2.0, -0.04);

  // Cozy village buildings & spinning windmill
  wb.addProp('cottage', -7.5, 0, 3.5, 2.2, 0.7, 2.1);
  wb.addProp('cottage', 6.5, 0, 6.8, 2.0, -0.8, 1.9);
  wb.addProp('windmill', -7.2, 0, -6.5, 2.2, 0.45, 2.1, 'windmill');
  wb.addProp('trees', 7.2, 0, -6.2, 1.5, 0.4, 0, 'canopy');
  wb.addProp('trees', -2.5, 0, -10.5, 1.4, 2.1, 0, 'canopy');

  // Checkpoint Shrine at center-north
  wb.addCheckpointShrine(0, 0, -4.5, 1.35, 0);

  // Friendly Windmill Keeper NPC
  wb.addNPC(
    'heroBot',
    'Pip-Guard Toby',
    -2.6,
    0,
    4.8,
    0.4,
    [
      'Welcome to Aetherhaven, Knight! King Gloop shattered our Sky-Heart Crystal into 7 pieces!',
      'Cross the wooden bridge to the east isle to awaken the Hero Broadsword, then clear the 2 Goblin Imps to unlock Sky-Shard #1!'
    ],
    0.88
  );

  // Broadsword Monument on east isle (teaches interaction & grants Spin Slash!)
  const swordRig = wb.addProp('broadsword', 22.5, 0.5, -0.5, 1.4, -0.5, 1.1);
  wb.broadswordPedestal = { x: 22.5, y: 0.5, z: -0.5, rig: swordRig, claimed: false };

  // Optional Loot Chest behind windmill
  wb.addChest(-10.5, 0, -2.5, 1.2, 6);

  // Coins guiding player from spawn, over bridge, and around hub
  [[0, 0, 5], [0, 0, 2.5], [4, 0, 0.5], [10, 0.1, -0.2], [15.0, 0.9, -0.25], [19, 0.5, -0.4], [22.5, 0.5, 3.0], [-4, 0, -5]].forEach(
    ([cx, cy, cz]) => wb.addCoin(cx, cy, cz)
  );

  // Decorative stone boundary markers along hub perimeter (bridge gap at East X>0, Z~0 kept open)
  for (let i = 0; i < 16; i++) {
    const ang = (i / 16) * Math.PI * 2;
    const bx = Math.cos(ang) * 13.7;
    const bz = Math.sin(ang) * 13.7;
    if (bx > 10 && Math.abs(bz) < 4.5) continue;
    const post = new THREE.Mesh(
      new THREE.CylinderGeometry(0.32, 0.42, 1.05, 6),
      new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.85, flatShading: true })
    );
    post.position.set(bx, 0.52, bz);
    post.castShadow = true;
    wb.root.add(post);
    wb.collision.addCylinderObstacle(bx, bz, 0.45, 0, 2.5);
  }

  // 2 approachable Goblin Imps guarding the Shard altar
  enemies.spawnGoblin(2.8, 0, -8.5, 3.0);
  enemies.spawnGoblin(-3.2, 0, -9.2, 3.0);

  // Sky-Shard & Portal (unlocks once imps defeated)
  wb.addSkyShard(0, 0, -10.8, false);
  state.portal = wb.addPortal(0, 0, -12.8, 1, 'Whisperwind Grove', false);

  let impsLeft = 2;
  state.objectiveText = 'Defeat 2 Goblin Imps (2 left) • Bonus: Sky-Blade on East Isle';
  state.onEnemyDefeated = () => {
    impsLeft = enemies.aliveCount();
    if (impsLeft > 0) {
      state.objectiveText = `Defeat the Goblin Imps (${impsLeft} left)`;
    } else if (!state.shardUnlocked) {
      state.shardUnlocked = true;
      wb.skyShard.unlocked = true;
      wb.skyShard.grp.visible = true;
      state.objectiveText = 'Collect Sky-Shard #1 at the Shrine!';
      hooks.toast('Sky-Shard #1 appeared at the northern Shrine!');
    }
  };
}

// ============================================================================
// STAGE 2: Whisperwind Grove (Exploration)
// ============================================================================
function buildStage2(wb, enemies, player, state, hooks) {
  state.spawnPos.set(0, 0.2, 9);
  state.spawnYaw = Math.PI;

  // Entry Meadow
  wb.addFloatingIsland(0, 0, 6, 9.5, 7, 0x4ade80, 0x64748b);
  wb.addProp('trees', -5.8, 0, 9.5, 1.4, 0.8, 0, 'canopy');
  wb.addProp('windmill', 5.8, 0, 9.2, 1.9, -0.5, 1.8, 'windmill');

  // Stepping stone Sky-Islands leading North-West & North-East
  wb.addSkySteppingIsland(-8.5, 0.8, -4.5, 2.3, 0.3);
  wb.addSkySteppingIsland(-13.5, 1.8, -11.5, 2.4, 1.2);
  wb.addFloatingIsland(-17, 2.2, -20, 6.2, 5.5, 0x22c55e, 0x475569);

  // Wooden bridge north to Central Grove
  wb.addWoodenBridge(0, 0.1, -6.2, 2.2, Math.PI / 2);
  wb.addFloatingIsland(0, 0.4, -18, 10.5, 8, 0x34d399, 0x64748b);
  wb.addCheckpointShrine(0, 0.4, -13, 1.2, 0);
  wb.addSpikeHazard(4.1, 0.4, -16.8, 1.4, 0.6);
  wb.addProp('boulders', 6.5, 0.4, -16, 1.3, 0.6, 1.4);
  wb.addProp('trees', -6.8, 0.4, -18, 1.45, 2.1, 0, 'canopy');

  // East secret island reached via Jump Pad!
  wb.addJumpPad(7.8, 0.4, -21, 1.15, 18.5);
  wb.addFloatingIsland(16.5, 3.6, -24, 6.0, 5.5, 0x86efac, 0x64748b);
  wb.addChest(16.5, 3.6, -25.5, 0, 7);
  wb.addHeart(16.5, 3.6, -22.2);

  // North Altar Island via second Jump Pad
  wb.addJumpPad(0, 0.4, -25.5, 1.2, 18.0);
  wb.addFloatingIsland(0, 3.8, -36, 9.0, 7, 0x34d399, 0x475569);
  wb.addProp('trees', -5.2, 3.8, -38.5, 1.3, 0.5, 0, 'canopy');
  wb.addProp('trees', 5.2, 3.8, -38.5, 1.3, -0.7, 0, 'canopy');

  // 3 Ancient Sun-Cores to unseal Sky-Shard #2
  wb.addQuestCore(0, 0.1, -6.2, 0xfbbf24, 'Sun-Core');
  wb.addQuestCore(-17, 2.2, -20.5, 0xfbbf24, 'Sun-Core');
  wb.addQuestCore(0, 3.8, -33.5, 0xfbbf24, 'Sun-Core');

  // Enemies: Goblins + first Spiky Beetle!
  enemies.spawnGoblin(-2.5, 0, 1.5, 3);
  enemies.spawnGoblin(-16.5, 2.2, -18.5, 3);
  enemies.spawnBeetle(0, 0.4, -19.5, 4);
  enemies.spawnGoblin(2.8, 3.8, -35.5, 3);

  [[0, 0, 4], [-8.5, 0.8, -4.5], [-13.5, 1.8, -11.5], [14.5, 3.6, -23.5], [0, 3.8, -30]].forEach(([cx, cy, cz]) =>
    wb.addCoin(cx, cy, cz)
  );

  wb.addSkyShard(0, 3.8, -38.5, false);
  state.portal = wb.addPortal(0, 3.8, -42, 2, 'Sunken Spire Ruins', false);

  let cores = 0;
  state.objectiveText = 'Find 3 Sun-Cores across the islands (0/3)';
  state.onPickup = (pk) => {
    if (pk.kind === 'quest') {
      cores++;
      if (cores < 3) {
        state.objectiveText = `Find 3 Sun-Cores across the islands (${cores}/3)`;
      } else {
        state.shardUnlocked = true;
        wb.skyShard.unlocked = true;
        wb.skyShard.grp.visible = true;
        state.objectiveText = 'Claim Sky-Shard #2 at the Northern Altar!';
        hooks.toast('All 3 Sun-Cores aligned! Sky-Shard #2 unlocked!');
      }
    }
  };
}

// ============================================================================
// STAGE 3: Sunken Spire Ruins (Switches, Moving Platforms & Gatehouse)
// ============================================================================
function buildStage3(wb, enemies, player, state, hooks) {
  state.spawnPos.set(0, 0.2, 8);
  state.spawnYaw = Math.PI;

  // Ruins South Courtyard
  wb.addFloatingIsland(0, 0, 4, 10, 8, 0x818cf8, 0x475569);
  wb.addProp('tower', -6.5, 0, 7.5, 2.1, 0.5, 1.9);
  wb.addProp('tower', 6.5, 0, 7.5, 2.1, -0.5, 1.9);
  wb.addProp('boulders', 0, 0, -2, 1.2, 0.2, 1.3);

  // Moving platform across chasm to Central Ruins
  wb.addMovingPlatform(0, 0, -7.5, 0, 0.5, -14.5, 2.6, 0.85, 0, 0x6366f1);

  // Central Ruins Deck with sweeping crystal beam hazard
  wb.addSkyDeck(0, 0.5, -24, 9.5, 7.5, 0, 0x94a3b8, 0x334155);
  wb.addCheckpointShrine(0, 0.5, -19.5, 1.15, 0);
  wb.addSweepingBeam(0, 0.5, -24, 6.2, 1.25, 0);

  // West Switch Wing (moving platform)
  wb.addMovingPlatform(-11.5, 0.5, -24, -16.5, 1.2, -24, 2.3, 0.95, 1.4, 0x38bdf8);
  wb.addFloatingIsland(-23, 1.2, -24, 5.5, 5, 0x6366f1, 0x334155);
  wb.addProp('tower', -25.5, 1.2, -24, 1.8, 1.5, 1.7);

  // East Switch Wing (jump pad + wooden bridge)
  wb.addWoodenBridge(12.2, 0.5, -24, 1.9, 0);
  wb.addFloatingIsland(20, 0.7, -24, 5.5, 5, 0x6366f1, 0x334155);
  wb.addChest(22.5, 0.7, -26.5, -0.6, 8);

  // North Gatehouse & Shard Sanctum
  wb.addSkyDeck(0, 0.5, -38, 8.5, 7.0, 0, 0xcbd5e1, 0x475569);
  wb.addProp('tower', -6.8, 0.5, -42.5, 2.2, 0, 2.0);
  wb.addProp('tower', 6.8, 0.5, -42.5, 2.2, 0, 2.0);
  const gate = wb.addEnergyGate(0, 0.5, -32.2, 6.4, 4.0, 0, 0xf43f5e);

  let activated = 0;
  const onSwitch = () => {
    activated++;
    if (activated < 3) {
      state.objectiveText = `Activate 3 Rune Switches to unseal the Gate (${activated}/3)`;
      hooks.toast(`Rune Switch ${activated}/3 activated!`);
    } else {
      wb.openGate(gate);
      state.shardUnlocked = true;
      wb.skyShard.unlocked = true;
      wb.skyShard.grp.visible = true;
      state.objectiveText = 'Pass the opened Gate & claim Sky-Shard #3!';
      hooks.toast('Ruins Gate unsealed! Claim Sky-Shard #3!');
    }
  };

  wb.addSwitch(0, 0, 0.5, onSwitch, 0x38bdf8);
  wb.addSwitch(-23, 1.2, -24, onSwitch, 0x38bdf8);
  wb.addSwitch(20, 0.7, -24, onSwitch, 0x38bdf8);

  enemies.spawnGoblin(-4.5, 0.5, -23, 3);
  enemies.spawnBeetle(20, 0.7, -21.5, 3);
  enemies.spawnBeetle(0, 0.5, -36, 3.5);

  [[0, 0, 4], [0, 0.5, -21], [-23, 1.2, -21], [20, 0.7, -21], [0, 0.5, -35]].forEach(([cx, cy, cz]) =>
    wb.addCoin(cx, cy, cz)
  );

  wb.addSkyShard(0, 0.5, -41, false);
  state.portal = wb.addPortal(0, 0.5, -43.5, 3, 'Cloudburst Strait', false);
  state.objectiveText = 'Activate 3 Rune Switches to unseal the Gate (0/3)';
}

// ============================================================================
// STAGE 4: Cloudburst Strait (Traversal Region — Pirate Sky-Skiff)
// ============================================================================
function buildStage4(wb, enemies, player, state, hooks) {
  state.spawnPos.set(0, 0.6, 12);
  state.spawnYaw = Math.PI;

  // Sparkling translucent cloud-sea plane for visual grounding
  const sea = new THREE.Mesh(
    new THREE.PlaneGeometry(160, 220),
    new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x0369a1,
      emissiveIntensity: 0.25,
      transparent: true,
      opacity: 0.55,
      roughness: 0.2,
    })
  );
  sea.rotation.x = -Math.PI / 2;
  sea.position.set(0, -0.35, -55);
  wb.root.add(sea);

  // Starting Harbor Island + Cottage + Dock
  wb.addFloatingIsland(0, 0.4, 12, 8.5, 6, 0x4ade80, 0x64748b);
  wb.addSkyDeck(0, 0.4, 2.5, 3.0, 2.8, 0, 0xb45309, 0x78350f);
  wb.addProp('cottage', -4.5, 0.4, 13.5, 1.8, 0.6, 1.8);
  wb.addNPC(
    'heroBot',
    'Harbor Skipper',
    3.5,
    0.4,
    8.5,
    -0.5,
    [
      'Ahoy! Board the Sky-Skiff at the dock [E] to sail across Cloudburst Strait!',
      'Sail through the 3 Beacon Rings (or use Space for a Wind-Gust boost!) to open Port Starboard!'
    ],
    0.85
  );

  // Drivable Sky-Skiff right beside the dock!
  wb.addVehicle('boat', 0, 0, -4.5, Math.PI, 1.25);

  // Reef Rocks & Decorative Moored Pirate Skiffs
  [[-12, -25], [14, -32], [-18, -58], [12, -68], [-10, -90], [16, -95]].forEach(([rx, rz]) => {
    wb.addProp('boulders', rx, -0.4, rz, 2.1, rx * 0.1, 2.4);
  });
  wb.addProp('boat', -24, 0, -42, 1.3, 0.7, 2.5);
  wb.addProp('boat', 25, 0, -76, 1.3, -0.8, 2.5);

  // Optional Treasure Island mid-strait
  wb.addFloatingIsland(20, 0.4, -52, 6.2, 5, 0x34d399, 0x64748b);
  wb.addProp('trees', 21, 0.4, -54, 1.3, 0.5, 0, 'canopy');
  wb.addChest(19, 0.4, -51, 0, 8);
  enemies.spawnGoblin(20, 0.4, -50, 2.5);

  // 3 Sea Beacon Rings along the channel
  wb.addRingCheckpoint(-4, 0, -28, 0);
  wb.addRingCheckpoint(6, 0, -58, 0);
  wb.addRingCheckpoint(-2, 0, -86, 0);

  // Port Starboard Destination Harbor
  wb.addSkyDeck(0, 0.4, -106, 4.0, 3.0, 0, 0xb45309, 0x78350f);
  wb.addFloatingIsland(0, 0.4, -118, 9.5, 7, 0x4ade80, 0x64748b);
  wb.addCheckpointShrine(0, 0.4, -113, 1.2, 0);
  enemies.spawnBeetle(0, 0.4, -118, 3.5);

  wb.addSkyShard(0, 0.4, -121.5, false);
  state.portal = wb.addPortal(0, 0.4, -124.5, 4, 'Skyway Speedway', false);

  let rings = 0;
  state.objectiveText = 'Board the Sky-Skiff [E] & sail through 3 Beacon Rings (0/3)';
  state.onPickup = (pk) => {
    if (pk.kind === 'ring') {
      rings++;
      if (rings < 3) {
        state.objectiveText = `Sail through the Beacon Rings (${rings}/3)`;
        hooks.toast(`Beacon Ring ${rings}/3 lit!`);
      } else {
        state.shardUnlocked = true;
        wb.skyShard.unlocked = true;
        wb.skyShard.grp.visible = true;
        state.objectiveText = 'Dock at Port Starboard & claim Sky-Shard #4!';
        hooks.toast('All Beacons lit! Sail to Port Starboard ahead!');
      }
    }
  };
}

// ============================================================================
// STAGE 5: Skyway Speedway (Challenge Region — Pocket Kart Trial)
// ============================================================================
function buildStage5(wb, enemies, player, state, hooks) {
  state.spawnPos.set(0, 0.3, 10);
  state.spawnYaw = Math.PI;

  // Starting Grid Island
  wb.addSkyDeck(0, 0, 6, 8, 8, 0, 0xfbbf24, 0x475569);
  wb.addVehicle('kart', 0, 0, 4.5, Math.PI, 1.25);

  // Long high-speed skyway track with wide forgiving lanes & ramps!
  wb.addSkyDeck(0, 0, -24, 6.5, 24, 0, 0x64748b, 0x334155);
  // Chicane curve right -> straight -> bridge -> finish island
  wb.addSkyDeck(12, 0, -56, 18, 8.8, 0, 0x64748b, 0x334155);
  wb.addSkyDeck(24, 0, -90, 6.5, 28, 0, 0x64748b, 0x334155);

  // Jump pads acting as turbo boost ramps!
  wb.addJumpPad(0, 0, -18, 1.3, 14);
  wb.addJumpPad(24, 0, -82, 1.3, 14);

  // Optional off-track chest island connected by side deck
  wb.addSkyDeck(-11, 0, -24, 5, 3, 0, 0x34d399, 0x475569);
  wb.addChest(-13, 0, -24, 1.5, 10);

  // Finish Arena
  wb.addFloatingIsland(24, 0, -126, 10.5, 7, 0xfde047, 0x475569);
  wb.addProp('tower', 18, 0, -130, 1.8, 0, 1.7);
  wb.addProp('tower', 30, 0, -130, 1.8, 0, 1.7);

  // 8 Golden Star Rings along the speedway
  const ringPts = [
    [0, 0, -6],
    [0, 0, -26],
    [0, 0, -44],
    [10, 0, -56],
    [24, 0, -64],
    [24, 0, -86],
    [24, 0, -104],
    [24, 0, -118],
  ];
  ringPts.forEach(([rx, ry, rz]) => wb.addRingCheckpoint(rx, ry, rz, 0));

  // Roadblock Beetles along wide track
  enemies.spawnBeetle(2, 0, -34, 2.5);
  enemies.spawnBeetle(22, 0, -95, 2.5);

  wb.addSkyShard(24, 0, -128, false);
  state.portal = wb.addPortal(24, 0, -133, 5, 'Starforge Sky-Dock', false);

  state.timer = 75;
  let rings = 0;
  state.objectiveText = 'Drive the Pocket Kart [E] through 8 Sky Rings before time runs out (0/8)';

  state.onPickup = (pk) => {
    if (pk.kind === 'ring') {
      if (!state.timerActive) state.timerActive = true;
      rings++;
      if (rings < 8) {
        state.objectiveText = `Race through Sky Rings (${rings}/8)`;
      } else {
        state.timerActive = false;
        state.shardUnlocked = true;
        wb.skyShard.unlocked = true;
        wb.skyShard.grp.visible = true;
        player.hasTurboCharm = true;
        state.objectiveText = 'Turbo Charm Earned! Claim Sky-Shard #5!';
        hooks.toast('Speedway Cleared! Permanent +15% Move Speed unlocked!');
      }
    }
  };

  state.onUpdate = (dt) => {
    if (state.timerActive && !state.shardUnlocked) {
      state.timer = Math.max(0, state.timer - dt);
      if (state.timer <= 0) {
        // Forgiving retry: reset timer & respawn at start grid!
        state.timer = 75;
        state.timerActive = false;
        player.respawnAtCheckpoint(false);
        hooks.toast('Time up! Retry the Speedway — hit the Jump Pads for Turbo!');
      }
    }
  };
}

// ============================================================================
// STAGE 6: Starforge Sky-Dock (Change-of-Pace Mechanical Region)
// ============================================================================
function buildStage6(wb, enemies, player, state, hooks) {
  state.spawnPos.set(0, 0.2, 8);
  state.spawnYaw = Math.PI;

  // Central Starforge Launchpad Deck
  wb.addSkyDeck(0, 0, 0, 11, 11, 0, 0x334155, 0x1e293b);
  wb.addCheckpointShrine(0, 0, 6.5, 1.1, Math.PI);

  // Rocket Ship & Hero-Bot "Bolt"
  const rocketRig = wb.addProp('rocket', 0, 0, -4.5, 2.0, 0, 1.9, 'rocket');
  wb.rocketShip = { x: 0, y: 0, z: -4.5, rig: rocketRig, coresFound: 0, ready: false, launched: false };
  wb.addNPC(
    'heroBot',
    'Bolt the Sky-Tinkerer',
    -4.0,
    0,
    1.5,
    0.6,
    [
      'Greetings, Knight! I am Bolt! The Slime Citadel floats way above the storm clouds.',
      'My Starforge Rocket can carry us there, but 3 Hyper-Cores were scattered across the West, North, and East Reactor Docks! Watch out for thruster vents!'
    ],
    1.05
  );

  // West Reactor Dock (Thruster vents + Goblin)
  wb.addMovingPlatform(-12.5, 0, 0, -17.5, 0, 0, 2.4, 0.9, 0, 0xf97316);
  wb.addSkyDeck(-25, 0, 0, 6.0, 6.0, 0, 0x475569, 0x1e293b);
  wb.addVentHazard(-22.5, 0, 0, 1.6, 0);
  wb.addQuestCore(-27, 0, 0, 0x38bdf8, 'Hyper-Core');
  enemies.spawnGoblin(-25, 0, -3, 2.5);

  // East Reactor Dock (Thruster vents + Beetle + Secret Chest)
  wb.addSkyDeck(19, 0, 0, 7.5, 5.5, 0, 0x475569, 0x1e293b);
  wb.addWoodenBridge(11.5, 0, 0, 1.8, 0);
  wb.addVentHazard(17, 0, 1.5, 1.5, 1.8);
  wb.addVentHazard(21, 0, -1.5, 1.5, 0.2);
  wb.addCrusherHazard(15, 0, -3.5, 2.4, 0.8);
  wb.addQuestCore(23, 0, 0, 0x38bdf8, 'Hyper-Core');
  enemies.spawnBeetle(19, 0, 2.5, 3);
  wb.addChest(24, 0, 4, -2.2, 8);

  // North High-Altitude Pad (Jump pad + Crystal Boulders)
  wb.addJumpPad(0, 0, -10.5, 1.15, 17.5);
  wb.addFloatingIsland(0, 3.2, -21, 6.8, 5, 0x38bdf8, 0x1e293b);
  wb.addProp('boulders', -3.5, 3.2, -23, 1.3, 0.5, 1.3);
  wb.addQuestCore(0, 3.2, -22, 0x38bdf8, 'Hyper-Core');
  enemies.spawnGoblin(2.2, 3.2, -20, 2.5);

  wb.addSkyShard(0, 0, -0.5, false);
  state.portal = wb.addPortal(0, 0, -9.2, 6, 'Slime Citadel', false);

  state.objectiveText = 'Recover 3 Hyper-Cores for Bolt’s Rocket (0/3)';
  state.onPickup = (pk) => {
    if (pk.kind === 'quest') {
      wb.rocketShip.coresFound++;
      if (wb.rocketShip.coresFound < 3) {
        state.objectiveText = `Recover 3 Hyper-Cores for Bolt’s Rocket (${wb.rocketShip.coresFound}/3)`;
        hooks.toast(`Hyper-Core ${wb.rocketShip.coresFound}/3 collected!`);
      } else {
        wb.rocketShip.ready = true;
        state.objectiveText = 'Return to the Launchpad & Launch the Rocket [E]!';
        hooks.toast('All Hyper-Cores ready! Interact with the Rocket [E]!');
      }
    }
  };
}

// ============================================================================
// STAGE 7: Slime Citadel & Boss Finale (Fortress & King Gloop)
// ============================================================================
function buildStage7(wb, enemies, player, state, hooks) {
  state.spawnPos.set(0, 0.2, 12);
  state.spawnYaw = Math.PI;

  // Approach Ramparts
  wb.addSkyDeck(0, 0, 8, 7.5, 7.5, 0, 0x475569, 0x312e81);
  wb.addProp('tower', -5.8, 0, 12.5, 2.0, 0.2, 1.8);
  wb.addProp('tower', 5.8, 0, 12.5, 2.0, -0.2, 1.8);
  enemies.spawnGoblin(-2.5, 0, 4, 2.5);
  enemies.spawnGoblin(2.5, 0, 4, 2.5);

  // Fortress Bridge + Gate Switch
  wb.addWoodenBridge(0, 0, -2.5, 2.2, Math.PI / 2);
  wb.addSkyDeck(0, 0, -12, 8.5, 7.2, 0, 0x64748b, 0x312e81);
  wb.addCheckpointShrine(0, 0, -11, 1.25, 0);
  wb.addChest(-5.8, 0, -11, 1.2, 10);
  wb.addHeart(5.8, 0, -11);

  const bossGate = wb.addEnergyGate(0, 0, -17.5, 7.0, 4.2, 0, 0xe879f9);
  wb.addSwitch(0, 0, -7.8, () => {
    wb.openGate(bossGate);
    state.objectiveText = 'Enter the Citadel Arena & defeat King Gloop!';
    hooks.toast('Citadel Gate unsealed! Prepare for King Gloop!');
  }, 0xe879f9);

  // Grand Circular Citadel Boss Arena
  const arenaCenter = new THREE.Vector3(0, 0, -37);
  wb.addFloatingIsland(0, 0, -37, 18.5, 11, 0x6d28d9, 0x1e1b4b);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + 0.5;
    wb.addProp('tower', Math.cos(a) * 16.5, 0, -37 + Math.sin(a) * 16.5, 1.9, -a, 1.8);
  }
  wb.addJumpPad(-12, 0, -37, 1.0, 16);
  wb.addJumpPad(12, 0, -37, 1.0, 16);

  enemies.spawnSlimeKing(0, 0, -42, arenaCenter, 18);

  // Final Sky-Heart Core spawns at arena center when King Gloop is defeated!
  wb.addSkyShard(0, 0, -37, false);

  state.objectiveText = 'Fight up the Ramparts & hit the Citadel Switch!';
  state.onEnemyDefeated = (e) => {
    if (e.kind === 'boss') {
      state.shardUnlocked = true;
      wb.skyShard.unlocked = true;
      wb.skyShard.grp.visible = true;
      state.objectiveText = 'Claim the Final Sky-Heart Core to restore the Islands!';
      hooks.toast('King Gloop defeated! Claim the Sky-Heart Core!');
    }
  };
}
