---
name: ksp-like-game
description: "开发《迷你坎巴拉太空计划》2D/3D 太空沙盒项目的统一工作流、UI 风格、模块添加规范、手册维护与 Git 分支策略。"
tags: [ksp, game, javascript, threejs, canvas, ui, manual, git]
platforms: [linux, macos, windows]
---

# 迷你坎巴拉太空计划 — 项目开发 Skill

## 何时使用
- 需要在本项目中新增/修改游戏功能、3D 模块、UI、手册或任务系统。
- 需要保持与其他会话一致的开发风格和提交规范。
- 需要判断某个大型功能应该直接开发还是开分支开发。

## 项目本质
这是一个**纯前端、无构建步骤**的太空沙盒游戏：

- `index.html` 是唯一入口。
- `js/game.js` 负责 2D 主游戏、物理、存档、科技树、任务。
- `js/designer3d.js` 负责 3D 组装与仿真工作台。
- `js/manual.js` 负责 F1 说明手册。
- `js/tutorial.js` 负责新手引导。
- `vendor/three.min.js` 是本地 Three.js，必须保持离线可用。
- `assets/textures/` 存放本地皮肤纹理，禁止依赖外网。

## 核心开发原则

### 1. 保持离线可用
- 禁止引入需要联网的 CDN 资源。
- 新资源放入 `vendor/` 或 `assets/` 并本地引用。
- 所有 JS 必须能在 `file://` 或本地 HTTP 服务器下运行。

### 2. UI 风格统一
- 使用现有科幻暗色风格：深蓝黑背景、霓虹青 `#00e5ff`、科技蓝 `#4d9fff`、紫罗兰 `#b388ff`。
- 面板统一使用 `.panel`、`.card`、`.launchBtn`、`.mini-btn`、`.action-btn` 等现有类。
- 新增 UI 前先查看 `css/style.css`，尽量复用而不是新造风格。
- 面板/弹窗必须设置合适 `z-index`：普通面板 20~40，手册 80，自动存档轻提示 70。
- 弹窗若使用 flex 布局，打开时手动设置 `style.display = "flex"`，不要被通用 `openPanel()` 的 `block` 覆盖。

### 3. 数据驱动与模块注册
- 3D 部件统一在 `js/designer3d.js` 的 `PART_DEFS` 中注册。
- 每个部件至少包含：`name / cat / icon / mass / fuel / height / radius / color / desc / usage / combo / need`。
- 若部件需要科技解锁，添加 `tech` 字段。
- 新增部件后必须同步：
  - 模块库分组 `AXIAL_GROUP` / `SIDE_GROUP`
  - 3D 网格生成 `createPartMesh()`
  - 2D 兼容映射 `partIdToEngineId` / `applyToLaunch`（如需要）
  - 说明手册“组装模块大全”
  - 新手教程/模块详情如需要
- **任何新载荷/新载具类型必须同步创建主视图显示图标**：
  - 在 `js/game.js` 的 `getVesselIconType()` 中注册类型映射。
  - 在 `js/game.js` 的 `drawVesselIcon()` 中绘制对应图标（火箭 / 卫星 / 空间舱段 / 通用模块等）。
  - 主视图（非地图）中非受控物体可见时使用该图标；轨道地图 / 全局地图 / 小地图中仍统一用点标记。

### 4. 2D ↔ 3D 双向同步
- 3D 是完整设计器，2D 是简化投影。
- `loadCurrentDesign()`：2D → 3D。
- `applyToLaunch()`：3D → 2D，必须经过 `get2DCompatProblems()` 校验。
- 沙盒模式只允许“测试”未解锁/超限设计；**应用到 2D 时仍必须按真实科技树和 2D 限制拦截**。
- 增加新部件/新模块时，必须检查 2D 配置能否表达；不能表达的要给出兼容性提示或阻断。

### 5. 用户可见功能必须更新手册
- 任何新增模块、机制、快捷键、操作方式，都必须同步更新：
  - `js/manual.js` 的 `SECTIONS`
  - `README.md`
  - `ROADMAP.md`
