/**
 * Analytical collision & walkable-surface system.
 * Keeps character feet grounded, carries the player on moving platforms,
 * aligns bridges/ramps cleanly, and prevents snagging on solid scenery.
 */
export class CollisionWorld {
  constructor() {
    this.surfaces = [];
    this.obstacles = [];
    this.jumpPads = [];
    this.voidY = -12;
  }

  clear() {
    this.surfaces.length = 0;
    this.obstacles.length = 0;
    this.jumpPads.length = 0;
    this.voidY = -12;
  }

  addCylinderSurface(x, z, radius, topY, minY = topY - 4) {
    this.surfaces.push({ type: 'cylinder', x, z, radius, topY, minY });
  }

  addBoxSurface(x, z, halfW, halfD, topY, rotY = 0, minY = topY - 4) {
    this.surfaces.push({ type: 'box', x, z, halfW, halfD, rotY, topY, minY });
  }

  /**
   * Matches wooden-bridge-variant.gltf geometry:
   * Local X spans [-1.47*s, +1.47*s], width Z [-0.56*s, +0.56*s],
   * bank top ~0.34*s, center plank top ~0.68*s.
   */
  addArchBridgeSurface(x, z, baseY, scale = 1, rotY = 0) {
    this.surfaces.push({
      type: 'archBridge',
      x,
      z,
      halfLen: 1.52 * scale,
      halfW: 0.62 * scale,
      rotY,
      baseY,
      scale,
    });
  }

  addRampSurface(x, z, halfLen, halfW, startY, endY, rotY = 0) {
    this.surfaces.push({
      type: 'ramp',
      x,
      z,
      halfLen,
      halfW,
      startY,
      endY,
      rotY,
    });
  }

  addMovingSurface(surface) {
    surface.type = 'moving';
    surface.dx = 0;
    surface.dy = 0;
    surface.dz = 0;
    this.surfaces.push(surface);
    return surface;
  }

  addCylinderObstacle(x, z, radius, minY = -10, maxY = 20, id = null) {
    const obs = { type: 'cylinder', x, z, radius, minY, maxY, id, active: true };
    this.obstacles.push(obs);
    return obs;
  }

  addBoxObstacle(x, z, halfW, halfD, rotY = 0, minY = -10, maxY = 20, id = null) {
    const obs = { type: 'box', x, z, halfW, halfD, rotY, minY, maxY, id, active: true };
    this.obstacles.push(obs);
    return obs;
  }

  addJumpPad(pad) {
    this.jumpPads.push(pad);
  }

  /**
   * Returns highest walkable surface Y at (x, z) that is <= footY + stepUpMax.
   */
  sampleGround(x, z, footY, stepUpMax = 0.75) {
    let bestY = -Infinity;
    let bestSurface = null;

    for (const s of this.surfaces) {
      let topY = -Infinity;
      if (s.type === 'cylinder' || s.type === 'moving') {
        const dx = x - s.x;
        const dz = z - s.z;
        if (dx * dx + dz * dz <= s.radius * s.radius) {
          topY = s.topY;
        }
      } else if (s.type === 'box') {
        const lx = this._localX(x - s.x, z - s.z, s.rotY);
        const lz = this._localZ(x - s.x, z - s.z, s.rotY);
        if (Math.abs(lx) <= s.halfW && Math.abs(lz) <= s.halfD) {
          topY = s.topY;
        }
      } else if (s.type === 'archBridge') {
        const lx = this._localX(x - s.x, z - s.z, s.rotY);
        const lz = this._localZ(x - s.x, z - s.z, s.rotY);
        if (Math.abs(lx) <= s.halfLen && Math.abs(lz) <= s.halfW) {
          const archSpan = 1.15 * s.scale;
          const t = Math.min(1, Math.abs(lx) / archSpan);
          const arch = (1 - t * t) * (0.34 * s.scale);
          topY = s.baseY + 0.34 * s.scale + arch;
        }
      } else if (s.type === 'ramp') {
        const lx = this._localX(x - s.x, z - s.z, s.rotY);
        const lz = this._localZ(x - s.x, z - s.z, s.rotY);
        if (Math.abs(lx) <= s.halfLen && Math.abs(lz) <= s.halfW) {
          const u = (lx + s.halfLen) / (2 * s.halfLen);
          topY = s.startY + (s.endY - s.startY) * u;
        }
      }

      if (topY > -Infinity && topY <= footY + stepUpMax && topY > bestY) {
        bestY = topY;
        bestSurface = s;
      }
    }

    return { y: bestY, surface: bestSurface };
  }

