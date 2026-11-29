import { EffectPlayer } from './effects.js';

const G = 1280, H = 720;
const MAP_W = 2560, MAP_H = 1920;

export class Battle {
  constructor(canvas, character, gameState, callbacks, skills, assetBase = 'assets/images') {
    this.assetBase = assetBase;
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.char = character;
    this.gs = gameState;
    this.callbacks = callbacks;
    this.skills = skills;

    this.running = false;
    this.paused = false;
    this.animId = null;
    this.keys = {};

    // Player
    const ch = character;
    this.player = {
      x: MAP_W / 2, y: MAP_H / 2,
      r: 18, hp: ch.baseHP, maxHp: ch.baseHP,
      atk: ch.atk, def: ch.def, spd: ch.spd,
      atkCooldown: 0, atkInterval: 0.8,
      invincible: 0,
    };
    this.stats = {
      atkMult: 1, atkSpeed: 0, spdMult: 1,
      critRate: 0, critDmg: 0.5, dodge: 0,
      extraProjectiles: 0, bounce: 0, pierce: 0,
      rangeMult: 1, bonusHp: 0, bonusDef: 0,
      invincibleBonus: 0, hpRegen: 0, onKillHeal: 0,
      lifeSteal: 0, expMult: 1, enemySlow: 0,
    };
    this.traits = [];
    this.finalCooldown = 0;
    this.finalDuration = 0;

    // Camera
    this.cam = { x: 0, y: 0 };
    this.mapW = MAP_W;
    this.mapH = MAP_H;

    // Entity pools
    this.projectiles = [];
    this.enemies = [];
    this.expItems = [];
    this.particles = [];

    // Timers
    this.gameTime = 0;
    this.spawnTimer = 0;
    this.spawnInterval = 1.8;
    this.waveLevel = 1;
    this.enemyCap = 6;

    // Stats
    this.totalKills = 0;
    this.exp = 0;
    this.expToNext = 20;
    this.level = 1;

    // Sprites
    this.playerSprite = new Image();
    this.playerSprite.src = `${this.assetBase}/characters/${ch.id}.png`;
    this.bgImage = new Image();
    this.bgImage.src = `${this.assetBase}/backgrounds/ChiMap_bg.png`;

    // Background
    this.bgImage = new Image();
    this.bgImage.src = `${this.assetBase}/backgrounds/ChiMap_bg.png`;

    // Enemy sprite pools
    this.enemySpriteSets = [
      this._loadSpriteSet('BulletMan', 13),
      this._loadSpriteSet('FireManV2_1', 13),
      this._loadSpriteSet('WindMan_V2_1', 13),
    ];
    this.enemySpriteIndex = {};

    // Effects
    this.effects = new EffectPlayer(this.assetBase);

    // HUD: create trait container if needed
    this.traitsContainer = document.getElementById('hud-traits');
    if (!this.traitsContainer) {
      this.traitsContainer = document.createElement('div');
      this.traitsContainer.id = 'hud-traits';
      this.traitsContainer.className = 'hud-traits';
      document.getElementById('hud-skills').after(this.traitsContainer);
    }
  }

  _loadSpriteSet(name, count) {
    const frames = [];
    for (let i = 0; i < count; i++) {
      const img = new Image();
      img.src = `${this.assetBase}/characters/${name}_${i}.png`;
      frames.push(img);
    }
    return { name, frames, loaded: false };
  }

  _getEnemyType(index) {
    const types = [
      { sprites: 0, hp: 15, spd: 55, dmg: 5, r: 18, score: 1, name: 'BulletMan' },
      { sprites: 1, hp: 30, spd: 38, dmg: 8, r: 22, score: 2, name: 'FireMan' },
      { sprites: 2, hp: 10, spd: 85, dmg: 3, r: 14, score: 1, name: 'WindMan' },
    ];
    return types[index % types.length];
  }

  start() {
    this.gs.reset();
    this.running = true;
    this.paused = false;
    this.setupInput();
    this.effects.clear();
    this.loop(0);
  }

  stop() {
    this.running = false;
    if (this.animId) cancelAnimationFrame(this.animId);
    this.removeInput();
  }

  pause() { this.paused = true; }
  resume() { this.paused = false; }

