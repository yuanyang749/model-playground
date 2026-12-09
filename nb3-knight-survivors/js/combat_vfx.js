// Canvas 2D high-impact RPG combat VFX & floating damage numbers.

export class CombatVFX {
  constructor() {
    this.lightnings = [];
    this.pillars = [];
    this.circles = [];
    this.meteors = [];
    this.slashes = [];
    this.projectiles = [];
    this.particles = [];
    this.numbers = [];
    this.banners = [];
  }

  spawnChainLightning(points, color = "#4de8ff") {
    if (!points || points.length < 2) return;
    // Pre-generate jagged segments so they crackle cleanly
    const segments = [];
    for (let i = 0; i < points.length - 1; i++) {
      const a = points[i];
      const b = points[i + 1];
      const steps = 6;
      const pts = [{ x: a.x, y: a.y }];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const len = Math.hypot(dx, dy) || 1;
      const nx = -dy / len;
      const ny = dx / len;
      for (let s = 1; s < steps; s++) {
        const t = s / steps;
        const jitter = (Math.random() - 0.5) * Math.min(34, len * 0.25);
        pts.push({
          x: a.x + dx * t + nx * jitter,
          y: a.y + dy * t + ny * jitter,
        });
      }
      pts.push({ x: b.x, y: b.y });
      segments.push(pts);
    }
    this.lightnings.push({ segments, points, color, life: 0.26, maxLife: 0.26 });
    for (const p of points) {
      this.spawnHitSparks(p.x, p.y, color, 6);
    }
  }

  spawnHolyPillar(x, y, width = 38, color = "#ffe77a", duration = 0.55) {
    this.pillars.push({ x, y, width, color, life: duration, maxLife: duration });
    this.spawnHitSparks(x, y, "#fff5b8", 8);
  }

  spawnMagicCircle(owner, radius = 92, color = "#37e89b", mode = "heal", duration = 3.2) {
    this.circles.push({
      owner,
      x: owner ? owner.x : 0,
      y: owner ? owner.y : 0,
      radius,
      color,
      mode,
      rot: Math.random() * Math.PI * 2,
      life: duration,
      maxLife: duration,
    });
  }

  spawnMeteor(targetX, targetY, radius = 78, onImpact = null) {
    const startX = targetX - 180 + (Math.random() - 0.5) * 70;
    const startY = targetY - 460;
    this.meteors.push({
      startX,
      startY,
      targetX,
      targetY,
      x: startX,
      y: startY,
      radius,
      t: 0,
      duration: 0.38 + Math.random() * 0.12,
      onImpact,
      impacted: false,
    });
  }

  spawnSlashArc(x, y, angle, radius = 78, color = "#54f0ff") {
    this.slashes.push({
      x,
      y,
      angle,
      radius,
      color,
      life: 0.24,
      maxLife: 0.24,
      kind: "crescent",
    });
  }

  spawnCrossSlash(x, y, color = "#d26bff") {
    this.slashes.push({
      x,
      y,
      angle: Math.random() * 0.6,
      radius: 48,
      color,
      life: 0.22,
      maxLife: 0.22,
      kind: "cross",
    });
  }

  spawnBoomerangBlade(x, y, vx, vy, color = "#ffd94a", onHit = null) {
    this.projectiles.push({
      x,
      y,
      vx,
      vy,
      rot: 0,
      color,
      life: 0.85,
      maxLife: 0.85,
      hitIds: new Set(),
      onHit,
    });
  }

  spawnHitSparks(x, y, color = "#ffd447", count = 7) {
    for (let i = 0; i < count; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = 65 + Math.random() * 145;
      this.particles.push({
        x,
        y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 20,
        size: 2.2 + Math.random() * 2.8,
        color,
        life: 0.25 + Math.random() * 0.22,
        maxLife: 0.45,
      });
    }
  }

  spawnFootDust(x, y, isHeavy = false) {
    const count = isHeavy ? 4 : 2;
    for (let i = 0; i < count; i++) {
      this.particles.push({
        x: x + (Math.random() - 0.5) * (isHeavy ? 22 : 12),
        y: y + (Math.random() - 0.5) * 6,
        vx: (Math.random() - 0.5) * (isHeavy ? 48 : 28),
        vy: -14 - Math.random() * (isHeavy ? 26 : 16),
        size: (isHeavy ? 4.2 : 2.6) + Math.random() * 2.0,
        color: isHeavy ? "rgba(214, 194, 152, 0.72)" : "rgba(222, 208, 174, 0.55)",
        life: isHeavy ? 0.34 : 0.24,
        maxLife: isHeavy ? 0.34 : 0.24,
      });
    }
    if (isHeavy) {
      this.slashes.push({
        x,
        y: y + 1,
        angle: 0,
        radius: 26,
        color: "rgba(218, 198, 156, 0.45)",
        life: 0.22,
        maxLife: 0.22,
        kind: "ring",
      });
    }
  }