  /**
   * Pushes a circle entity (x, z, radius) out of active solid obstacles
   * overlapping its vertical span [y, y + height].
   */
  resolveHorizontal(pos, radius, height = 1.6) {
    for (const obs of this.obstacles) {
      if (!obs.active) continue;
      if (pos.y + height <= obs.minY || pos.y >= obs.maxY - 0.15) continue;

      if (obs.type === 'cylinder') {
        const dx = pos.x - obs.x;
        const dz = pos.z - obs.z;
        const minDist = radius + obs.radius;
        const dSq = dx * dx + dz * dz;
        if (dSq < minDist * minDist) {
          const d = Math.sqrt(dSq) || 0.0001;
          const push = minDist - d;
          pos.x += (dx / d) * push;
          pos.z += (dz / d) * push;
        }
      } else if (obs.type === 'box') {
        const dx = pos.x - obs.x;
        const dz = pos.z - obs.z;
        const cos = Math.cos(obs.rotY);
        const sin = Math.sin(obs.rotY);
        const lx = dx * cos - dz * sin;
        const lz = dx * sin + dz * cos;

        const cx = Math.max(-obs.halfW, Math.min(obs.halfW, lx));
        const cz = Math.max(-obs.halfD, Math.min(obs.halfD, lz));
        const ox = lx - cx;
        const oz = lz - cz;
        const dSq = ox * ox + oz * oz;

        if (dSq < radius * radius) {
          let pushX = 0;
          let pushZ = 0;
          if (dSq > 1e-6) {
            const d = Math.sqrt(dSq);
            const push = radius - d;
            pushX = (ox / d) * push;
            pushZ = (oz / d) * push;
          } else {
            const penX = obs.halfW - Math.abs(lx) + radius;
            const penZ = obs.halfD - Math.abs(lz) + radius;
            if (penX < penZ) {
              pushX = lx >= 0 ? penX : -penX;
            } else {
              pushZ = lz >= 0 ? penZ : -penZ;
            }
          }
          // Rotate local push back to world space
          pos.x += pushX * cos + pushZ * sin;
          pos.z += -pushX * sin + pushZ * cos;
        }
      }
    }
  }

  /**
   * Checks if a point (e.g. camera) is inside any solid tall obstacle and returns
   * a safe pulled-in factor [0..1] if obstructed.
   */
  isPointInsideObstacle(x, y, z, pad = 0.35) {
    for (const obs of this.obstacles) {
      if (!obs.active) continue;
      if (y < obs.minY || y > obs.maxY) continue;
      if (obs.type === 'cylinder') {
        const dx = x - obs.x;
        const dz = z - obs.z;
        if (dx * dx + dz * dz < (obs.radius + pad) * (obs.radius + pad)) return true;
      } else if (obs.type === 'box') {
        const lx = this._localX(x - obs.x, z - obs.z, obs.rotY);
        const lz = this._localZ(x - obs.x, z - obs.z, obs.rotY);
        if (Math.abs(lx) < obs.halfW + pad && Math.abs(lz) < obs.halfD + pad) return true;
      }
    }
    return false;
  }

  _localX(dx, dz, rotY) {
    return dx * Math.cos(rotY) - dz * Math.sin(rotY);
  }

  _localZ(dx, dz, rotY) {
    return dx * Math.sin(rotY) + dz * Math.cos(rotY);
  }
}
