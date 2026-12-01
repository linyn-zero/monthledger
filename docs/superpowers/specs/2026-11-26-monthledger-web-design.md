# monthledger Web 设计规格

日期：2026-11-26  
状态：已批准（对话 brainstorming → 执行）  
**修订：** 2026-12-01 — 与现行实现对齐（回撤入口、`base`、读入 undo）

## 1. 目标

将「收支台账」以 **Chrome/Edge 纯静态 Web** 交付：访客打开即可用；账本只存在本机 `.ledger.json`；无账号、无云端同步、无服务器。

产品界面名仍为 **收支台账**；仓库名为 **monthledger**；账本文件扩展名为 **`.ledger.json`**。

## 2. 非目标

- 云服务器、账号、多用户云同步
- Electron / Windows 安装包（桌面仓 `个人财务管理` 仅作归档对照）
- Safari / Firefox
- 线上演示种子账本 / `SHOUZHI_SEED`
- 修改首页仓 `linyn-zero/linyn-zero`（外链由作者自行添加）
- 从旧 SQLite 一键迁移（二期可选）
- **挂账**（`hold_item` / 设置页并入月份）
- **系统通知**（当天到期提醒；无托盘、无浏览器推送）

产品功能边界对齐本仓已同步的产品规格（做/不做、信贷等）：

- [2026-09-16-cashflow-board-design.md](2026-09-16-cashflow-board-design.md)
- [2026-10-10-entry-types-design.md](2026-10-10-entry-types-design.md)
- [2026-10-10-entries-management-design.md](2026-10-10-entries-management-design.md)

本文只规定 **Web 运行时**（分层、`.ledger.json`、无云、无 Electron）；与上述规格冲突时，以「运行时 / 持久化」相关条款以本文为准，产品语义以 cashflow / 条目规格为准。

**冲突裁决（现行）：** 运行时与持久化 → 本文；条目页 UI → entries-management；三类条目 / 信贷 / 月清单 → entry-types；台账表与公式 → cashflow-board（其中已被后文取代的 UI 段落以后文为准）。

## 3. 架构

```
ui (React) → adapter → domain（纯计算）
                ↘ fileStore → 本机 .ledger.json
                     ↕ IndexedDB 存 FileSystemFileHandle（刷新恢复）
```

| 目录 | 职责 |
| --- | --- |
| `src/domain/` | 公式、命令、类型、undo 算法、CSV、seed（仅测） |
| `src/adapter/` | 内存态 + 与 `ledgerApi` 同形 API；写入前 `pushUndo` |
| `src/fileStore/` | File System Access 读写 JSON；句柄持久化 |
| `src/ui/` | 台账表、条目、设置、首次向导（无独立规则页入口） |

## 4. 文件格式

顶层：

- `schemaVersion`: `1`
- 正文：`meta`, `rules`, `items`, `markers`（与桌面 `LedgerState` 对等，**不含** `holds`）
- 读旧文件时若存在 `holds` 字段：**静默丢弃**，不写回
- 读旧 `meta.notify_enabled`：**剥离**，不写回
- `undo`: `{ past, future }`，各为完整快照数组；**写入时** `past` 上限 **10**（`pushUndo` 裁剪；新编辑清空 `future`）
- **读入时**不强制裁剪已有 `past`/`future`；若文件里超过 10，打开后暂时保留，直到下一次成功写入再裁回上限

`meta` **不**再暴露可配置 `undoLimit`（常量 10）。金额整数分；日历 Asia/Shanghai。

写盘：debounce ≈500ms，正文与 `undo` 一次序列化；`beforeunload` 冲刺写盘；失败 Toast「未保存」。

## 5. 回撤

- 快照式（复用 `domain/undo.ts`），非按操作反做
- UI：**仅台账页**顶栏提供回撤 / 反回撤按钮；条目页与设置页无入口
- **不绑** Ctrl+Z/Y
- 无「可回撤次数」设置项

## 6. 启动与句柄

- 入口：新建账本（`showSaveFilePicker`）或打开已有文件；尝试从 IndexedDB 恢复句柄
- 无 meta → 首次向导（现金/负债/起始月）
- 无演示种子入口

## 7. 部署

- GitHub：`linyn-zero/monthledger`
- 现行 `vite` `base` = `"/"`（自定义域 `monthledger.linyn.xin` 根路径）
- 仅静态资源；若再挂到 `github.io/monthledger/` 子路径，需改 `base` 并同步本文

## 8. 验收

- Chrome/Edge：新建 → 向导 → 编辑 → 台账页回撤/反回撤；刷新后句柄可恢复则继续
- `npx vitest run` 全绿；`npm run build` 成功