- 手册是“说明书级别”，要包含：用途、操作、物理/参数、模块说明、快捷键、常见问题。
- 新手教程 `js/tutorial.js` 中如果涉及关键玩法，也要补充图文步骤。

### 6. 测试与验证
- 每次改动后至少执行：
  ```bash
  node --check js/*.js
  ```
- 启动本地服务器：
  ```bash
  python3 -m http.server 8123
  ```
- 手动/无头浏览器验证：
  - 打开 2D 建造台
  - 打开 3D 组装
  - 测试新增模块的添加、碰撞、涂装、点火、发射仿真
  - 按 F1 打开手册检查新内容
- 如果修改了物理/轨道相关，验证自动入轨演示、级分离、HUD 数据。

### 7. Git 提交规范
- 每个功能/修复独立提交，提交信息用中文，格式：
  ```
  类型：简要说明

  - 细节 1
  - 细节 2
  ```
  类型包括：新增、修复、完善、重构、文档、测试。
- 提交前检查：
  ```bash
  git status
  git diff
  ```
- 提交后确认工作区干净。

### 8. 大型功能必须开分支
- 以下类型必须新建分支开发，测试成功后再合并回 `main`：
  - 恒星系 / 多恒星系统
  - 新行星 / 新天体系统
  - 新的大型游戏板块（生涯大改、任务编辑器、多人、Mod 系统等）
  - 涉及存档结构升级的大改动
- 分支命名：
  ```bash
  git checkout -b feat/star-system
  git checkout -b feat/new-planet
  git checkout -b feat/career-overhaul
  ```
- 分支开发完成后：
  ```bash
  git checkout main
  git pull --ff-only
  git merge --no-ff feat/xxx
  git push
  ```
- 合并前必须：
  - 本地全量测试通过
  - README/ROADMAP/手册已更新
  - 与 main 无冲突

### 9. 自动存档与轻提示
- 自动存档提示使用右下角 `.auto-save-toast`，不要用居中大字消息。
- 任何新的非关键提示优先使用轻量 toast 或角落提示。

### 10. 3D 工作台扩展规范
- 新增 3D 测试模式时：
  - 静态点火测试显示：速度、轨迹、姿态、理论加速度。
  - 发射仿真显示：时间、时间加速、高度、速度、姿态、质量、当前级、燃料、推力、轨道参数。
- 新增预制火箭时：
  - 放入 `PRESETS`，确保结构合理、无碰撞、可运行。
  - 载入时自动进入沙盒模式。
- 新增涂装时：
  - 在 `SKIN_DEFS` 注册，纹理放 `assets/textures/`。
  - 纹理建议转成 512×512 灰度后按主题着色，避免偏色。
  - 加载纹理后必须设置 `tex.encoding = THREE.sRGBEncoding`，否则颜色贴图会渲染成黑色/过暗。

## 工作流程示例：新增一个 3D 模块
1. 阅读 `PART_DEFS` 和 `createPartMesh()`。
2. 在 `PART_DEFS` 添加部件定义（含详细说明字段）。
3. 在 `createPartMesh()` 添加 3D 网格。
4. 加入 `AXIAL_GROUP` / `SIDE_GROUP`。
5. 若与 2D 有关，更新映射与兼容检查。
6. 在 `manual.js` 的“组装模块大全”添加表格行。
7. 在 `README.md` / `ROADMAP.md` 记录。
8. 运行 `node --check` 和本地服务器测试。
9. 提交 Git。

## 工作流程示例：新增大型天体系统
1. 从 `main` 创建分支：`git checkout -b feat/star-system`。
2. 在 `data/star_system.js` 扩展数据接口。
3. 修改 `game.js` 物理/轨道/渲染。
4. 更新手册、README、ROADMAP。
5. 本地充分测试（入轨、转移、切换天体、存档兼容）。
6. 合并回 `main`。
