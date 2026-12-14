// ===== 游戏说明手册 =====
// 按 F1 或点击「手册」打开；可在任何界面使用。
(function () {
  "use strict";

  const SECTIONS = [
    {
      id: "intro",
      title: "游戏简介",
      icon: "",
      html: `
        <h2>游戏简介</h2>
        <p>《迷你坎巴拉太空计划》是一款极简风格的太空工程沙盒游戏。你可以在 2D 建造台中快速设计火箭，也可以在独立的 3D 组装与仿真工作台中自由堆叠模块、检查质心/推力线、进行点火测试、发射弹道仿真和自动入轨演示。</p>
        <p>游戏的核心循环是：<b>设计火箭 → 发射 → 入轨/着陆 → 部署载荷/空间站 → 获取资金与科学 → 解锁科技 → 设计更强大的火箭</b>。</p>
        <div class="note">本作同时包含 2D 主游戏与 3D 独立子版块。两者共享火箭设计数据，但 3D 工作台更强调自由组装与仿真验证。</div>
      `
    },
    {
      id: "goal",
      title: "基本目标",
      icon: "",
      html: `
        <h2>基本目标</h2>
        <h3>短期目标</h3>
        <ul>
          <li>建造一枚推重比 &gt; 1 的火箭并成功发射。</li>
          <li>穿过大气层（70 km），进入稳定近地轨道。</li>
          <li>部署卫星载荷，完成首次入轨任务。</li>
        </ul>
        <h3>中期目标</h3>
        <ul>
          <li>研究科技，解锁大型发动机、助推器、载人任务、先进部件。</li>
          <li>前往 Muna / Minmus / Duna，完成飞掠、入轨或着陆。</li>
          <li>建立空间站、中继网络，在轨自动产出科学点数。</li>
        </ul>
        <h3>长期目标</h3>
        <ul>
          <li>完成主线任务、成就与生涯挑战。</li>
          <li>用 3D 工作台设计并验证复杂多级火箭。</li>
          <li>在沙盒模式中自由测试所有模块，直到能稳定入轨。</li>
        </ul>
      `
    },
    {
      id: "physics",
      title: "物理定律",
      icon: "",
      html: `
        <h2>物理定律与单位</h2>
        <h3>常用单位</h3>
        <table>
          <tr><th>量</th><th>单位</th><th>说明</th></tr>
          <tr><td>质量</td><td>t（吨）</td><td>火箭/航天器总质量（含燃料）</td></tr>
          <tr><td>干质量</td><td>t</td><td>不含燃料的结构/发动机/载荷质量</td></tr>
          <tr><td>推力</td><td>kN</td><td>发动机产生的推力</td></tr>
          <tr><td>比冲 Isp</td><td>s</td><td>发动机效率，越高越省燃料</td></tr>
          <tr><td>速度</td><td>m/s</td><td>飞行速度，HUD 中显示</td></tr>
          <tr><td>Δv</td><td>m/s</td><td>速度增量预算，决定能完成多少机动</td></tr>
          <tr><td>高度/距离</td><td>km</td><td>距行星表面高度</td></tr>
          <tr><td>时间</td><td>s</td><td>任务时间</td></tr>
          <tr><td>角度</td><td>°</td><td>火箭姿态角/轨道倾角等</td></tr>
        </table>

        <h3>天体参数</h3>
        <table>
          <tr><th>天体</th><th>半径 (km)</th><th>轨道半径 (km)</th><th>μ (km³/s²)</th><th>大气高度 (km)</th><th>自转周期</th><th>同步轨道高度 (km)</th></tr>
          <tr><td>母星</td><td>600</td><td>-</td><td>3528</td><td>70</td><td>6 h</td><td>约 2868</td></tr>
          <tr><td>Muna</td><td>80</td><td>1200</td><td>18</td><td>0</td><td>约 1.22 h（潮汐锁定）</td><td>约 127</td></tr>
          <tr><td>Minmus</td><td>60</td><td>1700</td><td>8</td><td>0</td><td>约 2.06 h（潮汐锁定）</td><td>约 163</td></tr>
          <tr><td>Duna</td><td>120</td><td>4200</td><td>50</td><td>15</td><td>8 h</td><td>约 897</td></tr>
        </table>

        <h3>发动机参数</h3>
        <table>
          <tr><th>发动机</th><th>质量 (t)</th><th>推力 (kN)</th><th>比冲 (s)</th></tr>
          <tr><td>小型发动机</td><td>0.4</td><td>70</td><td>300</td></tr>
          <tr><td>中型发动机</td><td>1.0</td><td>180</td><td>320</td></tr>
          <tr><td>大型发动机</td><td>2.5</td><td>450</td><td>310</td></tr>
          <tr><td>离子推进器</td><td>0.3</td><td>2</td><td>1200</td></tr>
          <tr><td>固体助推器</td><td>干 0.5 + 燃料 3.0</td><td>120</td><td>240</td></tr>
        </table>

        <h3>常用物理量说明</h3>
        <ul>
          <li><b>质量流量</b>：发动机每秒消耗的燃料量，单位 t/s，由推力与比冲决定：ṁ = F / (Isp × g₀)。</li>
          <li><b>推重比 TWR</b>：推力与重力的比值。TWR &gt; 1 才能起飞；入轨过程中建议保持 TWR &gt; 1.2~1.5。</li>
          <li><b>Δv</b>：火箭能做多少速度变化，是所有任务规划的“预算”。</li>
          <li><b>近地点 Pe / 远地点 Ap</b>：椭圆轨道上离天体最近/最远的点。</li>
          <li><b>离心率 e</b>：0 为圆轨道，0&lt;e&lt;1 为椭圆，e≥1 为逃逸轨道。</li>
          <li><b>轨道周期 T</b>：绕一圈所需时间。</li>
        </ul>

        <h3>核心公式</h3>
        <ul>
          <li><b>推重比</b>：TWR = F / (m × g₀)，其中 F 为总推力，m 为总质量。</li>
          <li><b>质量流量</b>：ṁ = F / (Isp × g₀)。</li>
          <li><b>火箭方程</b>：Δv = Isp × g₀ × ln(m₀ / m₁)，m₀ 为初始质量，m₁ 为最终质量。</li>
          <li><b>重力加速度</b>：g = μ / r²，r 为到天体中心的距离。</li>
          <li><b>圆轨道速度</b>：v = √(μ / r)。</li>
          <li><b>逃逸速度</b>：v<sub>esc</sub> = √(2μ / r)。</li>
          <li><b>活力公式（vis-viva）</b>：v² = μ(2/r − 1/a)，a 为轨道半长轴。</li>
          <li><b>轨道周期</b>：T = 2π√(a³ / μ)。</li>
          <li><b>轨道能量</b>：ε = v²/2 − μ/r = −μ/(2a)。ε &lt; 0 为椭圆轨道，ε ≥ 0 为逃逸轨道。</li>
          <li><b>近/远点</b>：Pe = a(1−e)，Ap = a(1+e)。</li>
        </ul>

        <h3>常用参考值</h3>
        <ul>
          <li>母星近地轨道速度：约 2.3 km/s（70 km 轨道）。</li>
          <li>母星逃逸速度（地表）：约 3.43 km/s（√(2×3528/600)）。</li>
          <li>入轨最低 Δv 参考：约 3500 m/s（含重力/阻力损耗）。</li>
          <li>Muna 转移窗口参考：先入 70 km 近地轨道，再在近地点加速进入转移轨道。</li>
        </ul>

        <div class="tip">入轨的关键不是“飞得高”，而是在足够高度获得足够水平速度，让近地点高于大气层。</div>
      `
    },
    {
      id: "controls",
      title: "操作说明",
      icon: "",
      html: `
        <h2>操作说明</h2>
        <h3>建造界面</h3>
        <ul>
          <li>选择载具类型、附加部件、第一/二/三级发动机与燃料箱数量。</li>
          <li>点击「发射」将火箭放置到发射台并进入轨道视图，按 ↑ 加大油门起飞。</li>
          <li>「存设计 / 读设计」保存与读取火箭设计。</li>
          <li>「3D 组装」进入 3D 自由组装与仿真工作台。</li>
          <li>「手册」打开本说明手册。</li>
        </ul>
        <h3>飞行键位</h3>
        <table>
          <tr><th>按键</th><th>功能</th></tr>
          <tr><td>↑ / W</td><td>增加油门</td></tr>
          <tr><td>↓ / S</td><td>减小油门</td></tr>
          <tr><td>← / → / A / D</td><td>旋转火箭姿态</td></tr>
          <tr><td>空格</td><td>级间分离 / 3D 中触发点火测试</td></tr>
          <tr><td>T</td><td>切换 SAS</td></tr>
          <tr><td>E / Q</td><td>增加 / 减小时间加速（最高 x64）</td></tr>
          <tr><td>P</td><td>暂停 / 继续</td></tr>
          <tr><td>R</td><td>轨道视图 / 建造视图切换（发射台附近仍有飞行中的航天器时暂时无法回建造）</td></tr>
          <tr><td>M</td><td>轨道地图 / 飞行视角</td></tr>
          <tr><td>Z / X</td><td>缩小 / 放大</td></tr>
          <tr><td>F</td><td>RCS 开关</td></tr>
          <tr><td>V</td><td>精细操控模式</td></tr>
          <tr><td>I / K / J / L</td><td>RCS 平移</td></tr>
          <tr><td>B</td><td>部署卫星载荷 / 释放模块 / 在轨载荷任务</td></tr>
          <tr><td>H</td><td>自动驾驶 / 手动</td></tr>
          <tr><td>G</td><td>机动节点规划</td></tr>
          <tr><td>Y</td><td>切换目标天体</td></tr>
          <tr><td>双击 Tab / [ / ]</td><td>切换并真正控制飞行器 / 在轨载荷</td></tr>
          <tr><td>/</td><td>打开在轨飞行器列表</td></tr>
          <tr><td>1 ~ 9</td><td>在轨道视图或列表中快速切换到对应编号飞行器</td></tr>
          <tr><td>.</td><td>全局地图</td></tr>
          <tr><td>C</td><td>成就 / 记录</td></tr>
          <tr><td>U</td><td>科技树</td></tr>
          <tr><td>O</td><td>显示设置</td></tr>
          <tr><td>Esc</td><td>关闭当前面板 / 手册</td></tr>
          <tr><td>F1</td><td>打开 / 关闭说明手册（任何界面可用）</td></tr>
        </table>
        <h3>3D 工作台操作</h3>
        <table>
          <tr><th>操作</th><th>方式</th></tr>
          <tr><td>旋转视角</td><td>鼠标左键拖拽</td></tr>
          <tr><td>缩放</td><td>滚轮</td></tr>
          <tr><td>平移视角</td><td>鼠标右键拖拽</td></tr>
          <tr><td>选择部件</td><td>左键点击 3D 模型或装配树</td></tr>
          <tr><td>添加模块</td><td>点击模块库，或拖拽模块到 3D 视口</td></tr>
          <tr><td>调整堆叠顺序</td><td>装配树中拖拽轴向部件</td></tr>
          <tr><td>点火测试</td><td>点击「测试点火」或按空格</td></tr>
          <tr><td>发射仿真</td><td>点击「发射仿真」</td></tr>
          <tr><td>自动入轨演示</td><td>点击「自动入轨测试」</td></tr>
          <tr><td>退出测试/仿真</td><td>点击「⏹ 退出测试」或按 Esc</td></tr>
        </table>
      `
    },
    {
      id: "workbench",
      title: "3D 工作台指南",
      icon: "",
      html: `
        <h2>3D 工作台指南</h2>
        <p>3D 工作台是独立的自由组装与仿真子版块，适合验证复杂设计、学习模块配合、进行沙盒测试。</p>
        <h3>基本操作</h3>
        <ul>
          <li>左侧模块库：点击或拖拽到 3D 视口添加模块。</li>
          <li>装配树：点击选择、拖拽排序、上移/下移、删除。</li>
          <li>3D 视口：左键旋转、滚轮缩放、右键平移、左键点选部件。</li>
          <li>右侧面板：查看选中部件详情、总体参数、涂装、测试操作。</li>
        </ul>
        <h3>辅助可视化</h3>
        <ul>
          <li>🟡 黄色球体：当前装配体质心。</li>
          <li>🔵 蓝色线 + 箭头：推力线。</li>
          <li>💥 红色线框：部件冲突/重叠。</li>
        </ul>
        <h3>测试功能</h3>
        <ul>
          <li><b>点火测试</b>：静态试车，显示速度/轨迹/姿态/理论加速度。</li>
          <li><b>级分离测试</b>：验证多级分离逻辑。</li>
          <li><b>发射仿真</b>：真实弹道仿真，包含燃料消耗、重力、阻力、级间分离。</li>
          <li><b>自动入轨演示</b>：时间加速可在 x2 / x4 / x8 / x16 / x32 / x64 间随时调节（默认 x8），可用新游戏的默认设计测试。预计远地点达到 95 km 后，火箭会调整爬升速度并沿切线加速。近地点超过 70 km 且轨道闭合时，发动机关机并进入巡航演示。</li>
        </ul>
        <h3>沙盒模式</h3>
        <ul>
          <li>开启后所有模块可用，不受科技树限制。</li>
          <li>适合测试 3 级以上、多发动机、非常规载荷等设计。</li>
          <li>载入预制火箭时会自动开启沙盒模式。</li>
        </ul>
        <h3>与 2D 配置同步</h3>
        <ul>
          <li>「读取当前设计」：从 2D 建造台导入。</li>
          <li>「应用到发射配置」：将 3D 设计写回 2D 并可直接发射。</li>
          <li>2D 兼容性检查会提示无法无损映射的内容。</li>
        </ul>
      `
    },
    {
      id: "attitude",
      title: "推荐姿态控制方案",
      icon: "",
      html: `
        <h2>推荐姿态控制方案</h2>
        <h3>1. 大气层内垂直上升（0 ~ 10 km）</h3>
        <ul>
          <li>保持火箭基本垂直，减少空气阻力侧向损耗。</li>
          <li>油门建议 100%，直到穿过最稠密大气。</li>
          <li>可开启 SAS 保持姿态。</li>
        </ul>
        <h3>2. 重力转向（10 ~ 40 km）</h3>
        <ul>
          <li>离开低空后缓慢向水平方向压坡度。</li>
          <li>推荐俯仰角从 90° 逐渐转向 45°，再转向 20°。</li>
          <li>目的是把推力从“对抗重力”逐步转为“增加水平速度”。</li>
        </ul>
        <h3>3. 入轨加速（40 km ~ 70 km+）</h3>
        <ul>
          <li>接近大气层顶时，重点增加水平速度。</li>
          <li>当近地点 Pe 高于 70 km，即可关闭发动机进入轨道。</li>
          <li>推荐使用自动入轨辅助（H）作为参考。</li>
        </ul>
        <h3>4. 轨道机动</h3>
        <ul>
          <li>远地点加速可抬高近地点；近地点加速可抬高远地点。</li>
          <li>使用机动节点（G）规划 Δv。</li>
        </ul>
        <h3>5. 交会对接</h3>
        <ul>
          <li>先让轨道与目标接近，再使用 RCS（F 开启，I/K/J/L 平移）。</li>
          <li>低速接近目标后会自动对接。</li>
          <li>精细操控模式（V）可提高控制精度。</li>
        </ul>
        <h3>6. 着陆</h3>
        <ul>
          <li>使用反推减速，保持垂直速度可控。</li>
          <li>着陆架用于缓冲；着陆前速度越低越安全。</li>
        </ul>
        <div class="tip">3D 工作台的发射仿真会自动执行“垂直上升 → 重力转向 → 入轨”的简化方案，可作为设计验证参考。</div>
      `
    },
    {
      id: "orbits",
      title: "轨道类型图解",
      icon: "",
      html: `
        <h2>三种轨道图解</h2>
        <p>理解三种基本轨道是玩好本游戏的关键：<b>环绕轨道</b>、<b>逃逸（转移）轨道</b>、<b>降落轨道</b>。</p>
        <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(240px,1fr));gap:12px;margin-top:12px">
          <div style="background:#0d1626;border:1px solid #2d4a75;border-radius:10px;padding:10px">
            <div style="color:#9fe8ff;font-weight:bold;margin-bottom:6px">环绕轨道</div>
            <svg viewBox="0 0 260 170" style="width:100%;background:#0a1428;border-radius:8px">
              <defs>
                <marker id="arrowOrbitManual" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="10" markerHeight="10" markerUnits="userSpaceOnUse" orient="auto">
                  <path d="M 0 0 L 10 5 L 0 10 z" fill="#fff"/>
                </marker>
              </defs>
              <ellipse cx="132" cy="85" rx="100" ry="55" fill="none" stroke="#00e5ff" stroke-width="2.5"/>
              <circle cx="52" cy="85" r="22" fill="#1a3a5a" stroke="#4d9fff" stroke-width="2"/>
              <circle cx="32" cy="85" r="4" fill="#7dff9a"/><text x="4" y="80" fill="#7dff9a" font-size="10">Pe</text><text x="4" y="92" fill="#7dff9a" font-size="8">近地点</text>
              <circle cx="232" cy="85" r="4" fill="#ffd27e"/><text x="240" y="36" text-anchor="end" fill="#ffd27e" font-size="10">Ap 远地点</text>
              <circle cx="82" cy="37.4" r="3.5" fill="#fff" stroke="#0a1428" stroke-width="1"/>
              <path d="M 82 37.4 L 105 30.4" fill="none" stroke="#fff" stroke-width="2" marker-end="url(#arrowOrbitManual)"/>
              <text x="44" y="22" fill="#fff" font-size="9">飞行器</text>
              <text x="118" y="20" fill="#fff" font-size="9">飞行方向</text>
            </svg>
            <div style="color:#c6d6f0;font-size:13px;margin-top:6px">火箭围绕行星做椭圆/近圆运动，近地点 Pe 高于大气层（70 km）。</div>
            <div style="color:#ffd27e;font-size:13px;margin-top:4px">操作：离开大气层后水平加速，直到 Pe &gt; 70 km 即可入轨。</div>
          </div>
          <div style="background:#0d1626;border:1px solid #2d4a75;border-radius:10px;padding:10px">
            <div style="color:#9fe8ff;font-weight:bold;margin-bottom:6px">逃逸（转移）轨道</div>
            <svg viewBox="0 0 260 170" style="width:100%;background:#0a1428;border-radius:8px">
              <defs>
                <marker id="arrowEscapeManual" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="10" markerHeight="10" markerUnits="userSpaceOnUse" orient="auto">
                  <path d="M 0 0 L 10 5 L 0 10 z" fill="#ffb347"/>
                </marker>
              </defs>
              <circle cx="70" cy="95" r="22" fill="#1a3a5a" stroke="#4d9fff" stroke-width="2"/>
              <circle cx="70" cy="95" r="50" fill="none" stroke="#2a4a6a" stroke-width="1.2" stroke-dasharray="4 5"/>
              <path d="M 70 45 C 110 45, 160 25, 240 5" fill="none" stroke="#ffb347" stroke-width="2.5" marker-end="url(#arrowEscapeManual)"/>
              <circle cx="70" cy="45" r="4" fill="#ffd27e" stroke="#fff" stroke-width="1"/>
              <text x="126" y="58" fill="#ffd27e" font-size="10">加速点</text>
              <text x="160" y="40" fill="#ffb347" font-size="10">逃逸/转移方向</text>
            </svg>
            <div style="color:#c6d6f0;font-size:13px;margin-top:6px">速度超过逃逸速度，或沿转移轨道飞向 Muna / Minmus / Duna。</div>
            <div style="color:#ffd27e;font-size:13px;margin-top:4px">操作：在近地点沿速度方向加速，直到轨道变为双曲线/转移轨道。</div>
          </div>
          <div style="background:#0d1626;border:1px solid #2d4a75;border-radius:10px;padding:10px">
            <div style="color:#9fe8ff;font-weight:bold;margin-bottom:6px">降落轨道</div>
            <svg viewBox="0 0 260 180" style="width:100%;background:#0a1428;border-radius:8px">
              <defs>
                <marker id="arrowLandManual" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="10" markerHeight="10" markerUnits="userSpaceOnUse" orient="auto">
                  <path d="M 0 0 L 10 5 L 0 10 z" fill="#ff6b6b"/>
                </marker>
              </defs>
              <circle cx="130" cy="165" r="60" fill="#1a3a5a" stroke="#4d9fff" stroke-width="2"/>
              <circle cx="130" cy="165" r="85" fill="none" stroke="#00e5ff" stroke-width="1.5" stroke-dasharray="5 5"/>
              <path d="M 130 80 C 100 82, 80 105, 80 135" fill="none" stroke="#ff6b6b" stroke-width="2.5" marker-end="url(#arrowLandManual)"/>
              <circle cx="130" cy="80" r="5" fill="#fff"/><text x="136" y="76" fill="#fff" font-size="10">反向减速</text>
              <text x="10" y="122" fill="#ff6b6b" font-size="9">进入大气</text>
              <text x="10" y="134" fill="#ff6b6b" font-size="9">接近表面</text>
            </svg>
            <div style="color:#c6d6f0;font-size:13px;margin-top:6px">从轨道上反向减速，使近地点降低并最终接触地表。</div>
            <div style="color:#ffd27e;font-size:13px;margin-top:4px">操作：在远地点反向点火降低近地点，接近表面前垂直减速着陆。</div>
          </div>
        </div>
        <div class="note">提示：三种轨道之间可以互相转换。环绕轨道加速 → 逃逸/转移轨道；转移轨道反向减速 → 环绕目标天体；环绕轨道持续减速 → 降落轨道。</div>
      `
    },
    {
      id: "mechanics",
      title: "游戏机制",
      icon: "",
      html: `
        <h2>游戏机制</h2>
        <h3>生涯资源</h3>
        <table>
          <tr><th>资源</th><th>作用</th></tr>
          <tr><td>💰 资金</td><td>升级建筑、执行任务消耗</td></tr>
          <tr><td>🔬 科学</td><td>研究科技树解锁新部件</td></tr>
          <tr><td>⭐ 声望</td><td>生涯进度与成就表现</td></tr>
        </table>
        <h3>科技树</h3>
        <ul>
          <li>固体推进：固体助推器。</li>
          <li>先进火箭技术：大型发动机、第三级。</li>
          <li>卫星技术：卫星载荷。</li>
          <li>载人航天：载人任务。</li>
          <li>先进部件：整流罩、着陆架、太阳能板、对接端口、科学仪器、天线、RCS 燃料箱。</li>
        </ul>
        <h3>建筑升级</h3>
        <ul>
          <li>发射台：提高可发射总质量上限。</li>
          <li>跟踪站：增强轨道与卫星追踪。</li>
          <li>任务控制：解锁更多任务与合同。</li>
        </ul>
        <h3>任务 / 成就</h3>
        <ul>
          <li>主线任务逐步引导你完成发射、入轨、登月、空间站等目标。</li>
          <li>成就会记录首次发射、入轨、逃逸、极速、时间加速、月球飞掠、设计师等里程碑。</li>
        </ul>
        <h3>存档</h3>
        <ul>
          <li>游戏启动后先进入“新建游戏 / 读取存档”选择界面，再进入建造台。</li>
          <li>手动存档：10 个显式存档位，每个都显示时间、发射次数、资金、科学、在轨载荷等信息，可读取 / 覆盖保存 / 删除。</li>
          <li>自动存档：关键事件自动保存 + 每 60 秒临时存档；可在开始界面或存档管理中读取。</li>
          <li>自动存档使用右下角轻提示，不打断游戏。</li>
        </ul>
        <h3>多天体系统</h3>
        <ul>
          <li>Muna、Minmus、Duna 参与引力场。</li>
          <li>地图视图显示 SOI 引力影响球。</li>
          <li>不同天体有不同半径、引力、大气与任务难度。</li>
        </ul>
        <h3>在轨资产与多飞行器控制</h3>
        <ul>
          <li>游戏默认先进入建造台，按 <b>R</b> 可切换到轨道视图。新存档的发射台为空，需在建造页面建造并“发射”后，火箭才会出现在发射台。</li>
          <li>轨道视图左侧 HUD 顶部有小地图，实时显示星体、火箭和载荷位置，并高亮当前操纵对象。</li>
          <li>在轨道视图中，未受控制的火箭/载荷会按原有轨道状态继续运动；离开轨道视图后全部暂停。</li>
          <li>着陆或坠毁的航天器会随天体表面移动。按 <b>R</b> 返回建造后，它们仍在 <b>/</b> 列表里，默认不参与切换。点击「恢复」可重新选中，坠毁状态会保留。</li>
          <li>切换或读档后，每艘航天器会保留自己的 SAS 模式与保持角度、RCS、精细操控、自动驾驶和忽略设置。</li>
          <li>可部署卫星、建立空间站、中继网络。</li>
          <li>在轨载荷自带小型推进器与 RCS 燃料，可用 <b>双击 Tab</b>（或 <b>[ / ]</b>）切换控制权，进行变轨、对接、着陆等操作。</li>
          <li>返回建造界面后，停放的火箭和在轨载荷仍可通过 <b>双击 Tab</b>、<b>[ / ]</b> 或 <b>M</b> 重新接管。</li>
          <li>载荷需要通信链路才能远程操控：自带天线可直连，中继星可扩大覆盖，低轨可被跟踪站覆盖。</li>
          <li>科学模块在轨自动产出 Science；控制科学载荷时按 <b>B</b> 可手动执行科学实验并获得额外 Science。</li>
          <li>对接端口 + RCS 可实现交会对接与模块合并。</li>
        </ul>
      `
    },
    {
      id: "modules",
      title: "组装模块大全",
      icon: "",
      html: `
        <h2>组装模块大全</h2>
        <p>3D 工作台提供两类模块：<b>轴向主体</b>（上下堆叠）和 <b>侧挂/径向</b>（捆绑在主体周围）。</p>
        <h3>轴向模块</h3>
        <table>
          <tr><th>模块</th><th>用途</th><th>是否必要</th></tr>
          <tr><td>控制舱</td><td>无人/通用控制核心，提供飞控与遥测</td><td>必需（至少一个）</td></tr>
          <tr><td>载人指令舱</td><td>载人任务控制舱</td><td>载人任务必需</td></tr>
          <tr><td>燃料箱</td><td>储存推进剂</td><td>必需（有发动机就需要）</td></tr>
          <tr><td>大型燃料箱</td><td>更大容量，适合重型运载</td><td>可选</td></tr>
          <tr><td>小型发动机</td><td>上面级/真空段发动机</td><td>推荐</td></tr>
          <tr><td>中型发动机</td><td>均衡通用发动机</td><td>推荐</td></tr>
          <tr><td>大型发动机</td><td>起飞级大推力</td><td>重型任务推荐</td></tr>
          <tr><td>离子推进器</td><td>高比冲低推力，适合深空</td><td>可选</td></tr>
          <tr><td>级间分离器</td><td>多级分离</td><td>多级火箭必需</td></tr>
          <tr><td>整流罩</td><td>保护载荷、改善气动</td><td>可选</td></tr>
          <tr><td>卫星载荷</td><td>入轨后可部署；默认自带卫星推进器、0.2t 燃料、0.1t RCS，可被接管控制</td><td>卫星任务必需</td></tr>
        </table>
        <h3>侧挂/径向模块</h3>
        <table>
          <tr><th>模块</th><th>用途</th><th>是否必要</th></tr>
          <tr><td>固体助推器</td><td>起飞额外推力</td><td>重型起飞推荐</td></tr>
          <tr><td>着陆架</td><td>着陆缓冲；配合低速实现软着陆</td><td>着陆任务必需</td></tr>
          <tr><td>降落伞</td><td>大气层内减速；允许较高触地速度软着陆</td><td>母星返回/着陆推荐</td></tr>
          <tr><td>太阳能板</td><td>发电</td><td>长期任务推荐</td></tr>
          <tr><td>对接端口</td><td>在轨对接</td><td>对接/空间站任务必需</td></tr>
          <tr><td>🔬 科学仪器</td><td>在轨产出科学</td><td>科研任务推荐</td></tr>
          <tr><td>通讯天线</td><td>深空通信/中继</td><td>远程/中继任务必需</td></tr>
          <tr><td>RCS 燃料箱</td><td>姿态控制/平移推进剂</td><td>对接/精细操控推荐</td></tr>
        </table>
        <h3>模块配合建议</h3>
        <ul>
          <li><b>单级入轨</b>：控制舱 + 中型发动机 + 2~3 个燃料箱。</li>
          <li><b>两级入轨</b>：第一级大型发动机 + 大型燃料箱 + 助推器；第二级小型发动机 + 标准燃料箱 + 控制舱。</li>
          <li><b>卫星任务</b>：控制舱 + 燃料箱 + 小型发动机 + 太阳能板 + 天线 + 卫星载荷（可加整流罩）。</li>
          <li><b>空间站对接</b>：控制舱 + RCS 燃料箱 + 对接端口 + 太阳能板 + 科学仪器。</li>
          <li><b>着陆任务</b>：控制舱 + 着陆架 + 中等燃料箱 + 可节流发动机；母星返回可加降落伞。</li>
        </ul>
        <div class="note">在 3D 工作台中，鼠标悬停模块可查看详细用途、组件配合与必要性；未解锁模块在沙盒模式下也可自由测试。</div>
      `
    },
    {
      id: "faq",
      title: "常见问题与技巧",
      icon: "",
      html: `
        <h2>常见问题与技巧</h2>
        <h3>为什么火箭飞不起来？</h3>
        <ul>
          <li>推重比 ≤ 1：请增加发动机推力或减少燃料/载荷。</li>
          <li>忘记放控制舱：火箭无法受控。</li>
          <li>未解锁大型发动机：先研究科技。</li>
        </ul>
        <h3>为什么入轨失败？</h3>
        <ul>
          <li>水平速度不足：近地点低于大气层。</li>
          <li>上升太陡：浪费太多 Δv 对抗重力。</li>
          <li>Δv 不够：增加燃料箱或使用更高效的上面级发动机。</li>
        </ul>
        <h3>3D 冲突检测有什么用？</h3>
        <ul>
          <li>避免侧挂部件过多导致重叠。</li>
          <li>红色线框表示冲突部件，应移除或调整。</li>
        </ul>
        <h3>沙盒模式怎么用？</h3>
        <ul>
          <li>开启「沙盒测试」后可无视科技限制添加所有模块。</li>
          <li>适合验证多级、多发动机、复杂载荷等非常规设计。</li>
          <li>自动入轨测试可快速判断设计是否能稳定入轨。</li>
        </ul>
        <h3>如何快速验证火箭？</h3>
        <ol>
          <li>在 3D 工作台组装火箭。</li>
          <li>查看质心/推力线是否合理。</li>
          <li>进行点火测试，确认推重比与理论加速度。</li>
          <li>点击「自动入轨测试」加速验证能否入轨。</li>
        </ol>
      `
    },
    {
      id: "shortcuts",
      title: "快捷键速查",
      icon: "",
      html: `
        <h2>⌨快捷键速查</h2>
        <table>
          <tr><th>按键</th><th>功能</th></tr>
          <tr><td>↑ / W</td><td>油门增加</td></tr>
          <tr><td>↓ / S</td><td>油门减小</td></tr>
          <tr><td>← / → / A / D</td><td>旋转火箭</td></tr>
          <tr><td>空格</td><td>级间分离 / 3D 点火测试</td></tr>
          <tr><td>T</td><td>SAS 开关</td></tr>
          <tr><td>E / Q</td><td>时间加速增加/减小（最高 x64）</td></tr>
          <tr><td>P</td><td>暂停</td></tr>
          <tr><td>M</td><td>地图/飞行视角（建造界面可打开在轨轨道图）</td></tr>
          <tr><td>Z / X</td><td>缩放</td></tr>
          <tr><td>F</td><td>RCS</td></tr>
          <tr><td>V</td><td>精细操控</td></tr>
          <tr><td>I / K / J / L</td><td>RCS 平移</td></tr>
          <tr><td>B</td><td>部署载荷 / 释放模块 / 载荷任务</td></tr>
          <tr><td>H</td><td>自动驾驶</td></tr>
          <tr><td>G</td><td>机动节点</td></tr>
          <tr><td>Y</td><td>切换目标</td></tr>
          <tr><td>双击 Tab / [ / ]</td><td>切换并控制飞行器/在轨载荷</td></tr>
          <tr><td>/</td><td>在轨飞行器列表</td></tr>
          <tr><td>1 ~ 9</td><td>快速切换对应编号飞行器</td></tr>
          <tr><td>.</td><td>全局地图</td></tr>
          <tr><td>C</td><td>成就</td></tr>
          <tr><td>U</td><td>科技树</td></tr>
          <tr><td>O</td><td>设置</td></tr>
          <tr><td>R</td><td>轨道视图 / 建造视图切换</td></tr>
          <tr><td>F1</td><td>说明手册</td></tr>
          <tr><td>Esc</td><td>关闭当前面板/手册</td></tr>
        </table>
      `
    }
  ];

  let activeSection = SECTIONS[0].id;

  function $id(id) {
    return document.getElementById(id);
  }

  function renderToc() {
    const toc = $id("manualToc");
    if (!toc) return;
    let html = "<div class='toc-title'>目录</div>";
    for (const s of SECTIONS) {
      html += "<button class='toc-item" + (s.id === activeSection ? " active" : "") + "' data-section='" + s.id + "'>" + (s.icon ? s.icon + " " : "") + s.title + "</button>";
    }
    toc.innerHTML = html;
    toc.querySelectorAll(".toc-item").forEach(btn => {
      btn.addEventListener("click", () => {
        activeSection = btn.dataset.section;
        renderToc();
        renderContent();
      });
    });
  }

  function renderContent() {
    const content = $id("manualContent");
    if (!content) return;
    const sec = SECTIONS.find(s => s.id === activeSection) || SECTIONS[0];
    content.innerHTML = sec.html;
    content.scrollTop = 0;
  }

  function openManual() {
    const panel = $id("manualPanel");
    if (!panel) return;
    panel.style.display = "flex";
    renderToc();
    renderContent();
  }

  function closeManual() {
    const panel = $id("manualPanel");
    if (panel) panel.style.display = "none";
  }

  function toggleManual() {
    const panel = $id("manualPanel");
    if (!panel) return;
    if (panel.style.display === "flex") closeManual();
    else openManual();
  }

  function init() {
    const btn = $id("manualBtn");
    if (btn) btn.addEventListener("click", toggleManual);
    const close = $id("closeManual");
    if (close) close.addEventListener("click", closeManual);

    // 任何界面按 F1 打开/关闭手册；手册打开时成为模态，拦截游戏快捷键
    window.addEventListener("keydown", (e) => {
      const panel = $id("manualPanel");
      const isOpen = panel && panel.style.display === "flex";
      if (isOpen) {
        if (e.code === "F1") {
          e.preventDefault();
          e.stopImmediatePropagation();
          toggleManual();
        } else if (e.code === "Escape") {
          e.preventDefault();
          e.stopImmediatePropagation();
          closeManual();
        } else {
          e.stopImmediatePropagation();
        }
      } else if (e.code === "F1") {
        e.preventDefault();
        e.stopImmediatePropagation();
        toggleManual();
      }
    }, true);
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
