// 白蔷薇会战 · 射击小游戏接入层（黑盒包装 16cp Battle 引擎）
//
// 设计原则（沿用 Godot 信号/解耦思路）：
// - 本模块是唯一知道 16cp 引擎细节的地方；白蔷薇主流程只调用 launch(charId, onResult)。
// - 战斗引擎用自带的 GameState（js/shooting/game-state.js），与白蔷薇主 gameState 完全隔离，
//   结束后再把结果回填给白蔷薇主流程（通过 onResult 回调）。
// - 升级界面由本层托管（onLevelUp 时调 battle.generateUpgrades() 出选项，点选后 applyUpgrade + resume）。

import { Battle } from './battle.js';
import { GameState } from './game-state.js';
import { preloadEffects } from './effects.js';
import { screenManager } from '../screen-manager.js';

// 射击素材根（与白蔷薇-v2/assets/images/shooting/ 对齐）
const ASSET_BASE = 'assets/images/shooting';

class ShootingLauncher {
  constructor() {
    this.battle = null;
    this.characters = [];
    this.skillsMap = {};
    this.onResult = null;
  }

  async _loadData() {
    if (this.characters.length) return;
    const [charRes, skillRes] = await Promise.all([
      fetch('js/shooting/data/characters.json'),
      fetch('js/shooting/data/skills.json'),
    ]);
    this.characters = await charRes.json();
    this.skillsMap = await skillRes.json();
  }

  /**
   * 启动一场射击战斗。
   * @param {string} charId 16cp 角色 id（如 'INTJ'）；缺省取第一个。
   * @param {(result:{win:boolean,time:string,kills:number,level:number})=>void} onResult 结束回调。
   */
  async launch(charId, onResult) {
    await this._loadData();
    this.onResult = onResult || null;

    const ch = this.characters.find(c => c.id === charId) || this.characters[0];
    const skillSet = this.skillsMap[ch.id] || null;

    // 预加载特效帧（带 assetBase 前缀；3 秒超时兜底，不阻塞启动）
    await preloadEffects(ASSET_BASE);

    screenManager.show('screen-battle');

    const canvas = document.getElementById('game-canvas');
    canvas.width = 1280;
    canvas.height = 720;

    // 用射击引擎自带的 GameState，与主流程 gameState 隔离
    const gs = new GameState();
    this.battle = new Battle(canvas, ch, gs, {
      onGameOver: (result) => this._onGameOver(result),
      onLevelUp: () => this._onLevelUp(),
    }, skillSet, ASSET_BASE);

    this.battle.start();
  }

  _onLevelUp() {
    const b = this.battle;
    if (!b) return;
    // 升级回血（与 16cp 原逻辑一致）
    b.player.hp = Math.min(b.player.maxHp, b.player.hp + 15);
    b.pause();

    const choicesEl = document.getElementById('levelup-choices');
    if (choicesEl) choicesEl.innerHTML = '';

    const upgrades = b.generateUpgrades();
    for (let i = 0; i < upgrades.length; i++) {
      const up = upgrades[i];
      const btn = document.createElement('button');
      btn.className = 'btn levelup-btn';

      const iconName = up.icon || 'Icon_GlobalAttackPower';
      const iconFolder = iconName.startsWith('Uskill') ? 'skills' : 'ui';
      btn.innerHTML =
        `<img src="${ASSET_BASE}/${iconFolder}/${iconName}.png" class="upgrade-icon" onerror="this.style.display='none'" alt="">` +
        `<div class="upgrade-text"><strong>${up.name}</strong><br><small>${up.desc}</small></div>`;

      btn.addEventListener('click', () => {
        b.applyUpgrade(up);
        screenManager.show('screen-battle');
        b.resume();
      });
      if (choicesEl) choicesEl.appendChild(btn);
    }
    screenManager.show('screen-levelup');
  }

  _onGameOver(result) {
    const r = result || { win: false, time: '0:00', kills: 0, level: 1 };

    const titleEl = document.getElementById('result-title');
    const timeEl = document.getElementById('result-time');
    const killsEl = document.getElementById('result-kills');
    const levelEl = document.getElementById('result-level');
    if (titleEl) titleEl.textContent = r.win ? '胜利！' : '战斗结束';
    if (timeEl) timeEl.textContent = r.time;
    if (killsEl) killsEl.textContent = r.kills;
    if (levelEl) levelEl.textContent = r.level;

    screenManager.show('screen-result');

    if (this.onResult) this.onResult(r);
  }

  stop() {
    if (this.battle) {
      this.battle.stop();
      this.battle = null;
    }
  }
}

export const shootingLauncher = new ShootingLauncher();
