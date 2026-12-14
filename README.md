# MyWebsite

个人网站:终端美学风格的 3D 博客。访客落在一个 Three.js 桌面场景,纸面上承载可玩的画板小游戏,终端命令栏支持 GitHub OAuth 登录、评论互动;后台为 Go + Gin + GORM API(PostgreSQL / pgvector),内容经四层审核链保护。

## 技术栈

- 后端:Go 1.25 · Gin · GORM · PostgreSQL + pgvector
- 前端:Next.js 16 · React 19 · MUI v9 · Three.js
- 部署:Docker Swarm stack(Next standalone + Go API,单副本;Next 既是站点入口也反代 `/api`),GitHub Actions 构建镜像,Arcane 平台读 `docker/compose.swarm.yaml` 托管

## 快速开始

```bash
cd docker
cp .env.example .env   # 按需修改
docker compose up -d --build   # 本地起整套(含 build、uploads 卷、启动顺序)
# 访问 http://localhost:4419
```

生产用 `docker/compose.swarm.yaml`:纯镜像、接外部 `cluster-net`、钉 worker 节点;生产 `.env` 不进仓库,在 Arcane 栈的环境变量里填。

## 开发约定

工程纪律(留档、测试、门禁)见 [AGENTS.md](AGENTS.md);决策、计划与验收记录在 [工单](https://git.unself.cn/Handy_Wote/MyWebsite/issues) 管理。
