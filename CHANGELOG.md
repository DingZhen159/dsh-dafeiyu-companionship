# Changelog

## 0.2.0 — 2026-12-26

- 修正位置：大肥鱼不再挤在输入框下方的 dock 行里，而是悬浮在输入框上方（`[data-composer-seat]`
  上沿、左侧内缩 3%，最多 28px），与参考桌宠一致。
- 实现：组件仍注册在 `conversation.composer.dock` 以取得 `useSessionStatus` / `useChat` /
  `sessionId` 标准 props；可见舞台通过 `createPortal` 挂到 `document.body`，在 dock 里只留一个
  `display:none` 的测量标记。用 `ResizeObserver` + resize/scroll 监听在窗口、侧栏、草稿高度
  变化时重新锚定；没有 `[data-composer-seat]` 时退回 dock 内联显示。
- 悬浮模式宽度跟随 composer 卡片（上限 520px），文本区自动收缩（最小 56px）；给文本加
  半透明底以提高在对话内容上方的可读性；舞台 `pointer-events: none`，只有鱼、投喂、`⋯`
  接收点击，不挡聊天内容的点击。
- 英文/中文 meta 描述、README、DEVELOPMENT 与常见报错同步更新。

## 0.1.0 — 2026-12-26

- 首次发布 `dsh-dafeiyu-companionship`（显示名 `dsh-companionship`）。
- 输入框下方的大肥鱼会通过 `useSessionStatus` + `useChat` 读取当前会话：敲命令、改文件、翻资料、
  网上找线索、排计划、思考、写回答、等你回话、收工或翻车，并切换对应动作、状态行与语录。
- 运行计时只统计 `running` 时间；10/30/60 分钟触发加班吐槽与更暖的光环；等待回话不计时。
- 90 秒空闲打盹（先播一次哈欠再呼吸动画）；待机小剧场每 8.5–10 秒轮换 7 种动作。
- 点击摸鱼/连戳七下金色传说；投喂计数与阶段成长（上限 9999）；右键或 `⋯` 菜单：
  安静 1 小时、待机小剧场开关、重置投喂、清空今日值班记录；今日统计仅存本机。
- 右键菜单通过 portal 挂到 `document.body`，焦点管理与键盘导航完整；支持减少动态效果。
- 包名/模块 id/补丁行/存储键统一为 `dsh-dafeiyu-companionship` 体系；旧命名包不兼容迁移。