  setupInput() {
    this._onKeyDown = (e) => {
      const k = e.key.toLowerCase();
      if (['w','a','s','d','arrowup','arrowdown','arrowleft','arrowright',' '].includes(k)) e.preventDefault();
      this.keys[k] = true;
      if (k === ' ' && !this.paused) this.activateFinal();
    };
    this._onKeyUp = (e) => { this.keys[e.key.toLowerCase()] = false; };
    window.addEventListener('keydown', this._onKeyDown);
    window.addEventListener('keyup', this._onKeyUp);
  }

  removeInput() {
    window.removeEventListener('keydown', this._onKeyDown);
    window.removeEventListener('keyup', this._onKeyUp);
  }

  loop(timestamp) {
    if (!this.running) return;
    if (!this.paused) {
      this.update(1 / 60);
      this.render();
    }
    this.animId = requestAnimationFrame((t) => this.loop(t));
  }

  update(dt) {
    if (this.paused) return;
    this.gameTime += dt;
    this.gs.set('gameTime', this.gameTime);

    // HUD time
    const mins = Math.floor(this.gameTime / 60);
    const secs = Math.floor(this.gameTime % 60);
    const timeEl = document.getElementById('game-time');
    if (timeEl) timeEl.textContent = `${mins}:${secs.toString().padStart(2,'0')}`;

    // Player passive regen
    if (this.stats.hpRegen > 0 && this.player.hp < this.player.maxHp) {
      this.player.hp = Math.min(this.player.maxHp, this.player.hp + this.stats.hpRegen * dt);
    }

    // Final skill timer
    if (this.finalDuration > 0) {
      this.finalDuration -= dt;
      if (this.finalDuration <= 0 && this._finalBuff) {
        this.finalDuration = 0;
        this._finalBuff = false;
        if (this._finalOrigStats) {
          this.stats.atkMult = this._finalOrigStats.atkMult;
          this.stats.critRate = this._finalOrigStats.critRate;
        }
      }
    }
    if (this.finalCooldown > 0) this.finalCooldown -= dt;

    this.updateCamera(dt);
    this.updatePlayer(dt);
    this.updateAttack(dt);
    this.updateSpawning(dt);
    this.updateEnemies(dt);
    this.updateProjectiles(dt);
    this.updateExpItems(dt);
    this.effects.update(dt);
    this.checkLevelUp();
    this.updateHUD();
  }

  updateCamera(dt) {
    const p = this.player;
    const tx = p.x - G / 2;
    const ty = p.y - H / 2;
    this.cam.x += (tx - this.cam.x) * 0.08;
    this.cam.y += (ty - this.cam.y) * 0.08;
    this.cam.x = Math.max(0, Math.min(this.mapW - G, this.cam.x));
    this.cam.y = Math.max(0, Math.min(this.mapH - H, this.cam.y));
  }

  updatePlayer(dt) {
    const p = this.player;
    const spd = p.spd * 120 * this.stats.spdMult;
    let dx = 0, dy = 0;
    if (this.keys['w'] || this.keys['arrowup']) dy = -1;
    if (this.keys['s'] || this.keys['arrowdown']) dy = 1;
    if (this.keys['a'] || this.keys['arrowleft']) dx = -1;
    if (this.keys['d'] || this.keys['arrowright']) dx = 1;
    if (dx && dy) { const l = 1 / Math.SQRT2; dx *= l; dy *= l; }
    p.x += dx * spd * dt;
    p.y += dy * spd * dt;
    p.x = Math.max(p.r, Math.min(this.mapW - p.r, p.x));
    p.y = Math.max(p.r, Math.min(this.mapH - p.r, p.y));
    if (p.invincible > 0) p.invincible -= dt;
  }

