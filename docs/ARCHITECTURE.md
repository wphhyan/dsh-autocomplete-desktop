# 架构与接口说明

`index.js` 与 `src/` 下的模块化脚本在 DSH 宿主内跟踪会话、调用 `ctx.llm` 并提供同源 HTTP 与 SSE 接口。`client.js` 由 `client/` 下的源文件扁平构建而成，通过 DSH 模块表加载 React，负责设置页、灰字占位和键盘交互。使用方法见 [README](../README.md)。

## 触发和去重

1. 客户端加载时携带 `init: true` 将本地偏好发往 `POST /state`。宿主单次运行只初始化一次，其他窗口后续初始化只读回现有值。点击控件时单独提交变更字段，`escDismiss` 在浏览器本地处理。升级保留已保存偏好，缺失项取默认值。
2. 总开关开启且输入框绑定会话时，客户端优先通过 `GET /events?sessionId=...` 建立同源 SSE 长连接，实时接收生成中、就绪、留空、错误和设置变更。同一会话共享一个约 3.5 秒的心跳计时器，每次构造并序列化一份状态快照分别写入各连接。页面隐藏时断开，恢复可见后重连。不支持 `EventSource` 或流中断时，自动回退到可见性感知的动态轮询 `GET /suggestion?sessionId=...`，生成中约 350 ms、空闲约 650 ms、稳态约 2500 ms。SSE 和轮询均不能修改设置，旧查询参数 `turns`、`memory` 和 `onOpen` 不再生效。
3. 宿主监听 `session/event`。`turn/start` 取消旧请求，`user/message` 只采集真人消息，`assistant/message` 提取文本。`turn/end` 正常完成且存在问答时，如果过去 15 秒内有该会话的有效轮询或连接，宿主允许发起预测。切走会话后短时间内仍可能满足活动条件。
4. 开启「打开会话时自动补全」后，首次访问会通过 `sessions.get(sid).readEvents()` 或 `sessionQuery.readSession(sid)` 恢复历史问答。仅有模型选择事件不会把历史标为已读。加载历史期间若出现新实时问答，丢弃迟到的历史快照。关闭该项后，即使内存中已有旧轮次，轮询也不会为其发起预测。
5. `triedKey` 结合当前问答与上下文配置去重。相同条件下，结果、留空、失败和主动忽略都不会因轮询重复触发。轮数或短记忆变化会使旧建议失效，关闭总开关会撤回预测和活动标记。

## 输入和模型调用

- 每个会话在内存中保留最近 40 轮已完成问答。`contextTurns` 默认 3，可选 1 至 5。近期问答共用 `maxInputChars` 上限（默认 3600 字符），优先保留最新轮次，长消息从中间截断。输入仅含纯文本，排除推理块、工具参数和图片。
- `memory` 默认开启，在近期问答之前最多选取 `memoryRounds` 轮（默认 6 轮），合计不超过 `memoryChars`（默认 600 字符，含标题、标签和换行）。每条摘录约四分之三篇幅留给用户提问，其余用于回复摘要，长文保留首尾。截取全部在本地完成，关闭短记忆则省去该段。
- 短记忆中已知为原样采纳的消息，只保留采纳标签与回复摘要，省略原建议正文。改写过的消息保留来源标签，空间允许时保留片段标记。重启后回填的历史来源标为未知。
- V2.8 提示词按手打文本判断输出语言，日语和韩语使用英文对话标签与对应语言指令，只预测下一句。规则优先采信最新明确意图，区分助手提议和用户要求。`Tab` 回执只在匹配有效建议时记录，发送后做字符比对区分手打、采纳未改、采纳后修改或来源未知。采纳内容和来源未知历史的口吻权重较低，未发送灰字不会注入历史。
- 明确要求预测器发言或投票时，插件本地留空并计为 `ABSTAIN`，不调用模型。普通技术讨论不受影响。若候选改写授权含义、照搬上一条已采纳建议的长句首尾、复读最近 3 轮已采纳长句，或将明确暂缓发送、修改、选择的要求误转为同意，后置过滤也会将其留空。后置过滤只覆盖部分措辞，已发出的模型调用仍可能计费。
- 本轮采纳快照与实际发送消息前缀完全一致，且末尾仅追加括号内的疑问、明确拒绝或犹豫时，触发批注规则并本地留空。预测侧仅保留手打批注，回复缩为省略标记，防止旧提案重新进入上下文。统计仍按修改后采纳计算，原生会话记录不变。普通括号补充和无采纳快照的消息不触发该规则。
- 模型路由优先使用固定模型或当前会话模型。实时事件缺少模型信息时，尝试读取 `session.requestHeader()?.config` 的服务商和模型标识。无法确认服务商时，`strict` 和 `same` 返回 `NO_SESSION_MODEL`，仅 `any` 允许跨服务商从目录选择。`fallback` 可选 `strict`（仅首选）、`same`（同服务商回退）和 `any`（允许跨服务商），默认 `strict`。需要时才查询目录，优先轻量文本模型，总计最多尝试 4 个候选。`provider` 和 `model` 默认均为 `auto`。
- `timeoutMs` 默认 25000 ms，覆盖目录查询、准备和流式输出。超时后宿主结算并发出取消，迟到结果丢弃，剩余预算不足时跳过后续回退候选。上游是否立即中止执行与计费取决于服务商。因切设置、新一轮或卸载取消的请求不计为已完成预测。
- `status` 取 `idle`、`generating`、`ready` 或 `error`。`outcome` 取 `PREDICTED`、`ABSTAIN`、`TIMEOUT` 或 `ERROR`。留空不触发错误或候选重试。多行输出、超过字符上限、因输出上限截断或明显代答的候选也计入 `ABSTAIN`。

