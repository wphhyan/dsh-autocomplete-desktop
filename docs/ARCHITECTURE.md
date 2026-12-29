# 架构与接口说明

`index.js`（及 `src/{provenance,prompt,config,stats,models,events,contract}.js`）在 DSH 宿主内跟踪会话、调用 `ctx.llm` 和提供同源 HTTP / SSE 接口。`client.js` 通过 DSH 模块表使用 React，负责设置、占位文字和键盘交互。使用方法见 [README](../README.md)。

## 触发和去重

1. 客户端加载时将保存的偏好连同 `init: true` 交给 `POST /state`。本轮宿主运行只初始化一次。其他窗口后续的初始化只能读回现有值。实际点击设置可以单独提交变化字段。`escDismiss` 在浏览器处理。升级保留已保存的偏好，只有缺失项才采用新默认值。
2. 总开关开启且输入框有会话时，客户端优先通过 `GET /events?sessionId=…` 建立同源 SSE 长连接接收实时推送（生成中、就绪、留空、错误、设置变更均即时送达，同一会话共用一个约 3.5 秒的心跳计时器，每次构造并序列化一份完整状态快照，分别写入各连接；页面隐藏时自动断开，恢复可见重连）。当运行环境不支持 `EventSource` 或流断开时，自动无缝回退到可见性感知的动态退避轮询（`GET /suggestion?sessionId=…`，生成中约 350ms、空闲等待约 650ms、稳态约 2500ms）。轮询与 SSE 均不能修改设置。旧版查询参数 `turns`、`memory` 和 `onOpen` 不再生效。
3. 宿主监听 `session/event`。`turn/start` 取消旧请求，`user/message` 只选真人来源，`assistant/message` 取文本。`turn/end` 正常完成并有问答时，若过去 15 秒有过该会话的有效轮询，允许尝试预测。切走后短时间内仍可能满足活动条件。
4. 允许打开会话预测时，首次访问可由 `sessions.get(sid).readEvents()` 或 `sessionQuery.readSession(sid)` 恢复问答。只有模型选择事件不会将历史标记为已读。加载期间若有新的实时问答，放弃迟到的历史快照。关闭此选项后，即使内存已有旧轮，轮询也不会为它新发预测。
5. `triedKey` 区分当前问答和上下文配置。相同条件下，结果、留空、失败和主动忽略都不会因轮询重试。轮数或记忆变化会使旧建议失效。关闭总开关撤销预测和活动标记。

## 输入和模型调用

- 每个会话保留最近 40 轮已完成问答。`contextTurns` 默认 3，可选 1–5。近期文字共用 `maxInputChars`（默认 3600），优先保留最新问答。内容过长时从中间省略。输入仅含文本，推理块、工具参数和图片不参与。
- `memory` 默认开启。从同会话近期问答之前选最多 `memoryRounds` 轮（默认 6），合计最多 `memoryChars` 个字符（默认 600），含标题、标签与换行。每条可用篇幅约四分之三留给提问，其余空间用于回复摘要。较长的提问和回复都保留首尾。插件在本地截取，关闭短记忆则完全省去这一段。
- 短记忆中已知是原样采纳的消息，只保留采纳标签和回复摘要，省略原建议正文。改写过的消息保留来源标签，能完整放下时也保留片段标记。重启后回填历史的来源仍为未知。
- V2.8 按手打文字选择预测语言，日语和韩语使用英文对话标签及对应语言的输出指令，只猜下一句。优先采信最新明确意图，区分助手的提议和用户的要求。`Tab` 的上报只在匹配有效建议时记录，发送后做字符比对，区分手打、采纳未改、采纳后修改或历史来源未知。采纳内容和来源未知的历史消息对口吻的参考价值较低。未发送的灰字不会单独注入历史。
- 明确请预测器发言或投票时，插件会在本地留空，计为一次 `ABSTAIN`，不调用模型。普通技术讨论仍可预测。若候选改写授权含义，或照搬上一条已采纳建议的长句首尾，插件也可能留空。还会检查候选是否复读最近 3 轮里有采纳记录的长句，或把明确暂缓发送、修改、选择的要求误当作同意。后置过滤只能覆盖部分措辞，已调用的模型仍可能产生费用。
- 本轮采纳快照与实际消息前缀完全匹配，且新增内容只有括号内的疑问符号、明确拒绝或犹豫时，命中批注规则会本地留空。此轮只在预测侧保留手打批注，回复缩为省略标记，防止旧提案从近期记录或早期摘要重新进入预测。统计仍按修改后采纳计，原生会话不变。普通括号补充和无采纳快照的消息不套用此规则。

