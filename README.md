# 白蔷薇会战（网页版 v2）

<img src="examples/readme-preview.webp" alt="白蔷薇会战场景素材" width="100%">

校园军事学院题材的「视觉小说 + 模拟经营」网页游戏，原生 HTML / CSS / JavaScript，不需要构建。

## 运行

```bash
node server.js
```

打开 `http://127.0.0.1:3000/`；也可用任意静态服务器托管根目录。

## 目录

| 路径 | 内容 |
|---|---|
| `index.html` | 入口 |
| `js/` | 游戏逻辑、状态机、对话、战斗 |
| `css/` | 样式 |
| `data/` | 配置、课程、角色数据 |
| `assets/` | 图片、音频、字体 |
| `scripts/` | 构建/检查脚本 |
| `examples/preview/` | 少量预览图 |

## 玩法

- 周循环 7 阶段状态机。
- 课程选择、角色关系、战斗小游戏。
- 素材集中在 `assets/`，数据在 `data/`。

## 未包含

- `dist/`：打包产物。
- `assets/` 中的绝大部分图片（原目录约 192MB，只保留少量预览）。
- Godot 原版工程。

## 许可证

代码采用 MIT License，见 `LICENSE`。角色、立绘、音乐等素材按各自来源授权，请勿直接商用。