## 客户端

- `conversation.input.left` 注册工具栏开关，`conversation.input.placeholder` 按会话动态注册和释放。`plugins.bundle.config` 与 `settings.section` 共用设置界面，可见时每 5 秒检查配置与统计，隐藏时暂停。两条 GET 请求使用 `ETag` 和 `If-None-Match`，未变化时返回 304。统计 ETag 跟踪内存变更序号、本地日期、配置修订和存储状态，配置 ETag 额外跟踪表达偏好，重启后旧标识失效。客户端仅在内存复用成功快照，出错后全量重读。
- 浏览器保存 `dsh-composer-autocomplete:enabled` 与 `dsh-composer-autocomplete:prefs`，通过同源 `storage` 事件同步。宿主用 `settingsEpoch` 标识本次运行，`settingsRevision` 标识配置版本。客户端只接受当前代次响应，避免旧偏好回写宿主。
- 焦点在对应空输入框且灰字有效时，`Tab` 优先通过 `captureInsertion` 和 `insertText` 写入完整草稿，旧接口回退 `setDraft`。`Ctrl/Alt/⌘+→` 写入前半句并记录渐进采纳状态，光标停在末尾且内容仍为原建议前缀时，连续按键可逐段追加且不重复上报 `/provenance`，光标移到中间或手动改写后交回系统移动。`Esc` 按会话屏蔽当前建议 ID 并通知宿主，阻止迟到消息闪回。轮询失败后清理旧建议，超过 5 秒未刷新则拒绝采纳。统计面板支持今日和累计切换，清空统计需二次确认。

## 同源 HTTP 接口

以下路径均带前缀 `/composer-autocomplete`。非 GET 写接口校验 `Sec-Fetch-Site` 与 `Origin`（跨站返回 403）及 `Content-Type`（非 JSON 返回 415），请求体超过 64 KiB 返回 413 并停止缓冲。设置快照包含 `settingsReady`、`settingsEpoch`、`settingsRevision`、`enabled`、`predictOnOpen`、`contextTurns`、`memory`。回执中的 `epoch` 取自展示该建议或错误时的 `settingsEpoch`，兼容旧客户端省略 `epoch` 的采纳与撤销请求。

预测失败通过 `error` 返回固定错误码，`errorId` 标识本次失败，`errorModel` 给出 `{provider, model}` 或 `null`。宿主丢弃服务商报错原文，客户端按错误码展示本地化文案。所有候选均失败且存在超时候选时优先报超时。