- 优先使用固定模型或当前会话模型。实时事件没有提供模型时，尝试读取 `session.requestHeader()?.config` 中的服务商与模型标识。无法确认服务商时，`strict` 和 `same` 返回 `NO_SESSION_MODEL`，仅 `any` 允许跨服务商从目录选择。默认只尝试首选模型。fallback 可选 strict、same、any，分别表示只用首选、同服务商回退和允许跨服务商。需要时才查询模型目录，优先轻量文本模型。总计最多 4 个候选。`provider` 和 `model` 默认均为 `auto`。
- `timeoutMs` 默认 25000，覆盖模型目录、准备和流式输出。超时后宿主结算并请求停止，迟到的结果失效；剩余预算不足时跳过后续回退候选以避免无效计费。上游是否停止执行及计费取决于提供商。切换设置、新一轮或卸载导致的取消不算已完成预测。
- `status` 是当前状态，取 `idle`、`generating`、`ready` 或 `error`。`outcome` 是已结算结果，取 `PREDICTED`、`ABSTAIN`、`TIMEOUT` 或 `ERROR`。留空不触发错误或候选重试。多行候选、超过字符上限的建议、因输出上限中断的回复和明显代答等也计入 `ABSTAIN`。

## 客户端

- `conversation.input.left` 注册对话气泡开关。`conversation.input.placeholder` 按会话匹配，按需注册和释放。`plugins.bundle.config` 与 `settings.section` 共用设置界面，可见时每 5 秒读取统计和配置，隐藏时暂停。两条 GET 各自使用 ETag 和 If-None-Match，未变化时返回无正文的 304。统计标识随内存变更序号、本地日期、配置修订和存储状态变化。配置标识也跟踪表达偏好。重启后旧标识自动失效。客户端只在内存复用成功快照，错误后完整重读。
- 窗口保留 `dsh-composer-autocomplete:enabled`、`dsh-composer-autocomplete:prefs`，通过同源 `storage` 事件接收变化。宿主用 `settingsEpoch` 标识本次运行，`settingsRevision` 标识当前设置版本。轮询只接受当前有效的响应，不能把旧偏好写回宿主。
- 焦点位于对应输入框、输入框为空且灰字有效时，`Tab` 优先通过 `captureInsertion` 和 `insertText` 写入草稿，旧接口回退到 `setDraft`。`Esc` 可按会话屏蔽当前建议 ID 并通知宿主，迟到的同一条不会闪回。客户端在轮询失败后清理旧建议，5 秒没刷新时拒绝采纳。正常轮询会延长有效期。统计面板支持「今日 / 累计」切换，清空统计需二次确认。

## 同源 HTTP 接口

以下路径均带前缀 `/composer-autocomplete`。非 GET 写接口校验 `Sec-Fetch-Site`/`Origin`（拒绝跨站来源，返回 403）与 `Content-Type`（非 JSON 返回 415），请求体超过 64 KiB 返回 413 并停止缓冲。。设置快照包含 `settingsReady`、`settingsEpoch`、`settingsRevision`、`enabled`、`predictOnOpen`、`contextTurns`、`memory`。回执中的 `epoch` 取自显示该条建议或错误时的 `settingsEpoch`。兼容旧客户端时仍接受未带 `epoch` 的建议采纳和按 ID 撤销请求。

预测错误通过 `error` 返回固定错误码，`errorId` 标识本次失败，`errorModel` 给出对应的 `{provider, model}` 或 `null`。宿主丢弃原始报错文本，客户端根据错误码显示本地化提示。所有候选都失败且有候选超时时，优先报告超时。达到本地调用或预算上限时，直接报告对应限制。

