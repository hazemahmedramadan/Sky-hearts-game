import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';

export const ASSET_MANIFEST = {
  hero: './models/chibi-knight-variant.gltf',
  heroBot: './models/hero-bot-variant.gltf',
  broadsword: './models/hero-broadsword-variant.gltf',
  goblin: './models/goblin-imp-variant.gltf',
  beetle: './models/spiky-beetle-variant.gltf',
  slimeKing: './models/slime-king-variant.gltf',
  shrine: './models/crystal-shrine-variant.gltf',
  cottage: './models/cozy-cottage-variant.gltf',
  windmill: './models/windmill-variant.gltf',
  tower: './models/castle-tower-variant.gltf',
  trees: './models/cartoon-trees-variant.gltf',
  boulders: './models/cliff-boulders-variant.gltf',
  skyIsland: './models/sky-island-variant.gltf',
  bridge: './models/wooden-bridge-variant.gltf',
  jumpPad: './models/jump-platform-variant.gltf',
  chest: './models/loot-chest-variant.gltf',
  boat: './models/pirate-boat-variant.gltf',
  kart: './models/pocket-kart-variant.gltf',
  rocket: './models/rocket-ship-variant.gltf',
};

/**
 * Loads and caches all GLTF models with automatic material cloning and
 * procedural primitive fallbacks so missing or broken files never block gameplay.
 */
export class AssetLibrary {
  constructor() {
    this.loader = new GLTFLoader();
    this.cache = new Map();
    this.failedKeys = new Set();
  }

  async preloadAll(onProgress) {
    const entries = Object.entries(ASSET_MANIFEST);
    let loaded = 0;
    await Promise.all(
      entries.map(async ([key, url]) => {
        try {
          const gltf = await this.loader.loadAsync(url);
          this._prepareTemplate(gltf.scene);
          this.cache.set(key, gltf.scene);
        } catch (err) {
          console.warn(`[Assets] Fallback primitive used for "${key}" (${url}):`, err?.message || err);
          this.failedKeys.add(key);
          this.cache.set(key, this._createFallback(key));
        } finally {
          loaded++;
          if (onProgress) onProgress(loaded / entries.length, key);
        }
      })
    );
  }

  _prepareTemplate(root) {
    root.traverse((obj) => {
      if (obj.isMesh) {
        const isOutline = Boolean(obj.userData?.isOutline) || obj.name.endsWith('_Outline');
        obj.castShadow = !isOutline;
        obj.receiveShadow = !isOutline;
      }
    });
  }

  /**
   * Returns an independent clone with cloned materials (safe for hit flashes/tints)
   * and an extracted rig map of animatable sub-nodes by `animRole` and node name.
   */
  instantiate(key, scale = 1) {
    const template = this.cache.get(key) || this._createFallback(key);
    const clone = template.clone(true);
    clone.scale.setScalar(scale);

    const rig = {
      root: clone,
      roles: {},
      byName: {},
      materials: [],
    };

    clone.traverse((obj) => {
      if (obj.name) {
        rig.byName[obj.name] = obj;
      }
      const role = obj.userData?.animRole;
      if (role) {
        if (!rig.roles[role]) rig.roles[role] = [];
        rig.roles[role].push(obj);
      }
      if (!obj.userData.restPos) {
        obj.userData.restPos = obj.position.clone();
        obj.userData.restRot = obj.rotation.clone();
        obj.userData.restScale = obj.scale.clone();
      }
      if (obj.isMesh && obj.material) {
        if (Array.isArray(obj.material)) {
          obj.material = obj.material.map((m) => m.clone());
          rig.materials.push(...obj.material);
        } else {
          obj.material = obj.material.clone();
          rig.materials.push(obj.material);
        }
        if (obj.material.emissive) {
          obj.userData.baseEmissive = obj.material.emissive.clone();
          obj.userData.baseEmissiveIntensity = obj.material.emissiveIntensity ?? 1;
        }
      }
    });

    return rig;
  }

  flashRig(rig, colorHex = 0xffffff, strength = 0.85) {
    if (!rig) return;
    for (const mat of rig.materials) {
      if (mat.emissive) {
        mat.emissive.setHex(colorHex);
        mat.emissiveIntensity = strength;
      }
    }
  }

  clearFlash(rig) {
    if (!rig) return;
    rig.root.traverse((obj) => {
      if (obj.isMesh && obj.material && !Array.isArray(obj.material)) {
        if (obj.material.emissive && obj.userData.baseEmissive) {
          obj.material.emissive.copy(obj.userData.baseEmissive);
          obj.material.emissiveIntensity = obj.userData.baseEmissiveIntensity ?? 1;
        }
      }
    });
  }

  _createFallback(key) {
    const group = new THREE.Group();
    const colorMap = {
      hero: 0x3b82f6,
      heroBot: 0x38bdf8,
      goblin: 0x22c55e,
      beetle: 0x6366f1,
      slimeKing: 0xec4899,
      shrine: 0x38bdf8,
      cottage: 0xf59e0b,
      windmill: 0xef4444,
      tower: 0x64748b,
      trees: 0x16a34a,
      boulders: 0x475569,
      skyIsland: 0x22c55e,
      bridge: 0x92400e,
      jumpPad: 0xfbbf24,
      chest: 0xd97706,
      boat: 0x78350f,
      kart: 0xef4444,
      rocket: 0xe2e8f0,
      broadsword: 0x38bdf8,
    };
    const mat = new THREE.MeshStandardMaterial({
      color: colorMap[key] || 0x94a3b8,
      roughness: 0.6,
    });
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(1, 1.4, 1), mat);
    mesh.position.y = 0.7;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    group.add(mesh);
    return group;
  }
}
