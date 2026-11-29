# monthledger（收支台账 · Web）

Chrome / Edge 静态网页版「收支台账」。账本保存在本机 `.ledger.json`，无账号、无云端同步。

**给 agent / 协作者：** 先读根目录 [AGENTS.md](AGENTS.md)，再读 [docs/项目手册.md](docs/项目手册.md)。

## 命令

```bash
npm install
npm test
npm run dev
npm run build
```

## 文档

| 文档 | 用途 |
| --- | --- |
| [AGENTS.md](AGENTS.md) | Cursor / agent 入口 |
| [docs/项目手册.md](docs/项目手册.md) | 分层、目录、改代码落点 |
| [docs/superpowers/specs/2026-11-26-monthledger-web-design.md](docs/superpowers/specs/2026-11-26-monthledger-web-design.md) | Web 运行时与文件格式 |
| [docs/superpowers/specs/2026-09-16-cashflow-board-design.md](docs/superpowers/specs/2026-09-16-cashflow-board-design.md) | 产品主规格 |
| [docs/superpowers/specs/2026-10-10-entry-types-design.md](docs/superpowers/specs/2026-10-10-entry-types-design.md) | 单笔 / 现金流 / 信贷 |
| [docs/superpowers/specs/2026-10-10-entries-management-design.md](docs/superpowers/specs/2026-10-10-entries-management-design.md) | 条目管理页 |

## 线上

- https://monthledger.linyn.xin/
- https://linyn-zero.github.io/monthledger/