| 方法和路径 | 输入 | 行为 |
|---|---|---|
| `POST /state` | 首次可传 `{"init":true,"enabled":false,"predictOnOpen":true,"contextTurns":3,"memory":true}`，变更时如 `{"contextTurns":2}` | 返回设置快照。已初始化时忽略后续初始化。轮数只接受 1–5 的整数，开关只接受布尔值 |
| `GET /session-state` | `?sessionId=…` | 有草稿或附件时约每 2.5 秒读取设置与暂停状态，不刷新在线标记、不回填历史、不返回建议 |
| `GET /suggestion` | `?sessionId=…` | 返回设置快照及 `status`、`suggestion`、`error`、`errorId`、`errorModel`、`abstained`、`outcome`。可能按规则触发打开会话预测 |
| `GET /events` | `?sessionId=…` | 建立同源 SSE 长连接，实时推送 `event: state`（同 `/suggestion` 负载）与 `event: ping` 心跳 |
| `POST /privacy` | `{sessionId, epoch, privateSession, privacyRevision}` | 退出须匹配当前保护版本。过期返回 409。状态通过会话快照和 SSE 同步，写失败返回 503 并在当前进程保护 |
| `POST /preferences/reset` | `{action:"reset", epoch}` | 单独清空表达偏好，使旧反馈和使用旧风格的请求失效，不清除质量统计 |
| `POST /shown` | `{sessionId, id, epoch}` | 可见占位挂载后的展示回执，由宿主按当前建议去重 |
| `POST /provenance` | `{sessionId, kind:"accept", suggestionId, text, epoch, receipt}` 或同一标识下的 `kind:"undo"`（不传正文） | 每次插入独立编号。撤销回执只作用于对应插入，保留同一建议在其他窗口的采纳。兼容旧版无编号采纳。 |
| `POST /dismiss` | `{sessionId, id, epoch}` 或 `{sessionId, errorId, epoch}` | 分别撤下匹配的建议或错误。缺少目标、过期或不匹配时返回 `ignored:true` |
| `GET /prices` | 可选 `?refresh=1` | 返回在线查询的 OpenRouter 公开参考价格（美元/百万 tokens），24 小时缓存；源不可达时回退旧缓存并标 `stale:true`，无缓存返回 502 |
| `GET /prices/match` | `?q=…`，可选 `&provider=…`、`&limit=…` | 对模型名做归一化与关键词模糊匹配（忽略路由前缀、供应商名与日期/构建后缀），返回 `keywords` 和按分值排序的 `candidates`（含完整 id、名称、三项单价、`score`、`matchedTokens`）；复用 24 小时价格缓存，离线时回退旧缓存并标 `stale:true`，无缓存返回 502；`q` 为空或超过 200 字返回 400 |
| `GET /fx` | 可选 `?refresh=1` | 返回 USD→CNY 参考汇率（`rate`、`source`、`sourceUrl`、`fetchedAt`、`providerUpdatedAt`、`stale`），1 小时缓存；优先 open.er-api.com，失败回退 frankfurter.dev，再失败回退旧缓存并标 `stale:true`，无缓存返回 502 |
| `GET /models` | 可选 `?refresh=1` | 返回过滤非文本模型并按轻量优先排序的候选模型目录与当前生效的 `provider`/`model` |
| `GET / POST /config` | GET 返回配置、`settingsEpoch` 和 `configRevision`。POST 只提交修改项，携带对应的 `baseEpoch` 与 `baseRevision` | 响应同时附带宿主支持的 `reasoningEfforts` 列表，设置页据此渲染思考强度选项。不同字段可合并。同一字段或宿主代次冲突返回 409 和最新配置。旧客户端可省略两个版本字段。读失败时拒绝保存 |
| `POST /storage/retry` | `{"action":"retry"}` 重读异常文件。`{"action":"backup-reset","target":"config"}` 仅适用于已确认损坏的配置 | 原配置可正常读取时拒绝复位。备份失败则保持锁定。配置或受限额约束的统计不可读时暂停预测，重读不直接触发请求 |
| `GET /status` | 无 | 返回设置、`promptVersion`、`config`、`present` 及 `sessions`。包含会话标识、模型和错误诊断，避免对外公开 |
| `GET /stats` | 无 | 按 `today`、`totals`、`variants` 展示计数和比率，含 `pricing`、`storage` 和持久化状态。`modelCalls`、`timeoutRate`、`errorRate`、`acceptedUnchanged`、`acceptedEdited`、`estimatedCost`、`updatedAt` 与顶层 `persistent` 设置页未直接展示，作为诊断接口字段保留并由测试覆盖 |
| `POST /stats/reset` | `{"action":"reset"}` | 清空全部统计，取消生成中的预测，保留已显示的建议和草稿。未开启持久化时 `persisted:false`，写盘失败返回 HTTP 500 |

统计文件只存汇总（按日明细自动保留最近 90 天，`totals` 保留累计总数，定时写盘走异步队列）。清空时切换统计代次，不删除草稿，也不让旧预测的迟到结果、采纳、忽略或撤销重新计入。插件的宿主日志只记录事件名与脱敏结构化元数据（含 `provider`、`model`、`code` 等），避免写出建议、聊天原文或提供商错误正文。详见 [统计口径与实验](./EXPERIMENT.md)。

设置页的 `$` / `¥` 图标切换会按 `/fx` 返回的 USD→CNY 汇率换算输入 / 输出 / 缓存读单价草稿（含所选模型单价），保存通用单价时提交 usdCny，宿主同步换算全部模型单价和每日预算，并持久化 unitsPerBase（每个原始记账单位对应的当前币种金额）。统计按派发时的系数折回原始单位，展示时使用当前系数；汇率不可得时保持原货币与价格不变，刷新失败但有旧缓存时继续使用旧汇率并标注离线缓存。

