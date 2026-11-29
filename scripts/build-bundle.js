// 白蔷薇会战 v2 — 单文件 bundle 生成器
// 兼容不支持 ES Module 的 webview（如 WorkBuddy 内置预览面板）
// 源文件 js/*.js 保持 ES Module 形式（供扩展和真浏览器使用）；
// bundle 仅用于 webview / 教学演示。
const fs = require('fs');
const path = require('path');
const ROOT = path.resolve(__dirname, '..');
const OUT = path.join(ROOT, 'dist', 'wr-bundle.js');

const sources = [
  'js/game-state.js',
  'js/screen-manager.js',
  'js/save-manager.js',
  'js/asset-loader.js',
];

const exportToGlobal = {
  'js/game-state.js':     ['Phase', 'gameState'],
  'js/screen-manager.js': ['screenManager'],
  'js/save-manager.js':   ['saveManager'],
  'js/asset-loader.js':   ['assetLoader'],
};

function stripExport(src) {
  return src
    .replace(/^export\s+const\s+/gm, 'const ')
    .replace(/^export\s+class\s+/gm, 'class ')
    .replace(/^export\s+function\s+/gm, 'function ');
}

let out = '';
out += '// 白蔷薇会战 v2 — 单文件 bundle（兼容不支持 ES Module 的 webview）\n';
out += '// 自动生成于 ' + new Date().toISOString() + '\n';
out += '// 源 ES Module：js/*.js；本 bundle 把 export 挂到 window.__WR\n';
out += '/* eslint-disable */\n\n';
out += 'window.__WR = window.__WR || {};\n';

for (const rel of sources) {
  const abs = path.join(ROOT, rel);
  let src = fs.readFileSync(abs, 'utf8');
  src = stripExport(src);
  out += `\n/* ============== BEGIN ${rel} ============== */\n`;
  out += src + '\n';
  for (const name of exportToGlobal[rel] || []) {
    out += `window.__WR.${name} = ${name};\n`;
  }
  out += `/* ============== END ${rel} ============== */\n`;
}

// main.js 包装为 IIFE：从 window.__WR 注入依赖（避免与源 const 重名）
out += `\n/* ============== BEGIN js/main.js (wrapped in IIFE) ============== */\n`;
out += '(function(){\n';
let main = fs.readFileSync(path.join(ROOT, 'js/main.js'), 'utf8');
// 删掉 ESM import 行
main = main.replace(/^import\s+\{[^}]+\}\s+from\s+['"][^'"]+['"];\s*\n?/gm, '');
// 删掉 main.js 末尾的 if (document.readyState ...) 启动段（我们会在 IIFE 末尾统一启动）
main = main.replace(/if \(document\.readyState === 'loading'\) \{[\s\S]*?\} else \{[\s\S]*?init\(\);\s*\}/m, '');
out += main;
out += `\n// IIFE 内部从 window.__WR 注入依赖（避免与源 const 重名）\n`;
out += `const gameState = window.__WR.gameState;\n`;
out += `const Phase = window.__WR.Phase;\n`;
out += `const screenManager = window.__WR.screenManager;\n`;
out += `// shootingLauncher 由 shooting 子 bundle 注入（运行战斗时再加载），这里给 noop stub\n`;
out += `const shootingLauncher = window.__WR.shootingLauncher || (window.__WR.shootingLauncher = { launch: function(){ console.warn('shooting bundle 尚未加载，无法启动战斗'); }, stop: function(){} });\n`;
out += `// 启动 init()\n`;
out += `if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();\n`;
out += `})();\n`;
out += `/* ============== END js/main.js ============== */\n`;

fs.mkdirSync(path.dirname(OUT), { recursive: true });
fs.writeFileSync(OUT, out, 'utf8');
console.log('bundle written:', OUT, 'size=', out.length, 'bytes');
