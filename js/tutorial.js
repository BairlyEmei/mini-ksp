// ===== 新手引导系统 =====
(function () {
  "use strict";

  const TUTORIAL_KEY = "ksp_tutorial_done_v1";
  const STEPS = [
    { title: "欢迎来到迷你坎巴拉", content: "这是一款 2D 火箭建造与轨道飞行游戏。你将学习如何设计火箭、发射、入轨、建设空间站，并挑战更遥远的太空任务。" },
    { title: "1. 建造火箭", content: "在建造界面选择各级发动机、燃料箱数量。注意起飞推重比（TWR）必须大于 1，否则无法升空。未在科技树中研究的部件会被禁用。" },
    { title: "2. 载具类型与载荷", content: "可以选择卫星、探测器、载人飞船、货运飞船、着陆器、空间站模块、中继星等载具类型，预设会自动配置对应模块。也可以切回自定义手动调整。" },
    { title: "3. 发射与控制", content: "点击「发射」后，使用 ↑/W 增加油门，↓/S 减小油门，←/→ 或 A/D 旋转火箭。按空格进行级间分离。按 H 可开启自动入轨辅助。" },
    { title: "4. 入轨技巧", content: "离开大气层（70 km）后，逐渐转向水平方向加速。当近地点 Pe 高于 70 km 时，就进入了稳定轨道。" },
    { title: "5. 辅助功能", content: "按 T 切换 SAS（保持/速度/反速度/径向），按 E/Q 时间加速，按 P 暂停，按 M 打开轨道地图，按 . 打开全局地图，按 Z/X 缩放，按 O 打开显示设置。" },
    { title: "6. 进阶操控", content: "按 F 开启 RCS，使用 I/K/J/L 平移；按 V 开启精细操控；按 G 显示机动节点；按 Y 切换目标天体；按 [ / ] 切换在轨飞行器。" },
    { title: "7. 多次发射与空间站", content: "每次任务完成后，已部署的卫星、释放的空间站模块会永久保留。可以多次发射逐步建设星座和空间站。携带对接端口并低速接近目标即可自动对接。" },
    { title: "8. 科技与建筑", content: "完成任务获得 Science 和 Funds。在「科技树」中研究新部件，在「建筑升级」中提升发射台、跟踪站、任务控制等级。" },
    { title: "9. 挑战与目标", content: "打开「任务」面板可以查看循序渐进的主线挑战：起飞、穿大气、入轨、环游、月球飞掠、逃逸、三级火箭、RCS 机动、空间站、中继星等。祝你好运！" },
  ];

  let stepIndex = 0;

  function isDone() {
    try {
      return localStorage.getItem(TUTORIAL_KEY) === "1";
    } catch (e) {
      return false;
    }
  }

  function setDone() {
    try {
      localStorage.setItem(TUTORIAL_KEY, "1");
    } catch (e) {}
  }

  function render() {
    const step = STEPS[stepIndex];
    const content = document.getElementById("tutorialContent");
    if (!content) return;
    content.innerHTML = "<h3 style='color:#ffd27e; margin-bottom:8px'>" + step.title + "</h3>"
      + "<div style='color:#dbe4ff'>" + step.content + "</div>"
      + "<div style='color:#7e93b5; margin-top:12px'>第 " + (stepIndex + 1) + " / " + STEPS.length + " 步</div>";
    const prev = document.getElementById("tutorialPrev");
    const next = document.getElementById("tutorialNext");
    if (prev) prev.style.visibility = stepIndex === 0 ? "hidden" : "visible";
    if (next) next.textContent = stepIndex === STEPS.length - 1 ? "完成" : "下一步";
  }

  function openTutorial() {
    stepIndex = 0;
    render();
    openPanel("tutorialPanel");
  }

  function closeTutorial() {
    closePanel("tutorialPanel");
    setDone();
  }

  function next() {
    if (stepIndex < STEPS.length - 1) {
      stepIndex++;
      render();
    } else {
      closeTutorial();
    }
  }

  function prev() {
    if (stepIndex > 0) {
      stepIndex--;
      render();
    }
  }

  function init() {
    const openBtn = document.getElementById("tutorialBtn");
    if (openBtn) openBtn.addEventListener("click", openTutorial);
    const nextBtn = document.getElementById("tutorialNext");
    const prevBtn = document.getElementById("tutorialPrev");
    const skipBtn = document.getElementById("tutorialSkip");
    if (nextBtn) nextBtn.addEventListener("click", next);
    if (prevBtn) prevBtn.addEventListener("click", prev);
    if (skipBtn) skipBtn.addEventListener("click", closeTutorial);
    // 首次访问自动打开（等进入游戏后）
    if (!isDone()) {
      const tryOpen = () => setTimeout(openTutorial, 300);
      const entry = document.getElementById("entryScreen");
      if (entry && entry.style.display !== "none") {
        window.addEventListener("gameEntered", tryOpen);
      } else {
        tryOpen();
      }
    }
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