## 开发验证

在源码目录执行 `npm run check` 和 `npm test`。按 [README](../README.md) 安装测试依赖即可运行 `npm run test:package` 检查真实压缩包和宿主版本范围。合成用例覆盖宿主事件、历史竞态、输入预算、短记忆范围、超时与迟到结果、来源比对、统计重置、拒绝标记、插件槽位、快捷键和窗口同步；`test/contracts.test.mjs` 额外校验宿主与客户端的枚举、轮数边界、variant key 格式和错误码集合一致，客户端测试共用 `test/helpers/tree.mjs` 的渲染树遍历工具。真实模型的预测表现与桌面加载需要单独验证。

发布包只包含运行时文件、图标、语言元数据与文档（见 `package.json` 的 `files`）。`screenshots.json` 与 `assets/screenshot-*.png` 仅用于仓库和市场展示，不随 npm 包发布。

## 会话暂停

`POST /composer-autocomplete/pause` 接收 `{sessionId,paused,epoch}`，epoch 必须匹配当前宿主。暂停仅存于宿主内存，取消本轮生成并撤下建议。SSE 与轮询共享 paused 字段；恢复后会立即重新预测当前已完成的一轮（若存在），全局关闭总开关会清除所有单会话暂停。suggestion.resolved 记录选中的候选，不推断服务商内部路由。

## Prediction quality (1.7)

The generating and ready payloads carry a per-attempt timingId. POST /composer-autocomplete/input-start sends only sessionId, epoch and timingId. The host checks the current attempt and statistics epoch. The first valid typing or display signal wins across windows. A typing signal during generation counts only if a suggestion becomes ready. GET /composer-autocomplete/stats includes quality counters in each summary and cumulative models grouped by hashed provider, model and requested effort.

## 1.9 模块边界与本地构建

桌面端仍加载根目录的 `client.js`。开发时编辑下表中的源文件。入口与每个独立模块各有自己的作用域，数据和回调通过参数传入。

| 源文件 | 职责 |
| --- | --- |
| `client/main.js` | 注册 DSH 槽位、连接 React 状态与宿主、处理草稿及设置 |
| `client/transport.js` | 管理每个输入框的 SSE、轮询回退、可见性、重连和卸载。异步返回后重新读取当前写入状态和设置代次 |
| `client/stats.js` | 根据统计快照渲染质量与费用，切换范围及清空操作由入口回调处理 |
| `client/locale.js`、`client/styles.js` | 中英文文案和样式 |
| `src/http.js` | 注册 HTTP 路由，统一检查方法、来源、请求体大小和错误响应 |
| `src/catalog-routes.js` | 使用宿主注入的服务处理模型列表、参考价格、价格匹配和汇率查询 |

在仓库根目录运行 `npm run build:client`。生成器只处理入口中单行、相对路径、无别名的具名导入，子模块使用顶层具名函数或常量导出，不再引入其他模块。构建不联网。源码与生成文件一起维护，`npm run check` 和 `npm test` 会检查两者是否一致。安装包仅包含生成后的客户端及宿主所需模块，无需运行构建脚本。

## 2.0 个性化与隐私边界

- `config.personalization` 默认关闭。开启后只从已完成、未暂停、非隐私的实时手打轮次提取表达特征。还原历史、已知 Tab 采纳、疑似与建议重合的消息和超过 8000 码点的消息不作为手打样本。手打依据事件和回执估计，不能识别所有粘贴或改写。短句最多 12 个码点，中句 13–40 个，其余为长句。
- `src/preferences.js` 把汇总数字写入 `~/.dsh/composer-autocomplete-preferences.json`。按建议长度统计的反馈只用于展示。达到阈值后按当前对话语言附加固定提示，实际使用时统计分组带 `.style`。不增加模型调用，提示可能略增输入费用。清除后若开关仍开启，学习从下一轮继续。
- `src/private-sessions.js` 将会话 ID 的 SHA-256 摘要与保护状态写入 `~/.dsh/composer-autocomplete-private-sessions.json`，不记录正文。为避免重新引入受保护内容，退出后仍保留不回填标记。最多 10000 条，满时不淘汰。文件不可读或损坏时停止全部预测和学习，请恢复可信副本并重启，删除文件会丢失保护边界。
- 两个文件均以 0600 原子写入。自定义配置文件时使用其路径加 `.preferences.json` 和 `.private-sessions.json`。关闭配置持久化后两项仅在内存中有效。关闭统计持久化也会使表达偏好仅保留在内存。保护范围仅限本插件当前宿主所管理的会话，其他插件、分支会话及主对话不受此开关控制。
