# 收支台账（monthledger · Web）

Chrome / Edge 静态网页：用一张多月现金流表看月底还能剩多少、月内会不会断粮、负债何时清。固定项写成规则自动铺月；例外用单笔 / 信贷在条目管理或月清单入账。账本只存在访客本机的 `.ledger.json`，无账号、无云端同步。**不做**挂账与系统通知（旧数据读入时静默丢弃）。

**产品行为（对代码有约束力）：**

1. [docs/superpowers/specs/2026-09-16-cashflow-board-design.md](docs/superpowers/specs/2026-09-16-cashflow-board-design.md) — 台账表、公式、种子验收数字  
2. [docs/superpowers/specs/2026-10-10-entry-types-design.md](docs/superpowers/specs/2026-10-10-entry-types-design.md) — 单笔 / 现金流 / 信贷  
3. [docs/superpowers/specs/2026-10-10-entries-management-design.md](docs/superpowers/specs/2026-10-10-entries-management-design.md) — 条目管理页与回撤产品语义  

**本仓运行时与持久化（覆盖上述规格里的 Electron/SQLite 段落）：**  
[docs/superpowers/specs/2026-11-26-monthledger-web-design.md](docs/superpowers/specs/2026-11-26-monthledger-web-design.md)

**冲突裁决：** 运行时 / 文件 / 回撤深度与入口 → web 规格；条目页 UI → entries-management；三类与月清单 → entry-types；台账公式 → cashflow-board（已被后文取代的 UI 段以后文为准）。规格与实现冲突时，**先改规格对齐现行实现**，或开带日期的新文并写明取代哪几节；小勘误直接改现行文。

**怎么改代码、文件放哪：** [docs/项目手册.md](docs/项目手册.md)

桌面 Electron 仓 `个人财务管理` 仅作归档对照；**不要**在本仓加回 Electron、SQLite、系统通知或云账号。也不要按早期口述 PRD 去加 AI / 银行导入。

## 本机命令

```bash
npm install
npm test          # vitest 全量
npm run dev       # Vite 开发（Chrome/Edge）
npm run build     # dist/；vite base=/
```

- 文案与时区：简体中文；Asia/Shanghai  
- 金额：整数分存储，界面用元  
- 空账本 → 首次向导；**无**线上种子 / `SHOUZHI_SEED`（`domain/seed` 仅测）  
- 用户数据：本机 `.ledger.json`（File System Access；句柄可存 IndexedDB）  
- 回撤：仅台账页工具栏按钮，写入时固定 10 次快照，写入文件 `undo` 字段  

## 给下一个 agent 的入口

1. 先读 cashflow-board 规格第 2–6 节（做什么 / 数据含义）；再读 monthledger-web 规格全文（分层与文件格式）。  
2. 再读 [docs/项目手册.md](docs/项目手册.md) 的「文件放置原则」和「改代码的落点」。  
3. 余额与结转只改 `src/domain/`；界面只改 `src/ui/`；读写文件只改 `src/fileStore/`；用例编排 / `ledgerApi` 只改 `src/adapter/`。  
4. 小改走 `feat/` 或 `fix/` 短分支，conventional commits；合进 `main` 或约定的集成分支（见手册）。  
