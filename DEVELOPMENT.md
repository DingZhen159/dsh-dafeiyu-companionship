# 开发与兼容性说明

`dsh-companionship` 是 DSH 插件包 `dsh-dafeiyu-companionship` 的显示名。
本文记录构建环境、安装方式、兼容范围、验证结果和可能报错的原因。

## 1. 本机验证环境

| 项 | 值 |
| --- | --- |
| 操作系统 | Windows 11 专业版 10.0.26300（x64） |
| DSH | `0.3.0-rc.2`，`desktop` profile |
| DSH 内置 Electron / Chromium / Node | Electron 44.11.5 / Chromium 152 / Node 24.22.3 |
| pnpm（DSH 运行时自带） | 11.28.5 |
| 插件框架 | React / react-dom 由宿主浏览器模块表提供，不随插件打包 |
| 源码校验 | Node `v24.22.3` 的 `node --check` |
| 图标处理 | DSH 自带 Python + Pillow（在旧 `icon.png` 上加时钟徽标） |

没有 `git` / `gh` 命令；GitHub 提交和 Release 通过 GitHub REST / Git Data API 写入。

## 2. 包结构与运行路径

- 包名 `dsh-dafeiyu-companionship`；补丁行 `id: dafeiyu-companionship`。
- `client.js` 的模块 id 必须等于包名：`window.__ModuleLoader__.load({ id: 'dsh-dafeiyu-companionship', ... })`。
- 显示名 `dsh-companionship` 来自 `locale/zh.json` / `locale/en.json` 的 `meta.title`。
- 注册到 `conversation.composer.dock`，`id: dafeiyu-companionship`，`order: 4`。
- 舞台本身通过 `createPortal` 挂到 `document.body`，`position: fixed` 锚定
  `[data-composer-seat]` 上沿（左侧内缩 3%，最多 28px），所以视觉上浮在输入框上方；
  组件在 dock 里只留下一个 `display:none` 的测量标记，不占用下方状态行。
- `apply()` 注入：`slots`、`locale`、`uiSession`、`uiSession.sessionStatus`。
- 组件从 slot 标准 props 取 `useSessionStatus`、`useChat`、`sessionId`。
- 数据只在浏览器 `localStorage`，键前缀 `dsh-dafeiyu-companionship.`；没有网络请求，不写会话日志。
- 动作素材和立绘 base64 内嵌进 `client.js`；`assets/` 保留未修改源文件用于授权核对。

## 3. 兼容性要求

- 需要 `conversation.composer.dock` slot、`useSessionStatus` 和 `useChat` 标准 props。
- 需要宿主 DOM 保留 `[data-composer-seat]` 与 `[data-composer-dock]` 标记；缺失时舞台退回
  dock 内联显示（输入框下方）。
- 需要宿主模块表提供 `react` 与 `react-dom`（`createPortal` 用于舞台和右键菜单）。
- 只在 DSH `0.3.0-rc.2` 的 `desktop` profile 实测；未声明 `engines.dsh`（不阻塞安装，旧/新版本在
  激活或渲染时暴露不兼容）。
- 透明动作是 VP9 WebM：Chromium / Electron 可用；Safari 等不支持时回退静态 PNG + CSS 特效。
- `prefers-reduced-motion: reduce` 时禁用视频和 CSS 动画；`document.hidden` 时暂停视频与动画。
- 没有多用户/远程同步；跨标签页仅通过 `storage` 事件同步本机数据。

## 4. 构建与本地安装

```powershell
# 1. 修改 src/ 后重新组装单文件 client.js（内嵌词典、CSS、立绘、4 个 WebM）
python scripts/build.py

# 2. 语法与清单检查
node --check client.js
node --check src/helpers.js
node --check src/component.js
```

安装（使用 DSH 的插件管理器，不直接改 profile）：

```text
plugin_manager install_bundle target=D:\文档\deepseek-harness\dsh工作区\dsh-dafeiyu-companionship
```

- 本次安装结果为 `application: restart-required`（`restartReason: unmanaged-plugin`）：
  包已写入 profile 依赖并链接到本目录，但 Electron 独占的 desktop profile 需要重启一次才能以
  `id: dafeiyu-companionship` 重载客户端模块。
- 重命名前的 `dsh-dafeiyucompany`、`@local/dsh-fatfish-duty` 已从 profile 依赖与 bundle 选择中
  移除；旧插件 `@local/dsh-fatfish-tank` 保持停用（仍安装，可手动恢复）。
- `set_plugin` 对本地 link 包可触发热重载，但在新建/移除 bundle 后可能仍报告 restart-required；
  以实际安装结果和重启后的槽位为准。

### 本机 pnpm 路径问题

本机 `install_bundle` 曾因 profile 的 `node_modules/.modules.yaml` 记录的
`storeDir` / `virtualStoreDir` 文本路径与 pnpm 当前解析的真实路径不同而失败：

- `ERR_PNPM_UNEXPECTED_STORE`：期望 `C:\Users\ASUS\AppData\Local\pnpm\store\v11`，pnpm 却想用
  `D:\.pnpm-store\v11`。通过将 pnpm `store-dir` 指回已有 store 解决。