  spawnDamageNumber(x, y, amount, kind = "normal") {
    const label =
      kind === "heal"
        ? `+${Math.round(amount)}`
        : kind === "crit"
        ? `${Math.round(amount)}!`
        : `${Math.round(amount)}`;
    this.numbers.push({
      x: x + (Math.random() - 0.5) * 22,
      y: y - 34 + (Math.random() - 0.5) * 10,
      vy: kind === "crit" ? -56 : -44,
      label,
      kind,
      life: kind === "crit" ? 0.85 : 0.68,
      maxLife: kind === "crit" ? 0.85 : 0.68,
    });
  }

  spawnLevelUpBanner(x, y, level) {
    this.spawnHolyPillar(x, y, 54, "#ffe666", 0.95);
    this.banners.push({
      x,
      y: y - 76,
      text: `LEVEL UP! Lv.${level}`,
      life: 1.45,
      maxLife: 1.45,
    });
  }

  update(dt, enemies = []) {
    for (let i = this.lightnings.length - 1; i >= 0; i--) {
      this.lightnings[i].life -= dt;
      if (this.lightnings[i].life <= 0) this.lightnings.splice(i, 1);
    }

    for (let i = this.pillars.length - 1; i >= 0; i--) {
      this.pillars[i].life -= dt;
      if (this.pillars[i].life <= 0) this.pillars.splice(i, 1);
    }

    for (let i = this.circles.length - 1; i >= 0; i--) {
      const c = this.circles[i];
      c.life -= dt;
      c.rot += dt * 1.45;
      if (c.owner && !c.owner.dead) {
        c.x = c.owner.x;
        c.y = c.owner.y;
      }
      if (c.life <= 0) this.circles.splice(i, 1);
    }

    for (let i = this.meteors.length - 1; i >= 0; i--) {
      const m = this.meteors[i];
      m.t += dt;
      const p = Math.min(1, m.t / m.duration);
      m.x = m.startX + (m.targetX - m.startX) * p;
      m.y = m.startY + (m.targetY - m.startY) * p;
      if (Math.random() < 0.7) {
        this.particles.push({
          x: m.x + (Math.random() - 0.5) * 10,
          y: m.y + (Math.random() - 0.5) * 10,
          vx: -25 + (Math.random() - 0.5) * 30,
          vy: -40 - Math.random() * 30,
          size: 3 + Math.random() * 3,
          color: Math.random() < 0.5 ? "#ff7729" : "#ffd147",
          life: 0.22,
          maxLife: 0.22,
        });
      }
      if (p >= 1 && !m.impacted) {
        m.impacted = true;
        this.spawnHitSparks(m.targetX, m.targetY, "#ff8c2e", 14);
        this.slashes.push({
          x: m.targetX,
          y: m.targetY,
          angle: 0,
          radius: m.radius,
          color: "#ff7f32",
          life: 0.28,
          maxLife: 0.28,
          kind: "ring",
        });
        if (m.onImpact) m.onImpact(m.targetX, m.targetY, m.radius);
        this.meteors.splice(i, 1);
      }
    }

    for (let i = this.slashes.length - 1; i >= 0; i--) {
      this.slashes[i].life -= dt;
      if (this.slashes[i].life <= 0) this.slashes.splice(i, 1);
    }

    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const pr = this.projectiles[i];
      pr.life -= dt;
      pr.x += pr.vx * dt;
      pr.y += pr.vy * dt;
      pr.rot += dt * 18;
      if (pr.onHit) {
        for (const e of enemies) {
          if (e.dead || pr.hitIds.has(e.uid)) continue;
          if (Math.hypot(e.x - pr.x, e.y - pr.y) < 34) {
            pr.hitIds.add(e.uid);
            pr.onHit(e);
          }
        }
      }
      if (pr.life <= 0) this.projectiles.splice(i, 1);
    }

    for (let i = this.particles.length - 1; i >= 0; i--) {
      const pt = this.particles[i];
      pt.life -= dt;
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      pt.vy += 120 * dt;
      if (pt.life <= 0) this.particles.splice(i, 1);
    }

    for (let i = this.numbers.length - 1; i >= 0; i--) {
      const n = this.numbers[i];
      n.life -= dt;
      n.y += n.vy * dt;
      n.vy *= 0.94;
      if (n.life <= 0) this.numbers.splice(i, 1);
    }