| 方法和路径 | 输入 | 行为 |
|---|---|---|
| `POST /state` | 首次可传 `{"init":true,"enabled":false,"predictOnOpen":true,"contextTurns":3,"memory":true}`，变更时只传变化项如 `{"contextTurns":2}` | 返回设置快照。已初始化时忽略后续初始化。轮数只接受 1 至 5 的整数，开关只接受布尔值 |
| `GET /session-state` | `?sessionId=...` | 有草稿或附件时约每 2.5 秒读取设置与暂停状态，不刷新在线标记、不回填历史、不返回建议 |
| `GET /suggestion` | `?sessionId=...` | 返回设置快照及 `status`、`suggestion`、`error`、`errorId`、`errorModel`、`abstained`、`outcome`，按规则触发打开会话预测 |
| `GET /events` | `?sessionId=...` | 建立同源 SSE 长连接，推送 `event: state`（同 `/suggestion` 负载）与 `event: ping` 心跳 |
| `POST /privacy` | `{sessionId, epoch, privateSession, privacyRevision}` | 退出需匹配当前保护版本，过期返回 409。状态通过会话快照和 SSE 同步，写盘失败返回 503 并在当前进程维持保护 |
| `POST /preferences/reset` | `{action:"reset", epoch}` | 清空表达偏好，使旧反馈和旧风格请求失效，不清除质量统计 |
| `POST /shown` | `{sessionId, id, epoch}` | 可见占位挂载后的展示回执，宿主按当前建议去重 |
| `POST /provenance` | `{sessionId, kind:"accept", suggestionId, text, epoch, receipt}` 或同编号下的 `kind:"undo"` | 每次插入独立编号，撤销只作用于对应插入并保留其他窗口采纳，兼容旧版无编号采纳 |
| `POST /dismiss` | `{sessionId, id, epoch}` 或 `{sessionId, errorId, epoch}` | 撤下匹配的建议或错误，缺少目标、过期或不匹配时返回 `ignored:true` |
| `GET /models` | 可选 `?refresh=1` | 返回过滤非文本模型并按轻量优先排序的候选目录与当前生效的 `provider` 和 `model` |
| `GET / POST /config` | GET 返回配置、`settingsEpoch`、`configRevision` 与 `reasoningEfforts`。POST 只提交修改项及 `baseEpoch`、`baseRevision` | 不同字段可合并，同字段或宿主代次冲突返回 409 与最新配置。旧客户端可省略版本字段，配置文件不可读时拒绝保存 |
| `POST /storage/retry` | `{"action":"retry"}` 或 `{"action":"backup-reset","target":"config"}` | 重读异常文件，或对已确认损坏的配置文件备份复位。原配置可读时拒绝复位，备份失败保持锁定，重读不直接触发预测 |
| `GET /status` | 无 | 返回设置、`promptVersion`、`config`、`present` 与 `sessions`，含会话标识、模型和错误诊断，请勿公开 |
| `GET /stats` | 无 | 按 `today`、`totals`、`variants`、`models` 返回预测质量、采纳率、延迟、Token、规则过滤明细 `quality.filterRules`、密钥脱敏拦截次数 `redactions` 与持久化状态 |
| `POST /test` | `{}` | 用当前配置发一次轻量探测请求，返回 `{ok, outcome, latencyMs, resolved, preview}` 或错误码，不写入统计、偏好或会话状态 |
| `POST /stats/reset` | `{"action":"reset"}` | 清空全部统计。未开启持久化返回 `persisted:false`。写盘失败返回 500 且保留内存计数与代次，不取消在途预测。落盘成功后才清零并取消生成中的预测，保留已显示建议和草稿 |

统计文件只保存汇总数据，按日明细保留最近 90 天，`totals` 保存累计总数，防抖写盘与重置均采用同步原子写入。清空统计时切换代次，不删除草稿，也阻止旧预测的迟到结果、采纳、忽略或撤销重新入账。宿主日志只输出事件名与脱敏元数据（含 `provider`、`model`、`code`），不记录建议正文、聊天原文或服务商报错正文。详见 [统计口径与实验](./EXPERIMENT.md)。

旧版配置文件和统计文件中遗留的价格、币种、汇率或每日预算字段在读取时会被忽略，升级无需手动迁移。除模型预测请求外，插件不向第三方价格或汇率接口发请求。

## 会话暂停

`POST /composer-autocomplete/pause` 接收 `{sessionId, paused, epoch}`，`epoch` 必须匹配当前宿主。暂停状态仅存于宿主内存，暂停时取消当前生成并撤下建议，SSE 与轮询共享 `paused` 字段。恢复后会立即重新预测当前已完成的一轮，关闭全局开关会清除所有单会话暂停。`suggestion.resolved` 记录选中候选，不推断服务商内部路由。

## 预测质量统计

`generating` 和 `ready` 负载携带每次预测独立的 `timingId`。`POST /composer-autocomplete/input-start` 只上报 `sessionId`、`epoch` 和 `timingId`。宿主校验预测尝试与统计代次，多窗口中以最先到达的有效开始输入或展示回执为准。生成期间收到开始输入信号，仅当该次预测最终进入 `ready` 时才计入。`GET /composer-autocomplete/stats` 在各统计桶中包含 `quality` 计数器、`quality.filterRules`、`redactions`，以及按服务商、实际调用模型和请求推理档位分组的累计 `models` 列表。