  updateAttack(dt) {
    const p = this.player;
    const interval = Math.max(0.2, p.atkInterval - this.stats.atkSpeed * 0.3);
    p.atkCooldown -= dt;
    if (p.atkCooldown > 0) return;

    const nearest = this._nearestEnemy();
    if (!nearest) return;

    p.atkCooldown = interval;

    const count = 1 + this.stats.extraProjectiles;
    const angle = Math.atan2(nearest.y - p.y, nearest.x - p.x);
    const spread = 0.15;

    for (let i = 0; i < count; i++) {
      const a = angle + (i - (count - 1) / 2) * spread;
      const dmg = p.atk * this.stats.atkMult;
      const isCrit = Math.random() < this.stats.critRate;
      const finalDmg = isCrit ? dmg * (1.5 + this.stats.critDmg) : dmg;
      this.projectiles.push({
        x: p.x, y: p.y,
        vx: Math.cos(a) * 480, vy: Math.sin(a) * 480,
        r: 5 + (isCrit ? 3 : 0),
        dmg: finalDmg,
        life: 1.5 + this.stats.rangeMult * 0.5,
        color: isCrit ? '#ffcc00' : '#00f0ff',
        crit: isCrit,
        pierce: this.stats.pierce,
        bounces: this.stats.bounce,
        hit: new Set(),
      });
    }
  }

  _nearestEnemy() {
    const p = this.player;
    let nearest = null, nearD = Infinity;
    for (const e of this.enemies) {
      if (e.hp <= 0) continue;
      const d = dist(p.x, p.y, e.x, e.y);
      if (d < nearD) { nearD = d; nearest = e; }
    }
    return nearest;
  }

  activateFinal() {
    if (this.finalCooldown > 0 || !this.skills || !this.skills.final) return;
    const fin = this.skills.final;
    this.finalDuration = fin.duration || 5;
    this.finalCooldown = (fin.duration || 5) * 3;
    this.effects.spawn('stateUp', this.player.x, this.player.y, { scale: 1.5 });
    this._finalBuff = true;
    this._finalOrigStats = { atkMult: this.stats.atkMult, critRate: this.stats.critRate };
    this.stats.atkMult *= 1.5;
    this.stats.critRate = Math.min(1, this.stats.critRate + 0.5);
  }

  updateSpawning(dt) {
    this.spawnTimer += dt;
    if (this.gameTime > 30) this.enemyCap = 10;
    if (this.gameTime > 60) this.enemyCap = 14;
    if (this.gameTime > 120) this.enemyCap = 20;
    if (this.gameTime > 180) this.enemyCap = 28;

    const active = this.enemies.filter(e => e.hp > 0).length;
    if (active >= this.enemyCap) return;
    if (this.spawnTimer < this.spawnInterval) return;
    this.spawnTimer = 0;

    const count = 1 + Math.floor(this.gameTime / 45);
    for (let i = 0; i < Math.min(count, 4); i++) this.spawnEnemy();
  }

  spawnEnemy() {
    const p = this.player;
    let x, y, attempts = 0;
    const margin = 40;
    do {
      const side = Math.floor(Math.random() * 4);
      switch (side) {
        case 0: x = p.x - 400 - Math.random() * 200; y = p.y - 200 + Math.random() * 400; break;
        case 1: x = p.x + 400 + Math.random() * 200; y = p.y - 200 + Math.random() * 400; break;
        case 2: x = p.x - 200 + Math.random() * 400; y = p.y - 400 - Math.random() * 200; break;
        case 3: x = p.x - 200 + Math.random() * 400; y = p.y + 400 + Math.random() * 200; break;
      }
      x = Math.max(margin, Math.min(this.mapW - margin, x));
      y = Math.max(margin, Math.min(this.mapH - margin, y));
      attempts++;
    } while (dist(x, y, p.x, p.y) < 250 && attempts < 10);

    const diff = 1 + this.gameTime / 60;
    const hpMult = Math.min(3, 1 + this.gameTime / 90);
    const typeIdx = Math.floor(Math.random() * 3);
    const t = this._getEnemyType(typeIdx);
    const spdMult = 1 - this.stats.enemySlow;

    this.enemies.push({
      x, y, r: t.r,
      hp: t.hp * hpMult, maxHp: t.hp * hpMult,
      spd: t.spd * spdMult, dmg: t.dmg * diff,
      score: t.score, typeIdx, color: ['#ff4466','#ff6644','#44aaff'][typeIdx],
      animFrame: Math.floor(Math.random() * 13),
      animTimer: Math.random(),
    });
    this.effects.spawn('summon', x, y);
  }