    for (let i = this.banners.length - 1; i >= 0; i--) {
      const b = this.banners[i];
      b.life -= dt;
      b.y -= 16 * dt;
      if (b.life <= 0) this.banners.splice(i, 1);
    }
  }

  // Drawn under characters on ground plane
  drawGroundCircles(ctx) {
    for (const c of this.circles) {
      const alpha = Math.min(1, c.life / 0.45) * Math.min(1, (c.maxLife - c.life) * 4 + 0.2);
      ctx.save();
      ctx.translate(c.x, c.y);
      ctx.scale(1, 0.52); // 2.5D top-down perspective
      ctx.globalAlpha = 0.55 * alpha;

      // Soft aura fill
      const grad = ctx.createRadialGradient(0, 0, c.radius * 0.15, 0, 0, c.radius);
      grad.addColorStop(0, "rgba(255,255,255,0.03)");
      grad.addColorStop(0.75, c.color + "33");
      grad.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(0, 0, c.radius, 0, Math.PI * 2);
      ctx.fill();

      ctx.rotate(c.rot);
      ctx.strokeStyle = c.color;
      ctx.lineWidth = 2.6;
      ctx.globalAlpha = 0.85 * alpha;
      ctx.beginPath();
      ctx.arc(0, 0, c.radius, 0, Math.PI * 2);
      ctx.stroke();

      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(0, 0, c.radius * 0.82, 0, Math.PI * 2);
      ctx.stroke();

      // Hexagram star
      for (let s = 0; s < 2; s++) {
        ctx.beginPath();
        for (let v = 0; v < 3; v++) {
          const ang = (v * Math.PI * 2) / 3 + (s * Math.PI) / 3;
          const px = Math.cos(ang) * c.radius * 0.82;
          const py = Math.sin(ang) * c.radius * 0.82;
          if (v === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.closePath();
        ctx.stroke();
      }
      ctx.restore();
    }

    // Meteor target telegraphs on ground
    for (const m of this.meteors) {
      const p = Math.min(1, m.t / m.duration);
      ctx.save();
      ctx.translate(m.targetX, m.targetY);
      ctx.scale(1, 0.52);
      ctx.strokeStyle = "#ff6838";
      ctx.lineWidth = 2;
      ctx.globalAlpha = 0.35 + p * 0.45;
      ctx.beginPath();
      ctx.arc(0, 0, m.radius, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = "rgba(255, 92, 34, 0.2)";
      ctx.beginPath();
      ctx.arc(0, 0, m.radius * p, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  // Drawn above entities
  drawOverlayVFX(ctx, viewTopWorldY) {
    // 1. Slashes & rings
    for (const s of this.slashes) {
      const p = 1 - s.life / s.maxLife;
      const alpha = 1 - p;
      ctx.save();
      ctx.translate(s.x, s.y);
      ctx.globalCompositeOperation = "lighter";
      ctx.globalAlpha = alpha;

      if (s.kind === "crescent") {
        ctx.rotate(s.angle);
        ctx.strokeStyle = s.color;
        ctx.lineWidth = 10 * (1 - p * 0.6);
        ctx.lineCap = "round";
        ctx.beginPath();
        ctx.arc(0, 0, s.radius * (0.75 + p * 0.35), -0.95, 0.95);
        ctx.stroke();
        ctx.strokeStyle = "#ffffff";
        ctx.lineWidth = 3.5 * (1 - p * 0.5);
        ctx.beginPath();
        ctx.arc(0, 0, s.radius * (0.77 + p * 0.35), -0.82, 0.82);
        ctx.stroke();
      } else if (s.kind === "cross") {
        ctx.rotate(s.angle);
        ctx.strokeStyle = s.color;
        ctx.lineWidth = 5 * alpha;
        ctx.beginPath();
        ctx.moveTo(-s.radius, -s.radius * 0.6);
        ctx.lineTo(s.radius, s.radius * 0.6);
        ctx.moveTo(-s.radius, s.radius * 0.6);
        ctx.lineTo(s.radius, -s.radius * 0.6);
        ctx.stroke();
      } else if (s.kind === "ring") {
        ctx.scale(1, 0.52);
        ctx.strokeStyle = s.color;
        ctx.lineWidth = 6 * alpha;
        ctx.beginPath();
        ctx.arc(0, 0, s.radius * (0.4 + p * 0.8), 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.restore();
    }

    // 2. Boomerang crescent blades
    for (const pr of this.projectiles) {
      ctx.save();
      ctx.translate(pr.x, pr.y);
      ctx.rotate(pr.rot);
      ctx.fillStyle = pr.color;
      ctx.shadowColor = pr.color;
      ctx.shadowBlur = 10;
      ctx.beginPath();
      ctx.arc(0, 0, 14, -1.1, 1.1);
      ctx.arc(-4, 0, 11, 1.1, -1.1, true);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    // 3. Chain lightning arcs
    for (const l of this.lightnings) {
      const alpha = l.life / l.maxLife;
      ctx.save();
      ctx.globalCompositeOperation = "lighter";
      for (const pts of l.segments) {
        ctx.strokeStyle = l.color;
        ctx.globalAlpha = alpha * 0.75;
        ctx.lineWidth = 7;
        ctx.lineJoin = "round";
        ctx.beginPath();
        pts.forEach((pt, idx) => (idx === 0 ? ctx.moveTo(pt.x, pt.y) : ctx.lineTo(pt.x, pt.y)));
        ctx.stroke();

        ctx.strokeStyle = "#ffffff";
        ctx.globalAlpha = alpha;
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        pts.forEach((pt, idx) => (idx === 0 ? ctx.moveTo(pt.x, pt.y) : ctx.lineTo(pt.x, pt.y)));
        ctx.stroke();
      }
      ctx.restore();
    }

    // 4. Falling meteors
    for (const m of this.meteors) {
      ctx.save();
      ctx.globalCompositeOperation = "lighter";
      const ang = Math.atan2(m.targetY - m.startY, m.targetX - m.startX);
      ctx.translate(m.x, m.y);
      ctx.rotate(ang);
      const grad = ctx.createLinearGradient(-110, 0, 18, 0);
      grad.addColorStop(0, "rgba(255, 70, 20, 0)");
      grad.addColorStop(0.6, "rgba(255, 130, 35, 0.85)");
      grad.addColorStop(1, "rgba(255, 245, 180, 1)");
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(-110, 0);
      ctx.lineTo(0, -14);
      ctx.arc(0, 0, 14, -Math.PI / 2, Math.PI / 2);
      ctx.lineTo(0, 14);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    // 5. Holy Smite Pillars
    for (const p of this.pillars) {
      const alpha = Math.min(1, p.life / (p.maxLife * 0.45));
      const topY = viewTopWorldY - 40;
      const h = p.y - topY;
      ctx.save();
      ctx.globalCompositeOperation = "lighter";
      ctx.globalAlpha = alpha * 0.88;

      const grad = ctx.createLinearGradient(p.x - p.width, 0, p.x + p.width, 0);
      grad.addColorStop(0, "rgba(255, 240, 160, 0)");
      grad.addColorStop(0.28, p.color + "99");
      grad.addColorStop(0.5, "rgba(255, 255, 245, 0.95)");
      grad.addColorStop(0.72, p.color + "99");
      grad.addColorStop(1, "rgba(255, 240, 160, 0)");
      ctx.fillStyle = grad;
      ctx.fillRect(p.x - p.width, topY, p.width * 2, h);

      // Ground impact ring
      ctx.translate(p.x, p.y);
      ctx.scale(1, 0.5);
      ctx.strokeStyle = "#fff6b0";
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(0, 0, p.width * (0.9 + (1 - alpha) * 0.5), 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // 6. Particles
    for (const pt of this.particles) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, pt.life / pt.maxLife);
      ctx.fillStyle = pt.color;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, pt.size, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // 7. Floating Combat Numbers
    ctx.save();
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    for (const n of this.numbers) {
      const t = 1 - n.life / n.maxLife;
      const pop = t < 0.16 ? 0.7 + (t / 0.16) * 0.55 : 1.05 - t * 0.15;
      const alpha = n.life < 0.22 ? n.life / 0.22 : 1;
      ctx.save();
      ctx.translate(n.x, n.y);
      ctx.scale(pop, pop);
      ctx.globalAlpha = alpha;
      let fontSize = 18;
      let fill = "#ffffff";
      if (n.kind === "crit") {
        fontSize = 24;
        fill = "#ffcb3d";
      } else if (n.kind === "arcane") {
        fontSize = 20;
        fill = "#b688ff";
      } else if (n.kind === "heal") {
        fontSize = 19;
        fill = "#5cff9d";
      }
      ctx.font = `900 ${fontSize}px "SF Pro Display", "PingFang SC", sans-serif`;
      ctx.lineWidth = 4.5;
      ctx.strokeStyle = "rgba(18, 12, 8, 0.92)";
      ctx.strokeText(n.label, 0, 0);
      ctx.fillStyle = fill;
      ctx.fillText(n.label, 0, 0);
      ctx.restore();
    }

    // 8. LEVEL UP banners
    for (const b of this.banners) {
      const alpha = b.life < 0.35 ? b.life / 0.35 : 1;
      ctx.save();
      ctx.translate(b.x, b.y);
      ctx.globalAlpha = alpha;
      ctx.font = `900 22px "SF Pro Display", sans-serif`;
      ctx.lineWidth = 5;
      ctx.strokeStyle = "#1a1204";
      ctx.strokeText(b.text, 0, 0);
      ctx.fillStyle = "#ffe64d";
      ctx.fillText(b.text, 0, 0);
      ctx.restore();
    }
    ctx.restore();
  }
}
