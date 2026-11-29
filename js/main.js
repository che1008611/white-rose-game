// 白蔷薇会战 v2 —— 主流程编排（MVP 版本）
// 本阶段跑通：菜单 → 课程选择 骨架，并接入射击小游戏（战斗测试入口）。
// 后续阶段再逐步接入：dialogue-player / event-trigger / 真实课程数据渲染。

import { gameState, Phase } from './game-state.js';
import { screenManager } from './screen-manager.js';
import { shootingLauncher } from './shooting-launcher.js';

// 模块级标记：区分"模块根本未加载" vs "加载了但 init 未执行"
// （index.html 诊断脚本用此区分 webview 不支持 ES Module vs init() 内抛错）
window.__moduleLoaded = true;

/**
 * 游戏启动入口。
 * 设计原则（沿用 Godot 信号解耦思路 → 这里用事件回调 + 屏幕管理器解耦）：
 * - 按钮只负责「触发意图」，不直接操作游戏状态细节；
 * - 屏幕切换统一走 screenManager，避免散落的 display 操作；
 * - 点击前检查 isTransitioning()，修复 v1 的「点击无反应 / 死锁」问题。
 */
function init() {
  // 打启动标记：供 index.html 的诊断脚本判断脚本是否真正执行（区分 file:// / 模块 404）
  window.__gameStarted = true;
  try {
  // 首屏直接显示菜单（showImmediate 不做淡入淡出，避免卡在 loading）
  screenManager.showImmediate('screen-menu');

  // 新游戏
  const btnNew = document.getElementById('btn-new-game');
  btnNew?.addEventListener('click', () => {
    if (screenManager.isTransitioning()) return;
    gameState.newGame(); // 重置状态并把 phase 置为 COURSE_SELECT
    screenManager.show('screen-course-select');
  });

  // 继续游戏（MVP 占位：下一步接 save-manager.loadAutoSave）
  const btnContinue = document.getElementById('btn-continue');
  btnContinue?.addEventListener('click', () => {
    if (screenManager.isTransitioning()) return;
    console.log('[MVP] 继续游戏：读档逻辑待接入 save-manager');
    screenManager.show('screen-course-select');
  });

  // 战斗测试（接入验证用；后续由 BATTLE 阶段正式触发，这里先暴露菜单入口）
  const btnBattle = document.getElementById('btn-battle-test');
  btnBattle?.addEventListener('click', () => {
    if (screenManager.isTransitioning()) return;
    shootingLauncher.launch('INTJ', (result) => {
      // 结果回填主流程（后续据此发奖励 / 推进周目）
      const arr = gameState.get('shootingResults') || [];
      arr.push(result);
      gameState.set('shootingResults', arr);
      console.log('[战斗结果]', result);
    });
  });

  // 设置（MVP 占位）
  const btnSettings = document.getElementById('btn-settings');
  btnSettings?.addEventListener('click', () => {
    console.log('[MVP] 设置面板待实现');
  });

  // 课程选择 → 返回菜单
  const btnBack = document.getElementById('btn-course-back');
  btnBack?.addEventListener('click', () => {
    if (screenManager.isTransitioning()) return;
    screenManager.show('screen-menu');
  });

  // 战斗结算 → 返回菜单（并停止战斗引擎，释放 rAF / 键盘监听）
  const btnReturn = document.getElementById('btn-battle-return');
  btnReturn?.addEventListener('click', () => {
    shootingLauncher.stop();
    screenManager.show('screen-menu');
  });

  // 状态变更监听（MVP 占位：后续驱动 HUD / 数值面板刷新）
  gameState.onChange((key, value) => {
    console.debug('[state change]', key, value);
  });
  } catch (err) {
    if (window.__showFatal) window.__showFatal('init() 抛出异常: ' + (err && err.stack || err));
    else console.error(err);
  }
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', init);
} else {
  init();
}
