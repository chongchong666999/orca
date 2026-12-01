# Cocos Agent 工作台

2026-11-06。产品方向：中央 Cocos Web 编辑器负责场景/Prefab 和画面，右侧终端运行已有 AI CLI 或普通 Shell。项目与终端绑定到同一个工作区，后续通过统一 API 完成“修改 → 看到结果 → 验证 → 保存”。

**后续开发先读 [Claude / Codex 与可视化编辑的产品总方案](ai-cocos-product-plan.md)。**第一批聚焦同一服务、当前页面、图加数值、截图版本和受保护的修改/保存；然后完成参考图到 Prefab 的修改、绑定、自检与交付。下方 API 全表是长期参考。2026-11-07 增加免费固定签名、包体瘦身、浏览器 Play 和本地实例预算，见 [本轮实现记录](desktop-runtime-2026-11-07.md)。

## 本轮实现

右侧独立“终端”入口提供终端会话，点击 + 可选普通终端及当前主机已检测、已启用的 AI Agent；复用原有启动配置。普通终端、Agent 都是可交互的真实终端，不增加一套聊天产品。

- 新配置默认显示右侧终端，宽度 420；已有配置保留用户选择，点击终端图标即可进入。
- 会话按工作区显示。切换、关闭、收起再展开复用已有终端；关闭沿用固定标签/正在运行任务的保护。
- 新建侧栏会话保持中央浏览器/编辑器选中；侧栏会话不再出现在中央标签栏；通过“移入已有终端”可以把原来的会话移到侧栏。
- 四宫格“智能体”入口恢复原有会话历史搜索，终端面板中的历史按钮也可跳转。终端颜色和字体跟随应用终端设置。
- 第一批 AI 接入使用内置 `cocos-editor` MCP：新建 Claude/Codex 终端绑定当前编辑器页面，读取 Prefab、选择、图和数值，再修改、回看和受保护地保存。普通 Shell 保持原行为。接口和验收边界见 [M0 实现记录](m0-editor-context-2026-11-06.md)。

验证记录见 [侧栏终端修复](sidebar-terminal-fix-2026-11-06.md)；此前内置编辑器基线见 [原有验收记录](acceptance-2026-11-06.md)。

macOS 无证书内部分发与反复文件授权的根因、打包处理和验收边界见 [权限记录](macos-internal-distribution-2026-11-06.md)。

cocos-agent 自己的终端、编辑器服务和 `cocos-editor` MCP 都使用自带的 `a5-game-context`（含 `cocos-cli`），启动时不再用 npm 安装全局版本。要在 cocos-agent 以外的终端使用这两个命令，可到设置 ▸ 通用 ▸ Cocos 命令行工具复制安装命令。做法见 [只用自带的一份](bundled-a5-commands-2026-12-01.md)。0.1.3 的 npm 自动安装见 [Creator 预览端口与 npm 安装](creator-preview-port-and-npm-install-2026-11-21.md)，0.1.2 及更早的做法见 [命令注册记录](a5-game-context-commands-2026-11-11.md)，两者均已被取代。

## 专项设计与后续范围

- [a5-game-context 与 cocos-cli 只用自带的一份（2026-12-01）](bundled-a5-commands-2026-12-01.md)：启动时不再自动全局安装；cocos-agent 终端的 PATH 在 Windows 和 mac 上都优先放自带的命令；设置中提供可复制的安装命令；三个平台的 CI 单元测试。
- [Creator 预览端口冲突与 a5-game-context 改用 npm 安装（2026-11-21）](creator-preview-port-and-npm-install-2026-11-21.md)：7456 被 orca 预览入口悄悄截走的根因与复现，"停止所有 Cocos 服务"按钮；npm 全局作为唯一安装、只升不降（已被 2026-12-01 的做法取代）。
- [Figma 设计稿画布调研（2026-11-17）](figma-canvas-research-2026-11-17.md)：在 Web 编辑器中解析并渲染本地 `.fig`，作为 M1 的参考图输入；包括像素门槛和交付顺序，尚未实现。
- [对照 Creator 2.4.13 的缺陷与修复清单（2026-11-07）](creator-parity-audit-2026-11-07.md)：依据 REA 恢复资料与当前实现，列出 9 项问题、修复顺序及验收条件，区分源码确认和隔离实测。

1. [实例预算与暂停恢复](instance-budget-design.md)：本地最多 3 个已接入实例、仅回收应用自己启动的空闲实例已实现；跨进程和远程管理后置。
2. [Play 浏览器预览](browser-preview-design.md)：独立浏览器窗口与实际就绪回执已实现；应用内标签、外部浏览器选择和远程地址继续后置。
3. [Cocos Web API 标准](cocos-web-api-standard.md)：headless 边界、统一协议、权限、并发、幂等、任务、事件、严格视觉证据。
4. [API 方法目录](cocos-web-api-methods.md)：项目、文档、节点、组件、Prefab、视图、运行、截图、资产、构建与扩展；标明现有能力映射和缺口。

这些方案来自本地 cocos-cli/headless、Rust 文档服务和 Web 编辑器源码核对。原生 Creator IPC 作为未来产品依赖废弃；旧代码仍存在，新文档不代表已经完成迁移。内存和不卡顿目标都需要运行测量，不能由“使用 Rust”直接推导。
