// Infinite seamless tiled meadow renderer + deterministic chunked trees/bushes/rocks + Y-Sort support.

function hash2D(ix, iy) {
  let n = Math.imul(ix, 374761393) + Math.imul(iy, 668265263);
  n = (n ^ (n >>> 13)) * 1274126177;
  return ((n ^ (n >>> 16)) >>> 0) / 4294967295;
}

export class WorldRenderer {
  constructor(lib) {
    this.lib = lib;
    this.tileSize = 680;
    this.cellSize = 360;
    this.chunkCache = new Map();
  }

  _getCellProps(cx, cy) {
    const key = `${cx},${cy}`;
    if (this.chunkCache.has(key)) return this.chunkCache.get(key);

    const props = [];
    // Keep spawn area (0,0) clear in center so heroes start clean, while placing iconic trees nearby
    const distFromOrigin = Math.hypot(cx * this.cellSize, cy * this.cellSize);

    const r = hash2D(cx, cy);
    const ox = (hash2D(cx + 17, cy - 31) - 0.5) * this.cellSize * 0.68;
    const oy = (hash2D(cx - 29, cy + 41) - 0.5) * this.cellSize * 0.68;
    const wx = cx * this.cellSize + ox;
    const wy = cy * this.cellSize + oy;

    if (Math.hypot(wx, wy) > 195) {
      if (r < 0.36) {
        const scale = 0.88 + hash2D(cx + 3, cy + 7) * 0.34;
        props.push({
          kind: "tree_oak",
          x: wx,
          y: wy,
          displaySize: 270 * scale,
          collideRadius: 24 * scale,
          footRatio: 0.9,
        });
      } else if (r < 0.64) {
        const scale = 0.8 + hash2D(cx + 9, cy + 11) * 0.35;
        props.push({
          kind: "bush",
          x: wx,
          y: wy,
          displaySize: 96 * scale,
          collideRadius: 0,
          footRatio: 0.86,
        });
      } else if (r < 0.82 && distFromOrigin > 180) {
        const scale = 0.8 + hash2D(cx + 13, cy + 19) * 0.35;
        props.push({
          kind: "rock",
          x: wx,
          y: wy,
          displaySize: 88 * scale,
          collideRadius: 20 * scale,
          footRatio: 0.84,
        });
      }
    }

    this.chunkCache.set(key, props);
    return props;
  }

  getVisibleProps(camX, camY, viewW, viewH) {
    const pad = 260;
    const minCx = Math.floor((camX - viewW * 0.5 - pad) / this.cellSize);
    const maxCx = Math.floor((camX + viewW * 0.5 + pad) / this.cellSize);
    const minCy = Math.floor((camY - viewH * 0.5 - pad) / this.cellSize);
    const maxCy = Math.floor((camY + viewH * 0.5 + pad) / this.cellSize);

    const out = [];
    for (let cy = minCy; cy <= maxCy; cy++) {
      for (let cx = minCx; cx <= maxCx; cx++) {
        const list = this._getCellProps(cx, cy);
        for (const p of list) out.push(p);
      }
    }
    return out;
  }

  resolveCollision(entity, radius = 16) {
    const cx = Math.round(entity.x / this.cellSize);
    const cy = Math.round(entity.y / this.cellSize);
    for (let dy = -1; dy <= 1; dy++) {
      for (let dx = -1; dx <= 1; dx++) {
        for (const p of this._getCellProps(cx + dx, cy + dy)) {
          if (p.collideRadius <= 0) continue;
          const vx = entity.x - p.x;
          const vy = entity.y - p.y;
          const minD = p.collideRadius + radius;
          const dist = Math.hypot(vx, vy);
          if (dist > 0.001 && dist < minD) {
            const push = minD - dist;
            entity.x += (vx / dist) * push;
            entity.y += (vy / dist) * push;
          }
        }
      }
    }
  }

  drawGround(ctx, camX, camY, viewW, viewH) {
    const meta = this.lib.getWorldMeta("ground_tile");
    const img = meta ? this.lib.getImage(meta.src) : null;
    if (!img) {
      ctx.fillStyle = "#6fa442";
      ctx.fillRect(camX - viewW * 0.5, camY - viewH * 0.5, viewW, viewH);
      return;
    }

    const ts = this.tileSize;
    const startX = Math.floor((camX - viewW * 0.5) / ts) * ts;
    const endX = camX + viewW * 0.5 + ts;
    const startY = Math.floor((camY - viewH * 0.5) / ts) * ts;
    const endY = camY + viewH * 0.5 + ts;

    for (let y = startY; y < endY; y += ts) {
      for (let x = startX; x < endX; x += ts) {
        ctx.drawImage(img, x, y, ts + 1, ts + 1);
      }
    }
  }

  drawProp(ctx, prop) {
    const meta = this.lib.getWorldMeta(prop.kind);
    const img = meta ? this.lib.getImage(meta.src) : null;
    if (!img) return;
    const footRatio = meta.footY || prop.footRatio || 0.88;
    const size = prop.displaySize;

    // Ground soft shadow
    ctx.save();
    ctx.fillStyle = "rgba(18, 28, 12, 0.21)";
    ctx.beginPath();
    ctx.ellipse(
      prop.x,
      prop.y + 4,
      size * (prop.kind === "tree_oak" ? 0.26 : 0.32),
      size * 0.095,
      0,
      0,
      Math.PI * 2
    );
    ctx.fill();

    ctx.drawImage(
      img,
      prop.x - size * 0.5,
      prop.y - size * footRatio,
      size,
      size
    );
    ctx.restore();
  }
}