- `ERR_PNPM_UNEXPECTED_VIRTUAL_STORE`：profile 位于 `D:\DeepSeekData\.dsh\profiles\desktop`，
  而 `.modules.yaml` 记录了经 `C:\Users\ASUS\.dsh\profiles\desktop\...` 的路径；pnpm 解析
  junction 后认为虚拟 store 位置不同。将 `.modules.yaml` 的 `virtualStoreDir` 对齐为 profile
  的真实路径（配置 `virtual-store-dir` 不要留在全局，以免影响其他项目）后安装成功。

这些是 profile/pnpm 环境问题，与插件代码无关；遇到时先对齐 store/virtual store 或重装 profile，
不要手改 `package.json` 的依赖来绕过。

## 5. 已做验证

- `node --check` 通过：`client.js`、`src/helpers.js`、`src/component.js`。
- `package.json`、`locale/zh.json`、`locale/en.json`、`src/dict.*.json` 解析通过；
  中英 UI 词典 94 个键集合一致。
- 纯函数单测通过：任务类型分类（pwsh→shell、write→edit、web_search→web 等）、
  Turn 失败判定（错误 turn、后续成功 turn 覆盖旧错误）、计时格式化、投喂阶段。
- 图标 PNG 签名有效，256×256，104,467 字节。
- `plugin_manager install_bundle` 成功写入 profile；profile `package.json` 与
  `node_modules` junction 指向 `dsh-dafeiyu-companionship`；旧名称包已移除。
- `pnpm pack` 生成的 `dsh-dafeiyu-companionship-0.2.0.tgz` 在临时目录经 pnpm 11.28.5
  安装通过（包名与版本 0.2.0）；tarball 内包含 `DEVELOPMENT.md`、`CHANGELOG.md`、`src/`、
  `scripts/`、`assets/`、`client.js` 等 24 个文件。
- 未验证：实际浏览器渲染、点击/右键/键盘交互、待机循环与计时表现。当前环境没有浏览器控制或
  截图通路；安装器要求重启 DSH，且重启前页面仍持有旧模块。重启后应确认
  `conversation.composer.dock` 中 `id: dafeiyu-companionship`（新包）active，舞台出现在
  `[data-composer-seat]` 上沿，并目测菜单/英文截断。

## 6. 常见报错速查

| 现象 | 原因 | 处理 |
| --- | --- | --- |
| slot 没有大肥鱼 | 插件未启用、旧 bundle 抢占、未重启 | 插件列表确认 `dsh-companionship` 启用；重启 DSH |
| `slot entry crashed` | DSH 版本缺 slot/hook，或 hook 抛错 | 核对 DSH `0.3.0-rc.2`；看控制台首个错误 |
| `Cannot find module 'react-dom'` | 模块表未提供 react-dom | 升级 DSH；本包需要 `createPortal` |
| `useChat is not a function` | composer.dock 标准 props 无 `useChat` | 升级 DSH 或换提供该 hook 的版本 |
| `ERR_PNPM_UNEXPECTED_STORE` / `VIRTUAL_STORE` | pnpm store 与 profile 记录路径不一致 | 对齐 store/virtual store，见上文 |
| `application: restart-required` | desktop profile 由 Electron 管理 | 重启 DSH 桌面应用（不是刷新页面） |
| 菜单跑到窗口角落 | 移除了 portal 或宿主 CSS 变动 | 保持 `createPortal(..., document.body)`，按触发矩形定位 |
| 视频黑底/不显示 | 浏览器不支持透明 WebM | 自动回退 PNG；检查 `canPlayType` 与控制台 |
| 状态没变化/一直“干活中” | `useChat` 取不到运行中调用或 `activity` 选择器返回不变 | 检查 DSH 的 ChatSnapshot 是否仍暴露 `legacy.runningCalls/partial` |
| 投喂/统计不继承 | 重命名包导致 localStorage 前缀变化 | 旧键 `dsh-dafeiyucompany.*` / `dsh-fatfish-duty.*` 不迁移，手动清理即可 |
| 舞台跑到输入框下方 | 宿主去掉了 `[data-composer-seat]`，组件退回 dock 内联显示 | 按新版 DOM 改 `component.js` 的 `measure()` 选择器并重建 |
| 菜单/文字挤到相邻胶囊 | 极窄视口或旧版本仍把舞台放在 dock | 0.2.0 起舞台悬浮在输入框上方、不占 dock；确认已加载 0.2.0 |

## 7. 发布

- GitHub：<https://github.com/DingZhen159/dsh-dafeiyu-companionship>
- 版本：`0.2.0`
- 安装包：`dsh-dafeiyu-companionship-0.2.0.tgz`（`pnpm pack` 生成，根目录 `package/`）
- 校验：`SHA256SUMS.txt`（一行 SHA-256 + 两个空格 + 文件名）
- Release 附件只放 `.tgz` 与 `SHA256SUMS.txt`；GUI 安装使用仓库源码目录或 Release 自动生成的
  `Source code (zip)`。
