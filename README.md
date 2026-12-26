# dsh-companionship

`dsh-companionship` 是 DSH 插件包 `dsh-dafeiyu-companionship` 的显示名。
一个为 [DeepSeek Harness](https://github.com/deepseek-ai/deepseek-harness) 写的大肥鱼陪伴插件：
输入框上方悬浮着一只大肥鱼，会读当前会话在做什么并换动作，没人派活时还会自己找事做。
源码与 Release：[DingZhen159/dsh-dafeiyu-companionship](https://github.com/DingZhen159/dsh-dafeiyu-companionship)

> 和 `@local/dsh-fatfish-tank`（大肥鱼小窝）是两个独立插件，可分别安装。
> 同时启用两只鱼时，旧插件占输入框下方的 dock，本插件悬浮在输入框上方；只想用这个版本时，
> 把旧插件停用即可。

插件仍注册在 `conversation.composer.dock` 里，因为只有这个槽位提供 `useSessionStatus`、
`useChat` 和 `sessionId` 标准 props；但可见的舞台通过 `createPortal` 挂到 `document.body`，
用 `position: fixed` 锚定在 `[data-composer-seat]` 上沿、左侧内缩 3%（最多 28px），
所以它浮在输入框上方，不占用输入框下方的状态行，也不会和 usage 胶囊挤在一起。
在首页/hero 等没有 `[data-composer-seat]` 的情况下会退回 dock 内联显示。

## 功能

### 读会话状态，换对应动作

数据来自宿主提供的 `useSessionStatus`（`running` / `pendingInteraction` / 未读失败）和
`useChat`（正在跑的 tool call、流式中的 reasoning/text）。插件不联网、不写会话日志。

| 窗口/会话在干嘛 | 界面上的状态行 | 大肥鱼的动作 |
| --- | --- | --- |
| 跑命令（pwsh / bash / shell / terminal…） | 敲命令中 · 加班 mm:ss | 敲代码 + 代码符号 |
| 改文件（edit / write / patch…） | 改代码中 · 加班 mm:ss | 敲代码 + 代码符号 |
| 敲 read / grep / glob / 搜文件 | 翻资料中 · 加班 mm:ss | 吐泡泡 + 「…」想法气泡 |
| 调 web / fetch / http 工具 | 网上找线索 · 加班 mm:ss | 吐泡泡 + 「?」气泡 |
| todo / plan / agent / workflow / skill 类 | 排计划中 · 加班 mm:ss | 吐泡泡 + 「…」气泡 |
| 流式 reasoning | 思考中 · 加班 mm:ss | 吐泡泡 + 「…」气泡 |
| 流式 text，无工具调用 | 写回答中 · 加班 mm:ss | 敲代码（打字） |
| 刚发出、还在准备 | 干活中 · 加班 mm:ss | 吐泡泡 |
| 等待你回话（pendingInteraction） | 等你回话（计时暂停、不显示时长） | 站定 + 「?」气泡 |
| 一轮结束没出错 | 收工啦（短提示） | 开心跳 + 爱心（5 秒后回到待机） |
| 最新一轮失败（读取 Chat 的 `turn-error` 节点） | 翻车了 | 抖动 + 「让我缓一缓」；约 5 秒后回到待机 |
| 空闲 90 秒 | 睡着了 | 先播一次打哈欠，然后用呼吸动画打盹；点它/投喂/派活即醒 |

运行中的累计时长显示在状态行里（`加班 mm:ss`，超过 1 小时为 `h:mm:ss`），只统计真正
`running` 的时间；「等你回话」的等待时间不计入，也不显示计时。累计到 10 分钟、30 分钟、
1 小时各触发一次加班吐槽（吐泡泡 / 自嗨 / 继续吐泡泡），并让工位光环逐步变暖。
没有真实 Token 用量读取；文案里的 Token 只是调侃。

### 待机小剧场（每 8.5–10 秒换一个，不重复上一个）

开场延迟约 1.4 秒，之后循环；点它、投喂、有会话活动、安静模式、页面隐藏或
`prefers-reduced-motion` 时暂停；页面隐藏时视频不渲染。

1. **吐泡泡**：站定吐一串泡泡。
2. **巡游**：在 116 px 工位里左右慢慢游。
3. **发呆**：头顶冒「吃啥？」想法气泡。
4. **偷吃白饭**：播吃饭动作 + 爱心；不增加投喂计数。
5. **练手**：自己敲代码。
6. **自嗨**：开心跳 + 爱心。
7. **伸懒腰**：打哈欠 + zzz。

不想要这些时，右键 →「待机小剧场：关」；关掉后待机只缓慢巡游。设置在
`localStorage['dsh-dafeiyu-companionship.theater.v1']`，默认开。

### 交互

- **左键点大肥鱼**：开心跳 + 爱心 + 随机语录；1.3 秒内连戳 7 次触发「金色传说」：
  金色高亮 + 星屑 + 专属台词，持续 6 秒。
- **投喂**：播吃白饭动作、飘「+1」、更新今日计数器并长大一点（4 次圆滚滚、10 次大肥鱼本鱼，
  最多 9999）；满 9999 后不再增加，只吐槽鱼缸要溢出来。
- **右键大肥鱼或点最右侧的 `⋯` 按钮**：弹出菜单（通过 `createPortal` 挂到 `document.body`，
  按触发按钮矩形锚定，优先在鱼上方，空间不足在下方，并限制在视口内；缩放或滚动自动收起）。
  `⋯` 按钮是触屏/键盘用户的可见入口。菜单项：
  - 安静 1 小时 / 取消安静（安静时隐藏所有动作，为期一小时，到点自动恢复；持久化）；
  - 待机小剧场：开/关；
  - 重置今日投喂（`dsh-dafeiyu-companionship.feed.v1`）；
  - 清空今日值班记录（`dsh-dafeiyu-companionship.stats.v1`）。
  - 菜单顶部显示「今日收工 N 次 · 翻车 N 次 · 最长加班 mm:ss」。
- **键盘**：大肥鱼、投喂、`⋯` 都是原生 `<button>`，有焦点环；状态通过隐藏的 `role="status"`
  live region 播报（只报状态变化，不包含每秒计时，避免刷屏）。菜单打开后焦点进入第一项，
  ↑/↓、Home/End 移动，Tab 在菜单内循环；Esc、点击外部或缩放/滚动会关闭，关闭后焦点回到触发按钮。

### 数据

- `dsh-dafeiyu-companionship.feed.v1`：`{ date, count }`，按本地日期记录投喂次数。
- `dsh-dafeiyu-companionship.quiet.v1`：安静模式到期时间戳（毫秒）。
- `dsh-dafeiyu-companionship.theater.v1`：`'1'` / `'0'`，待机小剧场开关。
- `dsh-dafeiyu-companionship.stats.v1`：`{ date, done, failed, longest }`，今日收工/翻车次数与最长一轮
  纯运行时长（毫秒，不含等你回话的等待）。
- 全部只在本机浏览器；跨标签页通过 `storage` 事件同步；不发送到任何服务。
- 一轮的「收工」在 `running` 变 false 且不在等待交互时结算，延迟约 240 ms 等 Chat 的最新
  `turn-error` / 状态落定；240 ms 内又回到 `running` 会取消结算，避免 pending 先清空时误收工。
  如果页面在会话中途才打开，计时与统计从看到 `running` 开始，不回溯历史。
- 本地跨午夜时自动清空/重新读取今日计数与统计；另有 `storage` 跨标签页同步。

## 安装

需要带 `conversation.composer.dock` slot、`useSessionStatus` 与 `useChat` 标准 props 的 DSH；
本次在 DSH `0.3.0-rc.2` 的 `desktop` profile 上安装验证。

### 方式 A：GitHub Release 安装包

最新 Release 见 [Releases](https://github.com/DingZhen159/dsh-dafeiyu-companionship/releases/latest)。
附件只有 `dsh-dafeiyu-companionship-0.2.0.tgz`（npm 包格式，根目录为 `package/`）和 `SHA256SUMS.txt`：

```powershell
dsh plugin --profile desktop add "https://github.com/DingZhen159/dsh-dafeiyu-companionship/releases/download/v0.2.0/dsh-dafeiyu-companionship-0.2.0.tgz"
```

### 方式 B：本地目录 / GUI

- 打开 **设置 → 插件 → 添加插件**，选择本目录 `dsh-dafeiyu-companionship`；
- 或 `plugin_manager` 的 `install_bundle`，`target` 填本目录绝对路径；
- 安装后在插件列表里确认 **dsh-companionship** 已启用，打开任意会话，输入框上方就会出现；
  若列表里还有旧插件（`@local/dsh-fatfish-tank` 或重命名前的包），按需要停用/移除。

本机 `desktop` profile 安装结果：安装器返回 `application: restart-required`
（`restartReason: unmanaged-plugin`）；`dsh-dafeiyu-companionship@0.2.0` 已加入 profile 依赖并
链接到本目录，重命名前的 `dsh-dafeiyucompany` 和 `@local/dsh-fatfish-duty` 已从 profile
依赖/bundle 选择中移除，旧插件 `@local/dsh-fatfish-tank` 保持停用。**重启一次 DSH 桌面应用后**，
新包才会以 `id: dafeiyu-companionship` 注册到 `conversation.composer.dock`。

## 开发与构建

源码在 `src/`：`helpers.js`（状态判断/存储/工具分类/待机表）、`component.js`（React 组件）、
`style.css`、`dict.zh.json` / `dict.en.json`（界面词典）、`footer.js`（slot 注册）。
`scripts/build.py` 把词典、样式、四个动作 WebM 与立绘 PNG 内嵌成单文件 `client.js`；插件运行时
没有构建步骤。

```powershell
# 改完 src/ 后重新组装 client.js
python scripts/build.py
node --check client.js
```

`package.json` 的 `dsh.client.inject` 声明了 `ui-conversation`、`ui-session-status`、`ui-chat`、`locale`。
组件只调用 React 与 `react-dom`（模块表提供），不加载其它 Harness Client 包；颜色使用
`--dsw-alias-*` 主题 token（角色/特效自有颜色除外）。

## 已知限制

- 只在 DSH `0.3.0-rc.2` 的 `desktop` profile 实测过；更早/更新版本可能改 slot 或 hook 契约。
- 透明动作是 VP9 WebM（Chromium/Firefox 支持）；Safari 等不支持时自动退回静态 PNG + CSS 特效。
- `prefers-reduced-motion: reduce` 时禁用视频和 CSS 动画，只保留文字与静态立绘；
  页面隐藏时暂停并回退静态图。
- 不读取真实 Token 消耗、余额或模型费用；不读取其他应用窗口，只看当前 DSH 会话的运行状态与工具调用。
- 会话中途刷新/重开时，今日统计与计数仍在；但当前这一轮计时从重新看到 `running` 开始。

## 兼容性与可能报错

- **已验证**：DSH `0.3.0-rc.2`，Windows 11 x64，`desktop` profile（Electron 44）。
  依赖能力：`conversation.composer.dock` slot、`useSessionStatus`、`useChat` 标准 props、
  `react` 与 `react-dom` 由模块表提供。包未声明 `engines.dsh`，所以旧/新版本不会被安装阶段
  拦截，而是在激活或渲染时暴露不兼容。
- **DSH 太旧/缺少 slot 或 hooks**：插件不显示、slot 注册失败，或控制台报
  `slot entry crashed in 'conversation.composer.dock'`。用 DSH 版本/客户端包核对；本插件只
  验证过 `0.3.0-rc.2`，其他版本需实测。
- **`Cannot find module 'react-dom'` 或 `useChat is not a function`**：宿主模块表未提供
  `react-dom`，或该 DSH 版本的 composer.dock 没有 `useChat` 标准 prop；本包会尽量回退到
  “干活中”，但旧宿主可能直接报错。升级 DSH 或换带这些 props 的版本。
- **视频不显示 / 黑底**：透明动作是 VP9 WebM；Safari 等不支持时会退回静态 PNG + CSS 特效。
  `prefers-reduced-motion: reduce` 时禁用视频与 CSS 动画；页面隐藏时也回退静态图。
- **宽度**：悬浮舞台宽约 448 px（宠物 116 + 文本 210 + 投喂 78 + `⋯` 26 + 间距 18），
  但会限制在 `[data-composer-seat]` 宽度减去左右内缩（最多 520 px）内；文本区自动收缩，
  最小 56 px。极窄窗口下文字会被截断（带省略号），不会把输入框撑开。舞台本身
  `pointer-events: none`，只有鱼、投喂、`⋯` 接收点击，不会挡住后面聊天内容的点击。
- **安装时报 `ERR_PNPM_UNEXPECTED_STORE` 或 `ERR_PNPM_UNEXPECTED_VIRTUAL_STORE`**：
  profile 的 `node_modules/.modules.yaml` 记录的 pnpm store / 虚拟 store 路径与当前实际路径
  不一致（常见于 profile 经 junction/盘符迁移，或全局 pnpm 版本/配置变更）。处理：把
  `store-dir` 指向已有 store，并把 `virtualStoreDir` / `virtual-store-dir` 对齐 profile 记录的
  路径（必要时重装该 profile 依赖）；不要手改 `package.json` 里的依赖来绕过 pnpm。
- **`application: restart-required` / `restartReason: unmanaged-plugin`**：
  `desktop` profile 由 Electron 应用独占管理，本地 link 包变更或 bundle 选择变化后，宿主图
  需要重启 DSH 桌面应用才会重载；`set_plugin` 只是重新组合。**仅刷新页面不够**。
- **列表里出现两只鱼**：旧插件 `@local/dsh-fatfish-tank` 或历史包仍启用；停用/移除旧 bundle。
- **计数/设置没继承**：本地键带包名前缀，重命名包（历史上 `fatfish-duty` → `dafeiyucompany`
  → `dafeiyu-companionship`）后旧 `localStorage` 不会自动迁移；需要时手工清掉旧键。
- **位置不对/压在输入框上**：舞台依赖 `[data-composer-seat]` 和 `[data-composer-dock]` 这两个
  宿主 DOM 标记。DSH 改版若去掉它们，组件会退回 dock 内联显示（输入框下方）。此时按新版 DOM
  调整 `src/component.js` 的 `measure()` 选择器并重新构建。
- **右键菜单/舞台位置异常**：composer 所在的 `.composerSeat` 带 `will-change: transform`，所以
  舞台和菜单都必须 `createPortal` 到 `document.body`；若删掉 portal，fixed 元素会相对输入框区域定位。
- **`node --check` / JSON 失败**：`client.js` 是 `scripts/build.py` 生成的单文件，改完 `src/`
  要重新运行 `python scripts/build.py`；`locale/*.json` 与 `src/dict.*.json` 必须是合法 UTF-8 JSON。

## 验证记录（2026-12-26）

- 已通过：`node --check`（`client.js`、`src/helpers.js`、`src/component.js`）、
  `package.json` 与 `locale/*.json` 解析、zh/en 界面词典 94 个键集合一致、
  辅助函数单测（任务分类、Turn 失败判定、计时格式化、阶段）、图标 PNG 签名与 256×256 尺寸。
- 已通过：`dsh-dafeiyu-companionship-0.2.0.tgz` 用 pnpm 11.28.5 在临时目录安装验证；
  Release `v0.2.0` 只上传该 `.tgz` 和 `SHA256SUMS.txt`。
- 已通过：在 `desktop` profile 安装 `dsh-dafeiyu-companionship@0.2.0`；profile 的 `package.json` 与
  `node_modules` junction 指向本目录；历史包 `dsh-dafeiyucompany`、`@local/dsh-fatfish-duty` 已从
  依赖/bundle 选择中移除，`@local/dsh-fatfish-tank` 保持停用。
- 尚未验证：实际渲染外观、点击/右键/键盘交互、待机循环与定时器表现（当前环境没有浏览器控制或
  截图通路）；安装器提示需要重启 DSH 才能以最新代码完整生效，当前运行页仍保留重启前已加载的
  旧模块，不能把它当作新包的运行证据。重启后建议重点看：
  输入框上方悬浮位置、右键菜单/`⋯` 菜单位置、英文文案截断、
  `conversation.composer.dock` 中 `id: dafeiyu-companionship`（order 4）的槽位是否 active。

## 授权

代码 MIT；角色立绘与动作素材 CC BY-NC-SA 4.0。不是 DeepSeek 官方角色。