  updateEnemies(dt) {
    const p = this.player;
    for (let i = this.enemies.length - 1; i >= 0; i--) {
      const e = this.enemies[i];
      if (e.hp <= 0) { this.enemies.splice(i, 1); continue; }
      const dx = p.x - e.x, dy = p.y - e.y;
      const d = Math.sqrt(dx*dx + dy*dy);
      if (d > 0) {
        e.x += (dx/d) * e.spd * dt;
        e.y += (dy/d) * e.spd * dt;
      }
      // Keep on map
      e.x = Math.max(-50, Math.min(this.mapW + 50, e.x));
      e.y = Math.max(-50, Math.min(this.mapH + 50, e.y));

      // Animate
      e.animTimer += dt * 10;
      if (e.animTimer >= 13) e.animTimer -= 13;
      e.animFrame = Math.floor(e.animTimer);

      if (d < p.r + e.r && p.invincible <= 0) {
        if (Math.random() < this.stats.dodge) {
          this.effects.spawn('stateUp', p.x, p.y, { scale: 0.5 });
          p.invincible = 0.15;
          continue;
        }
        const dmg = Math.max(1, e.dmg - p.def * 0.3 - this.stats.bonusDef * 0.5);
        p.hp -= dmg;
        p.invincible = 0.5 + this.stats.invincibleBonus;
        this.effects.spawn('hit', p.x, p.y);
        if (p.hp <= 0) { this.gameOver(); return; }
      }
    }
  }

