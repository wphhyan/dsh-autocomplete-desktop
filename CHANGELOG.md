# 更新日志 · Changelog

本项目基于 [xKahnx/dsh-codex-like-composer-autocomplete](https://github.com/xKahnx/dsh-codex-like-composer-autocomplete)（`v0.8.3`，MITNC-1.0）维护演进。

## [1.0.0] - 2026-12-26

### 新增 / Added
- **零依赖模块化架构**：将 Host 逻辑拆分为职责单一的 ESM 模块（`src/provenance.js`、`src/prompt.js`、`src/config.js`、`src/stats.js`、`src/models.js`、`src/events.js`），保持零外部运行时依赖与完全向后兼容的公共导出。
- **SSE 实时推送（`GET /composer-autocomplete/events`）**：Host 在状态切换（`generating` / `ready` / `ABSTAIN` / `error` / `turn/start` / `dismiss` / 设置或模型变更）时即时推送至前端；客户端优先通过 `EventSource` 接收更新，页面隐藏时自动断开、恢复可见重连，流异常时无缝回退至动态退避轮询。
- **Prompt `V2.5` 中英双语自适应**：自动识别当前会话主语言，英文对话使用原生英文系统提示词与英文对话标签（`User[typed]:` / `Assistant:`），减少轻量模型在中英文场景下的语言串台。
- 新增 `CHANGELOG.md` 规范记录版本变更。

## [0.9.0] - 2026-12-26

### 新增 / Added
- **免改 YAML 的可视化模型与单价配置**：
  - 独立持久化配置文件 `~/.dsh/composer-autocomplete-config.json`（覆盖 `cordis.patch.yml` 默认值，升级不丢失，写盘失败自动回滚）。
  - 新增同源接口 `GET /composer-autocomplete/models`（支持 `?refresh=1`）与 `GET / POST /composer-autocomplete/config`（实时生效，无需重启 DSH）。
  - 在「设置 → 自动补全」新增 **模型与费用** 卡片，支持模型下拉选择、刷新目录以及货币/每百万 token 单价即时保存。
- **视觉统一与市场截图**：统一 `icon.svg`、`assets/icon-180.png` 与设置侧边栏图标为对话气泡风格；新增 `screenshots.json` 与明/暗双主题展示图。

## [0.8.4] - 2026-12-26

### 修复与优化 / Fixed & Improved
- **Host 可靠性**：扩展脱敏日志白名单加入 `provider`、`model`、`code`；剩余超时预算不足时跳过后续付费回退候选；统计按日明细自动保留最近 90 天并改为防竞态异步写盘队列。
- **过滤规则**：`conflictsWithIntent` 补齐英文暂缓/只读保护；收紧多候选拦截正则，避免误杀含文件名或版本号（如 `A.js`、`HTTP/1.1`）的合法单句。
- **客户端体验**：`Tab` 采纳前校验焦点输入框为空；修复 `GhostText` 副作用依赖；新增可见性感知 + 动态退避轮询；单次向 `document.head` 注入样式；灰字附带 `Tab` 键帽提示、生成中气泡脉冲反馈、统计页「今日 / 累计」切换与两段式清空确认。

## [0.8.3] - 2026-12-26

### 初始发布 / Initial Fork Release
- Fork 自 `xKahnx/dsh-codex-like-composer-autocomplete` `v0.8.3`（MITNC-1.0），重命名为 `dsh-autocomplete-desktop` 并发布至 npm。
- 切换工具栏按钮图标为 Lucide `MessageSquareText`，补齐商店图标与中英双语文档、GitHub Actions CI。
