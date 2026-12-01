# a5-game-context 与 cocos-cli 只用自带的一份，不再自动全局安装

2026-12-01。取代 [Creator 预览端口与 npm 安装](creator-preview-port-and-npm-install-2026-11-21.md)"问题 2"中的 N1（全局只保留一份，cocos-agent 也用它）和"每个版本第一次启动时安装"。

## 为什么改

0.1.3 中，每个新版本第一次启动时会在后台执行 `npm install -g --install-links --offline <自带目录>`，耗时约一分钟。这样做有几个问题：

- 依赖用户的 npm 环境：npm 必须存在，全局目录必须可写（否则 EACCES，需要 sudo）。
- 在 Windows 上，旧版本的文件如果还被占用，会报 EBUSY。
- 只在 cocos-agent 里工作的人用不到全局安装，这一步纯属多余。
- 平台之间行为不一致：Windows 的编辑器和 MCP 本来就用自带的那份，mac 则在全局装好后改用全局那份。

## 现在的做法

1. **启动时什么都不安装。** 设置 ▸ 通用 ▸ Cocos 命令行工具中新增"cocos-agent 以外的终端"一行，提供可复制的 `npm install -g --install-links --offline "<自带目录>"`，每次更新 cocos-agent 后重新运行一次。原有的"安装 / 更新 / 修复 / 重新安装自带版本"仍然保留，只在用户点击时执行。
2. **cocos-agent 自己的终端优先用自带的命令。** `buildPtyHostEnv` 在 `prependOrcaCliDirToChildPath` 之后调用 `prependBundledA5CommandsToChildPath`（`src/main/cocos-agent/a5-game-context-child-path.ts`），把启动器目录放在 PATH 最前，并去掉重复项。
   - Windows：`resources\a5-game-context-bin`。cmd 和 PowerShell 用其中的 `.cmd`，Git Bash 用同目录的 sh 脚本。PATH 键名不区分大小写，沿用 `Path`。
   - macOS：`Contents/Resources/bin`，与 `orca` CLI 同一目录。Orca 本来就把这个目录放在 PATH 最前，登录 shell 的 profile 执行完后，也会通过 `ORCA_CLI_BIN_DIR` 再放回最前，所以 path_helper、nvm 等都不会把全局那份排到前面。
   - WSL 终端和 Linux 不加：自带的启动器不能在 Linux 上运行。
3. **编辑器服务和 `cocos-editor` MCP 只用自带的那份。** 开发时可以用 `A5_GAME_CONTEXT_BIN` 覆盖。
4. **Cocos 2.4.13 SDK 在启动时注册。** 以前由全局包的 postinstall 注册。现在每次启动都会在后台运行一次 `prepare-editor.cjs`：已经注册且哈希一致时只做检查。之后才检查全局状态，所以设置里显示的 SDK 状态是准确的。没打开过编辑器，终端里也能直接用 cocos-cli。
5. 设置中"未安装"和"找不到 npm"不再显示为警告色，因为 cocos-agent 自己用不到全局那份。

|                  | Windows                 | macOS                                     |
| ---------------- | ----------------------- | ----------------------------------------- |
| cocos-agent 终端 | 自带（本次新增 PATH）   | 自带（Orca 原有 PATH 加上本次的显式前置） |
| 编辑器服务、MCP  | 自带（不变）            | 自带（以前全局装好后用全局那份）          |
| 外部终端、IDE    | 用户自己用 npm 装的那份 | 同左                                      |

## 升级影响

- 已经装过全局 5.0.x 的用户：全局那份保持不动，外部终端继续用它。cocos-agent 更新后，全局那份不会自动跟着升级。设置里会显示"已安装 X · 有 Y"，并给出命令。
- 以前的 `autoInstall` 开关已删除。userData 下的 `cocos-agent/a5-game-context-toolchain.json` 只读取 `failure`，旧文件中的 `autoInstall` 会被忽略。

## 测试

CI 中 `Cocos Agent Checks` 新增 `cocos_agent_unit` 任务，在 ubuntu-24.04、macos-14、windows-2022 上分别运行 `src/main/cocos-agent`、`src/renderer/src/cocos-agent`、`config/scripts/cocos-agent` 和 `src/main/ipc/pty/host-env` 的单元测试。

- `a5-game-context-child-path.test.ts`：
  - Windows：保留 `Path` 键名；大小写不同、末尾带反斜杠的重复项会被去掉。
  - macOS：只保留一份。
  - WSL、开发构建和 Linux 不改 PATH。
- `a5-game-context-toolchain.test.ts`：
  - 启动时不执行任何 npm install。
  - 无论全局那份是缺失还是已就绪，设置里都提供同一条命令。
- `check.mjs` 新增挂点 `prependBundledA5CommandsToChildPath(baseEnv`，`upstream-touch-points.json` 登记了 `assembly.ts`。
- `upstream-touch-points.json` 还补登记了 45937ac242（编辑器标签页的快捷键留给 Creator）改过、但漏登的 6 个上游文件。在此之前，dev/0.1.3 的 "Check Cocos hooks and lint" 一直不通过。

本机（Windows）结果：

- 上述单测：67 个通过，1 个跳过。
- `tsconfig.node.json` 类型检查 0 个错误。
- `tsconfig.tc.web.json` 有 9 个 TS6307 错误：web 项目通过 `src/preload/index.ts` 和一个 renderer 测试引用了 main 的文件。涉及的文件这次都没改，dev/0.1.3 上本来就有这些错误。
- oxlint 和 oxfmt 均通过，`check.mjs --previous origin/dev/0.1.3` 通过。
