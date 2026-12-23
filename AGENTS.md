# 项目协作说明

## 1. 项目简介

《基于 Web 的泉州提线木偶基础技法实训系统》是一款帮助初学者练习二维提线操控的浏览器小游戏。

7 天 MVP 的核心闭环为选择「静立稳偶」、「拱手施礼」和「行走」→ 观看示范 → 独立拖拽 7 根提线锚点 → 接收实时提示 → 查看分项评分与具体评语 → 再练一次。验收范围与不做清单见 [docs/requirements.md](docs/requirements.md)。

## 2. 技术栈与目录约定

| 范围 | 技术与版本 | 目录 |
| --- | --- | --- |
| 前端 | Vue 3、TypeScript、Vite、SVG、Pointer Events。依赖的具体版本在 D5–D6 初始化前端时通过 `package.json` 和锁文件记录。 | `frontend/` 放页面、木偶渲染、交互和评分代码。 |
| 后端 | MVP 不启用服务端框架，无版本要求。 | `backend/` 保留扩展位置。 |
| 数据库 | MVP 使用浏览器内存保存本局状态，无数据库和版本要求。 | MVP 无数据库目录。 |
| 文档 | Markdown，流程图使用 Mermaid。 | `docs/` 放需求和设计，`docs/assets/` 放设计素材。 |
| 论文 | Markdown。 | `paper/` 放论文草稿，`paper/assets/` 放论文插图和运行截图。 |

## 3. 启动命令

以下命令用于启动已初始化的前端。Vite 8 需要 Node.js 20.19+ 或 22.12+ 的受支持版本。

```sh
cd frontend
npm install
npm run dev
```

在 `frontend/` 运行 `npm run build` 验证生产构建，访问方式见 [README.md](README.md)。MVP 无后端启动命令，无需创建本地 `.env`。

## 4. 红线与禁区

1. 严禁擅自实现 [不做清单](docs/requirements.md#不做清单)中的功能，或擅自增加技法、更换技术栈。
2. 严禁把真实密钥、密码或令牌写进代码、文档或提交中，严禁提交 `.env`。如需增加环境变量，只在 `.env.example` 写空值变量名。
3. 修改接口或表结构前，必须先同步更新 [docs/design.md](docs/design.md)，包括前端模块间的数据契约。若后续批准引入 HTTP API 或数据库，同样先更新设计文档。
