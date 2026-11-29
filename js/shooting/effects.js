// 16cp 特效引擎（白蔷薇-v2 自包含副本）
// 改动：EFFECT_DEFS 改为 makeEffectDefs(base) 工厂，支持 assetBase 前缀，
//       默认 'assets/images'，白蔷薇传入 'assets/images/shooting'。

export class SpriteAnim {
  constructor(basePath, frameCount, fps = 12, loop = false) {
    this.basePath = basePath;
    this.frameCount = frameCount;
    this.fps = fps;
    this.loop = loop;
    this.frames = new Array(frameCount);
    this.loaded = false;
    this._load();
  }

  _load() {
    let loaded = 0;
    const check = () => { loaded++; if (loaded >= this.frameCount) this.loaded = true; };
    for (let i = 0; i < this.frameCount; i++) {
      const img = new Image();
      img.onload = check;
      img.onerror = check;
      img.src = `${this.basePath}_${i}.png`;
      this.frames[i] = img;
    }
  }

  getFrame(index) {
    if (!this.frames.length) return null;
    const i = index % this.frames.length;
    const img = this.frames[i];
    if (!img || !img.complete) return null;
    return img;
  }
}

export class EffectPlayer {
  constructor(base = 'assets/images') {
    this.base = base;
    this.defs = makeEffectDefs(base);
    this.active = [];
  }

  spawn(type, x, y, config = {}) {
    const anims = this.defs[type];
    if (!anims || !anims.length) return null;
    const anim = anims[Math.floor(Math.random() * anims.length)];
    const ef = {
      x, y, anim,
      frame: 0, timer: 0,
      fps: anim.fps, loop: anim.loop,
      life: anim.frameCount / anim.fps,
      scale: config.scale || 1,
      rotation: config.rotation || 0,
      alpha: 1, done: false,
    };
    this.active.push(ef);
    return ef;
  }

  update(dt) {
    for (let i = this.active.length - 1; i >= 0; i--) {
      const ef = this.active[i];
      ef.timer += dt;
      ef.frame = Math.floor(ef.timer * ef.fps);
      if (ef.frame >= ef.anim.frameCount) {
        if (ef.loop) {
          ef.frame %= ef.anim.frameCount;
          ef.timer = ef.frame / ef.fps;
        } else {
          this.active.splice(i, 1);
        }
      }
    }
  }

  render(ctx, camX = 0, camY = 0) {
    for (const ef of this.active) {
      const img = ef.anim.getFrame(ef.frame);
      if (!img) continue;
      const sx = ef.x - camX;
      const sy = ef.y - camY;
      ctx.save();
      ctx.globalAlpha = ef.alpha;
      ctx.translate(sx, sy);
      if (ef.rotation) ctx.rotate(ef.rotation);
      if (ef.scale !== 1) ctx.scale(ef.scale, ef.scale);
      ctx.drawImage(img, -img.width / 2, -img.height / 2);
      ctx.restore();
    }
  }

  clear() { this.active.length = 0; }
}

export function makeEffectDefs(base = 'assets/images') {
  return {
    slash: [new SpriteAnim(`${base}/effects/30FPS_FA01_01_Slash`, 12, 16)],
    critSlash: [new SpriteAnim(`${base}/effects/CritSlash`, 4, 12)],
    hit: [new SpriteAnim(`${base}/effects/P_Bullet_Hit`, 3, 15)],
    enemyDie: [new SpriteAnim(`${base}/effects/enemy_die`, 24, 20)],
    summon: [new SpriteAnim(`${base}/effects/SummonEnemy`, 24, 16)],
    stateUp: [new SpriteAnim(`${base}/effects/StateUp2`, 23, 16)],
    light: [new SpriteAnim(`${base}/effects/Light1`, 24, 20), new SpriteAnim(`${base}/effects/Light4`, 30, 20)],
  };
}

// 兼容默认（无前缀）场景
export const EFFECT_DEFS = makeEffectDefs();

export function preloadEffects(base = 'assets/images') {
  return new Promise((resolve) => {
    const all = Object.values(makeEffectDefs(base)).flat();
    let total = 0;
    for (const a of all) total += a.frameCount;
    if (total === 0) { resolve(); return; }
    let loaded = 0;
    const check = () => { loaded++; if (loaded >= total) resolve(); };
    for (const a of all) {
      for (const img of a.frames) {
        if (img.complete) check();
        else { img.onload = check; img.onerror = check; }
      }
    }
    setTimeout(resolve, 3000);
  });
}