密钥脱敏拦截计数由 `src/privacy.js` 的 `redactSecretsWithCount` 在本地替换命中时累加，只记录整数次数，不保存或回显匹配片段。`client/stats.js` 的 `buildSanitizedStatsExport` 只导出白名单数值摘要 JSON，不含内部存储状态、提示词、建议原文或聊天内容。

## 模块边界与本地构建

桌面端加载根目录的 `client.js`，开发时修改下表源文件。入口与各模块保持独立作用域，数据和回调通过参数传入：

| 源文件 | 职责 |
| --- | --- |
| `index.js` | 宿主入口，组装配置、统计、隐私、会话、预测器并注册同源 HTTP 与 SSE 路由 |
| `src/predictor.js` | 预测调度循环、候选回退、硬超时控制、后置过滤与错误码归一 |
| `src/sessions.js` | 单会话上下文状态、历史回填、隐私与暂停标记、采纳归因与事件生命周期 |
| `src/http.js` | 注册 HTTP 路由，统一检查方法、来源、请求体大小、条件 GET 与错误响应 |
| `src/catalog-routes.js` | 处理 `GET /models` 模型目录查询 |
| `client/main.js` | 客户端入口，管理本地偏好、跨窗同步、隐私与暂停状态、配置与统计存储及工具栏开关 |
| `client/ghost.js` | 灰字占位槽位注册、Tab 采纳、Esc 忽略与撤销回执 |
| `client/settings.js` | 设置页与插件详情页，包含个性化、模型与策略及运行参数 |
| `client/stats.js` | 根据统计快照渲染质量、延迟、Token 与分组明细 |
| `client/transport.js` | 管理各输入框的 SSE、轮询回退、可见性、重连和卸载 |
| `client/locale.js`、`client/styles.js` | 中英文文案和样式 |

在仓库根目录运行 `npm run build:client` 构建 `client.js`。构建脚本只处理入口中单行、相对路径、无别名的具名导入，子模块只导出顶层具名函数或常量且不再引入其他模块，过程不联网。源码与构建产物一同提交，`npm run check` 和 `npm test` 校验两者一致。发布包只包含运行所需模块和生成的 `client.js`，安装时无需构建。

## 个性化与隐私边界

- `config.personalization` 默认关闭。开启后只从已完成、未暂停、非隐私的实时手打轮次提取特征，还原历史、已知 Tab 采纳、疑似与建议重合及超过 8000 码点的消息不计入手打样本。手打状态依据事件和回执估计，无法识别所有粘贴或改写。短句最多 12 个码点，中句 13 至 40 个码点，其余为长句。
- `src/preferences.js` 将汇总数字写入 `~/.dsh/composer-autocomplete-preferences.json`。按建议长度统计的反馈仅用于展示。达到阈值后按当前语言附加固定提示，统计分组追加 `.style`。不增加模型调用次数，提示可能略增输入用量。清除后若开关仍开，学习从下一轮继续。
- `src/private-sessions.js` 将会话 ID 的 SHA-256 摘要和保护状态写入 `~/.dsh/composer-autocomplete-private-sessions.json`，不记录正文。退出隐私模式后仍保留不回填标记。文件最多保存 10000 条，满时不淘汰。文件不可读或损坏时停止全部预测和学习，需恢复可信副本并重启，删除文件会丢失保护边界。
- 两个文件均以 `0600` 权限原子写入。使用自定义配置文件路径时，对应路径追加 `.preferences.json` 和 `.private-sessions.json`。关闭配置持久化后两项仅存于内存，关闭统计持久化也会使表达偏好仅存于内存。保护范围仅限本插件当前宿主管理的会话，不影响其他插件、分支会话或主对话。

## 开发验证

在仓库根目录执行 `npm run check` 和 `npm test`。按 [README](../README.md) 安装临时测试依赖后运行 `npm run test:package` 检查真实压缩包和宿主版本范围。合成测试覆盖宿主事件、历史竞态、输入预算、短记忆范围、超时与迟到结果、来源比对、统计重置、拒绝标记、插件槽位、快捷键和窗口同步。`test/contracts.test.mjs` 校验宿主与客户端的枚举、轮数边界、variant key 格式和错误码一致，客户端测试共用 `test/helpers/tree.mjs` 的渲染树工具。真实模型预测效果和桌面端加载需单独实机验证。

npm 发布包只包含运行时文件、图标、语言元数据与文档（见 `package.json` 的 `files`）。`screenshots.json` 和 `assets/screenshot-*.png` 仅用于仓库与插件市场展示，不随 npm 包发布。