  updateProjectiles(dt) {
    const p = this.player;
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const proj = this.projectiles[i];
      proj.x += proj.vx * dt;
      proj.y += proj.vy * dt;
      proj.life -= dt;
      if (proj.life <= 0 || proj.x < -200 || proj.x > this.mapW + 200 || proj.y < -200 || proj.y > this.mapH + 200) {
        this.projectiles.splice(i, 1); continue;
      }
      let hit = false;
      for (const e of this.enemies) {
        if (e.hp <= 0 || proj.hit.has(e)) continue;
        if (dist(proj.x, proj.y, e.x, e.y) < proj.r + e.r) {
          e.hp -= proj.dmg;
          if (this.stats.lifeSteal > 0) {
            p.hp = Math.min(p.maxHp, p.hp + proj.dmg * this.stats.lifeSteal);
          }
          this.effects.spawn(proj.crit ? 'critSlash' : 'hit', proj.x, proj.y);
          if (e.hp <= 0) this.onEnemyKilled(e);
          if (proj.pierce) {
            proj.hit.add(e);
          } else if (proj.bounces > 0) {
            proj.bounces--;
            proj.hit.add(e);
            // Find next target
            let next = null, nd = Infinity;
            for (const e2 of this.enemies) {
              if (e2.hp <= 0 || proj.hit.has(e2)) continue;
              const d = dist(proj.x, proj.y, e2.x, e2.y);
              if (d < nd) { nd = d; next = e2; }
            }
            if (next) {
              const a = Math.atan2(next.y - proj.y, next.x - proj.x);
              proj.vx = Math.cos(a) * 480;
              proj.vy = Math.sin(a) * 480;
            } else { hit = true; }
          } else { hit = true; }
          break;
        }
      }
      if (hit) this.projectiles.splice(i, 1);
    }
  }

  onEnemyKilled(enemy) {
    this.totalKills++;
    this.gs.add('kills', 1);
    const killEl = document.getElementById('kill-count');
    if (killEl) killEl.textContent = this.totalKills;

    this.spawnExpItem(enemy.x, enemy.y);
    this.effects.spawn('enemyDie', enemy.x, enemy.y, { scale: 0.8 });

    if (this.stats.onKillHeal > 0) {
      this.player.hp = Math.min(this.player.maxHp, this.player.hp + this.stats.onKillHeal);
    }
  }

  spawnExpItem(x, y) {
    const val = 5 + Math.floor(Math.random() * 10);
    this.expItems.push({
      x, y, r: 6,
      value: Math.floor(val * (1 + this.stats.expMult)),
      life: 12, color: '#ffcc00',
    });
  }

  updateExpItems(dt) {
    const p = this.player;
    for (let i = this.expItems.length - 1; i >= 0; i--) {
      const item = this.expItems[i];
      item.life -= dt;
      if (item.life <= 0) { this.expItems.splice(i, 1); continue; }
      const dx = p.x - item.x, dy = p.y - item.y;
      const d = Math.sqrt(dx*dx + dy*dy);
      if (d < 100) {
        item.x += (dx/d) * 220 * dt;
        item.y += (dy/d) * 220 * dt;
      }
      if (d < p.r + item.r + 8) {
        this.exp += item.value;
        this.expItems.splice(i, 1);
      }
    }
  }

  checkLevelUp() {
    if (this.exp >= this.expToNext) {
      this.exp -= this.expToNext;
      this.level++;
      this.gs.set('level', this.level);
      this.gs.set('exp', this.exp);
      this.expToNext = Math.floor(this.expToNext * 1.35);
      this.player.maxHp += 5;
      this.player.hp = Math.min(this.player.hp + 15, this.player.maxHp);
      this.player.atk += 1;
      document.getElementById('player-level').textContent = this.level;
      this.effects.spawn('stateUp', this.player.x, this.player.y, { scale: 1.5 });
      this.effects.spawn('light', this.player.x, this.player.y, { scale: 1.2 });
      if (this.callbacks.onLevelUp) this.callbacks.onLevelUp();
    }
  }

  generateUpgrades() {
    const pool = [];
    // Universal upgrades
    pool.push(
      { name: '攻击提升', desc: 'ATK +3', icon: 'Icon_GlobalAttackPower', slot: 'universal', apply: () => { this.player.atk += 3; } },
      { name: '攻速提升', desc: '攻击间隔 -0.1s', icon: 'Icon_AttackSpeed', slot: 'universal', apply: () => { this.player.atkInterval = Math.max(0.3, this.player.atkInterval - 0.1); } },
      { name: '移速提升', desc: 'SPD +0.3', icon: 'Icon_Dodge', slot: 'universal', apply: () => { this.player.spd += 0.3; } },
      { name: '生命提升', desc: 'MAX HP +25', icon: 'Icon_ExtraMaxHealth', slot: 'universal', apply: () => { this.player.maxHp += 25; this.player.hp = Math.min(this.player.hp + 25, this.player.maxHp); } },
      { name: '防御提升', desc: 'DEF +3', icon: 'Icon_Armor', slot: 'universal', apply: () => { this.stats.bonusDef += 3; } },
      { name: '生命恢复', desc: '每秒回血 +2', icon: 'Icon_HealthRegen', slot: 'universal', apply: () => { this.stats.hpRegen += 2; } },
    );
    // Personality-specific upgrades (Yang + Yin)
    if (this.skills) {
      for (const s of this.skills.yang) {
        pool.push({
          name: s.name, desc: s.desc, icon: s.icon, slot: 'personality',
          apply: () => this._applyUpgradeStat(s),
        });
      }
      for (const s of this.skills.yin) {
        pool.push({
          name: s.name, desc: s.desc, icon: s.icon, slot: 'personality',
          apply: () => this._applyUpgradeStat(s),
        });
      }
    }
    // Shuffle and pick 3 (at least 1 personality if available)
    const shuffled = [...pool].sort(() => Math.random() - 0.5);
    const personal = shuffled.filter(s => s.slot === 'personality');
    const universal = shuffled.filter(s => s.slot === 'universal');
    const picks = [];
    if (personal.length > 0) picks.push(personal[0]);
    const rest = [...personal.slice(1), ...universal].sort(() => Math.random() - 0.5);
    while (picks.length < 3 && rest.length > 0) picks.push(rest.shift());
    return picks.slice(0, 3);
  }

  _applyUpgradeStat(skillDef) {
    const s = this.stats;
    switch (skillDef.apply) {
      case 'atkSpeed': s.atkSpeed += skillDef.value; break;
      case 'atkMult': s.atkMult += skillDef.value; break;
      case 'spdMult': s.spdMult += skillDef.value; break;
      case 'bonusDef': s.bonusDef += skillDef.value; break;
      case 'bonusHp': this.player.maxHp += skillDef.value; this.player.hp = Math.min(this.player.hp + skillDef.value, this.player.maxHp); break;
      case 'invincibleBonus': s.invincibleBonus += skillDef.value; break;
      case 'hpRegen': s.hpRegen += skillDef.value; break;
      case 'onKillHeal': s.onKillHeal += skillDef.value; break;
      case 'critRate': s.critRate = Math.min(1, s.critRate + skillDef.value); break;
      case 'critDmg': s.critDmg += skillDef.value; break;
      case 'dodge': s.dodge = Math.min(0.6, s.dodge + skillDef.value); break;
      case 'expMult': s.expMult += skillDef.value; break;
      case 'extraProjectiles': s.extraProjectiles += skillDef.value; break;
      case 'bounce': s.bounce += skillDef.value; break;
      case 'rangeMult': s.rangeMult += skillDef.value; break;
      case 'lifeSteal': s.lifeSteal = Math.min(0.3, s.lifeSteal + skillDef.value); break;
      case 'enemySlow': s.enemySlow = Math.min(0.5, s.enemySlow + skillDef.value); break;
      case 'pierce': s.pierce += skillDef.value; break;
    }
    // Track trait
    if (!this.traits.includes(skillDef.name)) {
      this.traits.push(skillDef.name);
    }
  }

  applyUpgrade(upgrade) {
    upgrade.apply();
  }

  updateHUD() {
    const p = this.player;
    const hpFill = document.getElementById('player-hp-fill');
    const hpText = document.getElementById('player-hp-text');
    const expFill = document.getElementById('exp-bar-fill');
    if (hpFill) hpFill.style.width = `${(p.hp / p.maxHp) * 100}%`;
    if (hpText) hpText.textContent = `${Math.ceil(p.hp)}/${p.maxHp}`;
    if (expFill) expFill.style.width = `${(this.exp / this.expToNext) * 100}%`;

    // Update traits HUD
    if (this.traitsContainer) {
      this.traitsContainer.innerHTML = '';
      for (const t of this.traits) {
        const el = document.createElement('div');
        el.className = 'trait-icon';
        const img = document.createElement('img');
        img.src = `${this.assetBase}/traits/${t}.png`;
        img.onerror = function() { this.style.display = 'none'; };
        img.alt = t;
        el.appendChild(img);
        el.title = t;
        this.traitsContainer.appendChild(el);
      }
    }
  }

  gameOver() {
    const mins = Math.floor(this.gameTime / 60);
    const secs = Math.floor(this.gameTime % 60);
    this.stop();
    if (this.callbacks.onGameOver) {
      this.callbacks.onGameOver({
        win: false,
        time: `${mins}:${secs.toString().padStart(2,'0')}`,
        kills: this.totalKills,
        level: this.level,
      });
    }
  }

  render() {
    const ctx = this.ctx;
    const cx = this.cam.x, cy = this.cam.y;

    // Background - static full screen
    if (this.bgImage.complete && this.bgImage.naturalWidth > 0) {
      ctx.drawImage(this.bgImage, 0, 0, G, H);
    } else {
      ctx.fillStyle = '#0a0a1a';
      ctx.fillRect(0, 0, G, H);
    }

    // Map boundary indicator
    ctx.strokeStyle = 'rgba(0,240,255,0.1)';
    ctx.lineWidth = 2;
    ctx.setLineDash([8, 8]);
    ctx.strokeRect(-cx, -cy, this.mapW, this.mapH);
    ctx.setLineDash([]);

    // EXP items
    for (const item of this.expItems) {
      const sx = item.x - cx, sy = item.y - cy;
      if (sx < -50 || sx > G+50 || sy < -50 || sy > H+50) continue;
      ctx.fillStyle = item.color;
      ctx.shadowColor = item.color;
      ctx.shadowBlur = 10;
      ctx.beginPath();
      ctx.arc(sx, sy, item.r + Math.sin(this.gameTime * 6 + item.x) * 1.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.shadowBlur = 0;
    }

    // Enemies
    for (const e of this.enemies) {
      const sx = e.x - cx, sy = e.y - cy;
      if (sx < -60 || sx > G+60 || sy < -60 || sy > H+60) continue;

      // Try sprite first
      const set = this.enemySpriteSets[e.typeIdx];
      if (set && set.frames[e.animFrame] && set.frames[e.animFrame].complete) {
        const img = set.frames[e.animFrame];
        ctx.drawImage(img, sx - e.r, sy - e.r, e.r * 2, e.r * 2);
      } else {
        // Fallback circle
        ctx.fillStyle = e.color;
        ctx.shadowColor = e.color;
        ctx.shadowBlur = 10;
        ctx.beginPath();
        ctx.arc(sx, sy, e.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.shadowBlur = 0;
        ctx.fillStyle = '#fff';
        ctx.beginPath();
        ctx.arc(sx - e.r*0.3, sy - e.r*0.2, e.r*0.2, 0, Math.PI*2);
        ctx.arc(sx + e.r*0.3, sy - e.r*0.2, e.r*0.2, 0, Math.PI*2);
        ctx.fill();
      }

      // HP bar
      ctx.fillStyle = 'rgba(0,0,0,0.5)';
      ctx.fillRect(sx - e.r, sy - e.r - 8, e.r * 2, 3);
      ctx.fillStyle = '#ff3355';
      ctx.fillRect(sx - e.r, sy - e.r - 8, e.r * 2 * (e.hp / e.maxHp), 3);
    }

    // Projectiles
    for (const proj of this.projectiles) {
      const sx = proj.x - cx, sy = proj.y - cy;
      if (sx < -20 || sx > G+20 || sy < -20 || sy > H+20) continue;
      ctx.fillStyle = proj.color;
      ctx.shadowColor = proj.color;
      ctx.shadowBlur = proj.crit ? 24 : 16;
      ctx.beginPath();
      ctx.arc(sx, sy, proj.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.shadowBlur = 0;
    }

    // Player
    const p = this.player;
    const psx = p.x - cx, psy = p.y - cy;

    // Glow
    const grad = ctx.createRadialGradient(psx, psy, 0, psx, psy, p.r * 3);
    grad.addColorStop(0, `rgba(0,240,255,${0.15 + (this.finalDuration > 0 ? 0.15 : 0)})`);
    grad.addColorStop(1, 'rgba(0,240,255,0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(psx, psy, p.r * 3, 0, Math.PI * 2);
    ctx.fill();

    // Player sprite
    if (this.playerSprite.complete) {
      const size = p.r * 2.5;
      if (p.invincible > 0 && Math.sin(p.invincible * 30) > 0) {
        ctx.globalAlpha = 0.5;
      }
      ctx.drawImage(this.playerSprite, psx - size/2, psy - size/2, size, size);
      ctx.globalAlpha = 1;
    } else {
      // Fallback circle + label
      const flash = p.invincible > 0 && Math.sin(p.invincible * 30) > 0;
      ctx.fillStyle = flash ? '#ffffff' : '#00f0ff';
      ctx.shadowColor = '#00f0ff';
      ctx.shadowBlur = 20;
      ctx.beginPath();
      ctx.arc(psx, psy, p.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.fillStyle = '#0a0a2a';
      ctx.beginPath();
      ctx.arc(psx, psy, p.r * 0.6, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#00f0ff';
      ctx.font = 'bold 10px Orbitron, monospace';
      ctx.textAlign = 'center';
      ctx.fillText(this.char.id, psx, psy + 3.5);
    }

    // HP bar above player
    const barW = 36;
    ctx.fillStyle = 'rgba(0,0,0,0.5)';
    ctx.fillRect(psx - barW/2, psy - p.r - 14, barW, 3);
    ctx.fillStyle = '#00ff88';
    ctx.fillRect(psx - barW/2, psy - p.r - 14, barW * (p.hp / p.maxHp), 3);

    // Effects
    this.effects.render(ctx, cx, cy);

    // Final skill indicator
    if (this.finalDuration > 0) {
      ctx.fillStyle = 'rgba(255,204,0,0.3)';
      ctx.font = 'bold 16px Orbitron, monospace';
      ctx.textAlign = 'center';
      ctx.fillText(`⚡ ${Math.ceil(this.finalDuration)}s`, G/2, 80);
    }
  }
}

function dist(x1, y1, x2, y2) {
  return Math.sqrt((x2-x1)**2 + (y2-y1)**2);
}
