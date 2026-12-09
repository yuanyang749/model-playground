import { playTone } from "./gl_utils.js";

/**
 * Shared 8-frame (4x2) knight animation state machine + side-scroller physics.
 * Frame layout (2048x1024, 512x512 per cell):
 *   Row 0: F0 Run Contact A | F1 Run Passing A | F2 Run Contact B | F3 Run Passing B
 *   Row 1: F4 Idle A        | F5 Idle B        | F6 Jump Rise     | F7 Jump Fall
 */

export const SHEET_COLS = 4;
export const SHEET_ROWS = 2;
export const CELL_SIZE = 512;

const RUN_FRAMES = [0, 1, 2, 3];
const IDLE_FRAMES = [4, 5];

export function createHeroController({
  xMin = -0.88,
  xMax = 0.88,
  maxSpeed = 0.60,
  patrolSpeedRatio = 0.78,
  soundGain = 0.085,
} = {}) {
  const s = {
    x: -0.18,
    vx: 0,
    y: 0,
    vy: 0,
    facing: 1,
    grounded: true,
    coyoteTimer: 0,
    jumpBuffer: 0,

    // Squash & stretch spring
    squashX: 1,
    squashY: 1,
    tiltRad: 0,
    landPulse: 0,

    // Animation state
    animState: "idle", // idle | run | jump_rise | jump_fall
    frameIndex: 4,
    col: 0,
    row: 1,
    animTimer: 0,
    runStepIdx: 0,
    idleStepIdx: 0,
    runPhase: 0,
    breathPhase: 0,

    // Patrol AI (natural run + occasional hop + idle pause at ends)
    patrol: true,
    patrolDir: 1,
    patrolPauseTimer: 0,
    patrolJumpCooldown: 2.2,

    // Manual input
    keys: { left: false, right: false },

    // Dust particles in hero-local stage space (x in [-1, 1], y >= 0)
    particles: [],

    // Subtle lantern sway offset
    lanternDx: 0,
    lanternDy: 0,
  };

  function spawnDust(count, spreadVx = 0.22, upwardVy = 0.34, sizeBase = 1.0) {
    for (let i = 0; i < count; i++) {
      if (s.particles.length >= 28) s.particles.shift();
      const jitter = (Math.random() - 0.5) * 2;
      s.particles.push({
        x: s.x + jitter * 0.028 - s.facing * 0.015,
        y: Math.max(0, s.y) + Math.random() * 0.012,
        vx: -s.vx * 0.25 + jitter * spreadVx,
        vy: upwardVy * (0.45 + Math.random() * 0.75),
        life: 0,
        maxLife: 0.28 + Math.random() * 0.24,
        size: (0.75 + Math.random() * 0.65) * sizeBase,
      });
    }
  }

  function triggerJump() {
    s.jumpBuffer = 0.11;
  }

  function performJump() {
    s.vy = 2.08;
    s.grounded = false;
    s.coyoteTimer = 0;
    s.jumpBuffer = 0;
    s.squashX = 0.87;
    s.squashY = 1.13;
    spawnDust(5, 0.24, 0.30, 1.05);
    playTone({ freq: 240, endFreq: 520, duration: 0.12, type: "sine", gain: soundGain });
  }

  function setPatrol(on) {
    s.patrol = Boolean(on);
    if (s.patrol) {
      s.patrolPauseTimer = 0;
    }
  }

  function setKey(dir, pressed) {
    if (pressed) s.patrol = false;
    s.keys[dir] = Boolean(pressed);
  }

  function update(dt) {
    // 1. Horizontal input / natural patrol AI
    let moveDir = 0;
    if (s.keys.left) moveDir -= 1;
    if (s.keys.right) moveDir += 1;

    if (s.patrol && moveDir === 0) {
      if (s.patrolPauseTimer > 0) {
        s.patrolPauseTimer = Math.max(0, s.patrolPauseTimer - dt);
        moveDir = 0;
      } else {
        moveDir = s.patrolDir * patrolSpeedRatio;
        s.patrolJumpCooldown -= dt;
        // Occasional natural hop while crossing the center stone floor
        if (s.patrolJumpCooldown <= 0 && s.grounded && Math.abs(s.x) < 0.48) {
          triggerJump();
          s.patrolJumpCooldown = 3.0 + Math.random() * 2.1;
        }
        if (s.x > xMax - 0.08 && s.patrolDir > 0) {
          s.patrolDir = -1;
          s.patrolPauseTimer = 1.15;
          moveDir = 0;
        } else if (s.x < xMin + 0.08 && s.patrolDir < 0) {
          s.patrolDir = 1;
          s.patrolPauseTimer = 1.15;
          moveDir = 0;
        }
      }
    }

    const targetVx = moveDir * maxSpeed;
    const accel = s.grounded ? (Math.abs(targetVx) > 0.01 ? 11.5 : 10.5) : 6.8;
    s.vx += (targetVx - s.vx) * Math.min(1, dt * accel);
    if (Math.abs(s.vx) < 0.004 && moveDir === 0) s.vx = 0;

    s.x = Math.max(xMin, Math.min(xMax, s.x + s.vx * dt));
    if (Math.abs(s.vx) > 0.035) {
      s.facing = s.vx > 0 ? 1 : -1;
    }

    // 2. Vertical jump physics with coyote time + jump buffer + apex hang
    if (s.grounded) {
      s.coyoteTimer = 0.09;
    } else {
      s.coyoteTimer = Math.max(0, s.coyoteTimer - dt);
    }

    if (s.jumpBuffer > 0) {
      s.jumpBuffer = Math.max(0, s.jumpBuffer - dt);
      if (s.coyoteTimer > 0) {
        performJump();
      }
    }

    if (!s.grounded || s.vy !== 0) {
      let gravity = 5.9;
      if (Math.abs(s.vy) < 0.36) {
        gravity = 4.5; // gentle apex hang for fluid silhouette
      } else if (s.vy < 0) {
        gravity = 6.9; // snappy landing descent
      }
      s.vy -= gravity * dt;
      s.y += s.vy * dt;
      if (s.y <= 0) {
        const impact = Math.min(1, Math.abs(s.vy) / 2.2);
        s.y = 0;
        s.vy = 0;
        s.grounded = true;
        s.squashX = 1 + 0.14 * impact;
        s.squashY = 1 - 0.13 * impact;
        s.landPulse = 0.18;
        spawnDust(6, 0.30, 0.25, 1.1);
        playTone({ freq: 135, endFreq: 72, duration: 0.08, type: "triangle", gain: soundGain * 0.75 });
      }
    }

    // 3. Spring return for squash/stretch and run lean tilt
    const springK = Math.min(1, dt * 13);
    s.squashX += (1.0 - s.squashX) * springK;
    s.squashY += (1.0 - s.squashY) * springK;
    s.landPulse = Math.max(0, s.landPulse - dt);

    const speedRatio = Math.min(1, Math.abs(s.vx) / Math.max(0.01, maxSpeed));
    const targetTilt = s.grounded
      ? (s.vx / Math.max(0.01, maxSpeed)) * 0.055
      : (s.vx / Math.max(0.01, maxSpeed)) * 0.075 - Math.max(-1, Math.min(1, s.vy * 0.4)) * s.facing * 0.03;
    s.tiltRad += (targetTilt - s.tiltRad) * Math.min(1, dt * 10);

    // 4. Animation state machine (8-frame sheet)
    s.breathPhase += dt * 2.6;
    if (!s.grounded) {
      if (s.vy > 0.12) {
        s.animState = "jump_rise";
        s.frameIndex = 6;
      } else {
        s.animState = "jump_fall";
        s.frameIndex = 7;
      }
    } else if (Math.abs(s.vx) > 0.045) {
      if (s.animState !== "run") {
        s.animState = "run";
        s.animTimer = 0;
        // Start immediately on a dynamic stride frame so movement never feels delayed
        s.runStepIdx = 0;
      }
      const runFps = 6.2 + speedRatio * 4.6; // 6.2 -> 10.8 fps adaptive
      s.runPhase += dt * runFps * (Math.PI * 0.5);
      s.animTimer += dt * runFps;
      if (s.animTimer >= 1.0) {
        const adv = Math.floor(s.animTimer);
        s.animTimer -= adv;
        s.runStepIdx = (s.runStepIdx + adv) % RUN_FRAMES.length;
        // Emit subtle footstep dust on contact frames (F0 / F2)
        if ((s.runStepIdx === 0 || s.runStepIdx === 2) && speedRatio > 0.35) {
          spawnDust(2, 0.16, 0.16, 0.72);
        }
      }
      s.frameIndex = RUN_FRAMES[s.runStepIdx];
    } else {
      if (s.animState !== "idle") {
        s.animState = "idle";
        s.animTimer = 0;
        s.idleStepIdx = 0;
      }
      const idleFps = 1.9;
      s.animTimer += dt * idleFps;
      if (s.animTimer >= 1.0) {
        s.animTimer -= Math.floor(s.animTimer);
        s.idleStepIdx = (s.idleStepIdx + 1) % IDLE_FRAMES.length;
      }
      s.frameIndex = IDLE_FRAMES[s.idleStepIdx];
    }

    s.col = s.frameIndex % SHEET_COLS;
    s.row = Math.floor(s.frameIndex / SHEET_COLS);

    // 5. Dynamic lantern light anchor offset synchronized with frame pose
    if (s.animState === "run") {
      s.lanternDx = Math.cos(s.runPhase) * 0.007 * s.facing;
      s.lanternDy = Math.abs(Math.sin(s.runPhase)) * 0.011;
    } else if (s.animState === "jump_rise") {
      s.lanternDx = 0.006 * s.facing;
      s.lanternDy = 0.022;
    } else if (s.animState === "jump_fall") {
      s.lanternDx = 0.008 * s.facing;
      s.lanternDy = 0.012;
    } else {
      s.lanternDx = 0;
      s.lanternDy = Math.sin(s.breathPhase) * 0.005;
    }

    // 6. Update dust particles
    for (let i = s.particles.length - 1; i >= 0; i--) {
      const p = s.particles[i];
      p.life += dt;
      if (p.life >= p.maxLife) {
        s.particles.splice(i, 1);
        continue;
      }
      p.x += p.vx * dt;
      p.y = Math.max(0, p.y + p.vy * dt);
      p.vy -= 0.75 * dt;
      p.vx *= Math.max(0, 1 - dt * 3.5);
    }

    return s;
  }

  function getActionLabel() {
    if (s.animState === "jump_rise") return `腾空跃起 (F${s.frameIndex + 1}/8)`;
    if (s.animState === "jump_fall") return `空中下落 (F${s.frameIndex + 1}/8)`;
    if (s.animState === "run") return `奔跑循环 (F${s.frameIndex + 1}/8)`;
    if (s.landPulse > 0.04) return `着陆缓冲 (F${s.frameIndex + 1}/8)`;
    return `待机呼吸 (F${s.frameIndex + 1}/8)`;
  }

  return {
    state: s,
    update,
    jump: triggerJump,
    setPatrol,
    setKey,
    getActionLabel,
  };
}
