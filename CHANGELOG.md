# 更新日志

本项目基于 [xKahnx/dsh-codex-like-composer-autocomplete](https://github.com/xKahnx/dsh-codex-like-composer-autocomplete)（`v0.8.3`，MITNC-1.0）维护演进。

## [1.2.0](https://github.com/wphhyan/dsh-autocomplete-desktop/releases/tag/v1.2.0) - 2026-12-28

- 在输入栏暂停或恢复当前会话的预测，同一宿主的多个窗口同步，重启后解除暂停。
- 有灰字时悬停预测开关可查看实际选中的服务商和模型，包括回退结果。
- 今日、累计与策略分组新增已判定样本、综合采纳率和每次采纳估算费用。用量或计价不完整时隐藏单位成本。

## [1.1.5](https://github.com/wphhyan/dsh-autocomplete-desktop/releases/tag/v1.1.5) - 2026-12-28

- 过滤与暂缓发布、合并、上线、修复冲突的短指令，窗口隐藏后丢弃在途轮询结果。
- 区分推送连接与轮询在线期，每次派发前确认会话仍在线。目录单项超时后继续查询允许的候选。
- 估算金额累计及旧数据读取统一保留 12 位小数，修复达到预算后多调用一次的问题。更新市场功能示意图。

## [1.1.4](https://github.com/wphhyan/dsh-autocomplete-desktop/releases/tag/v1.1.4) - 2026-12-28

- 自动预测可从宿主读取当前会话模型。无法确定服务商时默认暂停，只有明确允许跨服务商才会从全目录选择。
- 分别跟踪偏好的写入与失败状态，关闭预测失败时保留提示和重试入口。
- 多窗口只保存编辑过的字段，同时修改同一项会提示冲突。修改超时不会覆盖另一窗口设好的调用额度。
- 读取配置或统计失败时保护原文件，提供重读和恢复操作。配置未知时暂停预测，统计未知时暂停受每日限额约束的调用。
- 修正 Desktop 安装说明，在 CI 中解包检查 npm 产物、名称、图标、宿主与客户端入口及 DSH 版本范围。

## [1.1.3](https://github.com/wphhyan/dsh-autocomplete-desktop/releases/tag/v1.1.3) - 2026-12-27

- 修复 DSH Desktop 0.4.0-rc.1 将「对话预测」标记为不兼容并拒绝加载的问题。

## [1.1.2](https://github.com/wphhyan/dsh-autocomplete-desktop/releases/tag/v1.1.2) - 2026-12-27

- DSH 插件页面使用「对话预测」作为中文名称，并通过安装包提供专属对话气泡图标。

## [1.1.1](https://github.com/wphhyan/dsh-autocomplete-desktop/releases/tag/v1.1.1) - 2026-12-27

- 预测失败时显示简明的中英文处理建议。轮询、推送、诊断和日志只使用固定错误码及必要的模型信息，配置与统计写盘失败时隐藏本机路径。
- 用宿主运行标识和建议或错误的 ID 校验回执，避免其他窗口延迟到达的 Esc 撤下新建议或误记忽略。
- 调用次数、已上报用量和估算费用按请求发出日及当时的单价记录。区分完整计价和部分计价。清空统计时取消尚在生成的预测，避免旧请求的回退占用新额度。
- 保存调用限制时保留编辑中的模型单价，并标明对照分组使用累计数据。

## [1.1.0] - 2026-12-27

- Tab 优先使用宿主支持撤销的插入接口，编辑期间暂停订阅。保留 1.0.1 的首轮预测逻辑。
- 新增实际展示率、Tab 采纳、未展示、保留字数、展示耗时分位数、每千次展示调用和费用估算。
- 可配置超时、候选数、每日调用上限、每日估算预算以及指定模型的单价。
- V2.7 优先识别用户手打语言，改进跨语言暂缓指令识别与英文短记忆长度控制。

## [1.0.1] - 2026-12-27

- V2.6 首轮优先预测与用户目标相关的具体追问。首轮完成后 15 秒内输入框才连接时可补触发一次，无需开启历史预测。仍允许主动留空。
- 关闭时清空问答缓存，停止采集正文。启用历史恢复后仍可回读会话。过滤末轮缺少真人文本或助手文本的历史。
- 初始化尊重宿主轮数和记忆配置，写入失败提示重试。模型配置与统计独立持久化。
- 升级后默认仅尝试首选模型。设置中可选择同服务商回退或明确允许跨服务商。
- 设置写入后重新同步推送，心跳携带完整状态，断流自动转轮询。

## [1.0.0] - 2026-12-26

### 新增
- **零依赖模块化架构**：将 Host 逻辑拆分为职责单一的 ESM 模块（`src/provenance.js`、`src/prompt.js`、`src/config.js`、`src/stats.js`、`src/models.js`、`src/events.js`），保持零外部运行时依赖与完全向后兼容的公共导出。
- **SSE 实时推送（`GET /composer-autocomplete/events`）**：Host 在状态切换（`generating` / `ready` / `ABSTAIN` / `error` / `turn/start` / `dismiss` / 设置或模型变更）时即时推送至前端；客户端优先通过 `EventSource` 接收更新，页面隐藏时自动断开、恢复可见重连，流异常时无缝回退至动态退避轮询。
- **Prompt `V2.5` 中英双语自适应**：自动识别当前会话主语言，英文对话使用原生英文系统提示词与英文对话标签（`User[typed]:` / `Assistant:`），减少轻量模型在中英文场景下的语言串台。
- 新增 `CHANGELOG.md` 规范记录版本变更。

## [0.9.0] - 2026-12-26

### 新增
- **免改 YAML 的可视化模型与单价配置**：
  - 独立持久化配置文件 `~/.dsh/composer-autocomplete-config.json`（覆盖 `cordis.patch.yml` 默认值，升级不丢失，写盘失败自动回滚）。
  - 新增同源接口 `GET /composer-autocomplete/models`（支持 `?refresh=1`）与 `GET / POST /composer-autocomplete/config`（实时生效，无需重启 DSH）。
  - 在「设置 → 自动补全」新增 **模型与费用** 卡片，支持模型下拉选择、刷新目录以及货币/每百万 token 单价即时保存。
- **视觉统一与市场截图**：统一 `icon.svg`、`assets/icon-180.png` 与设置侧边栏图标为对话气泡风格；新增 `screenshots.json` 与明/暗双主题展示图。

## [0.8.4] - 2026-12-26

### 修复与优化
- **Host 可靠性**：扩展脱敏日志白名单加入 `provider`、`model`、`code`；剩余超时预算不足时跳过后续付费回退候选；统计按日明细自动保留最近 90 天并改为防竞态异步写盘队列。
- **过滤规则**：`conflictsWithIntent` 补齐英文暂缓/只读保护；收紧多候选拦截正则，避免误杀含文件名或版本号（如 `A.js`、`HTTP/1.1`）的合法单句。
- **客户端体验**：`Tab` 采纳前校验焦点输入框为空；修复 `GhostText` 副作用依赖；新增可见性感知 + 动态退避轮询；单次向 `document.head` 注入样式；灰字附带 `Tab` 键帽提示、生成中气泡脉冲反馈、统计页「今日 / 累计」切换与两段式清空确认。

## [0.8.3] - 2026-12-26

### 初始发布
- Fork 自 `xKahnx/dsh-codex-like-composer-autocomplete` `v0.8.3`（MITNC-1.0），重命名为 `dsh-autocomplete-desktop` 并发布至 npm。
- 切换工具栏按钮图标为 Lucide `MessageSquareText`，补齐商店图标与中英双语文档、GitHub Actions CI。
