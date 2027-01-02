// Generated from client/main.js by npm run build:client.
;(() => {
'use strict'
// client/locale.js
const { ZH, EN } = (() => {
const ZH = {
  privacyEnter: '为此会话开启隐私。停止插件预测与学习，清除插件上下文。退出后只从新一轮开始。不会影响主对话。',
  privacyExit: '退出隐私。仅从新一轮开始，历史对话不会回填到插件。',
  privacyBlocked: '隐私会话中不会预测。请先退出隐私。',
  privacySuspended: '不预测', privacyOn: '隐私中', privacyOff: '隐私', privacyTemporary: '临时隐私',
  privacyPending: '确认中…', privacyUnknown: '⚠ 隐私未确认', privacyFailed: '隐私状态未确认。请先重试开启，再发送敏感信息。',
  privacyTemporaryWarning: '⚠ 隐私仅本次有效', privacyTemporaryError: '保存失败。当前已停止预测和学习，重启后可能回填历史对话。点击重试保存。',
  privacyTemporaryExit: '隐私仅本次运行有效，重启后可能回填历史对话。点击退出隐私。',
  privacyDamaged: '⚠ 隐私文件损坏', privacyDamagedHint: '隐私文件损坏或不可读。插件已停止预测和学习，无法切换。请修复文件并重启。',
  personalization: '本地表达偏好',
  personalizationHint: '开启后，插件在非隐私会话中跨会话统计手打消息特征与建议反馈。偏好文件只保存汇总数字。样本充足时向预测模型发送简短的风格提示。关闭后停止学习与使用，保留已有数据。',
  profileLanguage: 'zh',
  styleThreshold: '目前不附加风格提示。至少积累 8 条手打样本，且某项特征占比达到 75% 后才会使用。',
  stylePaused: '本地表达偏好已关闭，当前不会向预测模型附加风格提示。',
  preferencesSummary: '查看与清除偏好', preferencesSamples: '条手打样本', preferencesSample: '条手打样本',
  styleTag: '风格偏好',
  meanLength: '平均字数', shortRate: '短句占比（≤12 字）', questionRate: '问号结尾', punctuationRate: '句末标点',
  lengthFeedback: '按建议长度统计 · 已判定 / 有效采纳 / 完全重写',
  length_short: '短（≤12 字）', length_medium: '中（13–40 字）', length_long: '长（>40 字）',
  preferencesClearHint: '仅清除偏好，保留质量统计。开关保持开启时，新样本会继续积累。',
  preferencesClear: '清除表达偏好', preferencesConfirm: '再次点击确认清除', preferencesCleared: '已清除',
  preferencesResetFailed: '清除未确认，请重试', preferencesTemporary: '偏好仅保留到本次运行结束。',
  preferencesUnreadable: '无法读取偏好，暂停学习和使用。可在下方清除受损数据。',
  preferencesWriteFailed: '偏好未能保存，重启后可能丢失。',
  toggleOffTitle: '自动补全：关（点击开启；每轮回复结束会额外进行一次预测，默认仅用首选模型，开启回退时最多尝试 4 个候选；还可选在打开会话时预测）',
  toggleOnTitle: '自动补全：开（空输入框里的灰色字就是建议；每个会话各自保留自己的建议；Tab 采纳，Esc 忽略；草稿删空会重现，发送或新一轮后才作废；点击关闭）',
  toggleBusySuffix: '（预测中…）',
  settingsNav: '自动补全',
  settingsTitle: '自动补全',
  settingsGroup: '个性化',
  jumpNav: '快速定位', qualityNav: '预测质量', detailsTitle: '调用与用量明细',
  settingsEnableLabel: '启用自动补全',
  settingsEnableDesc: '这是全局开关。开启后，气泡按钮只暂停或恢复当前会话，暂停期间的问答仍可用于后续预测。开启后，每轮助手回复结束时会额外进行一次预测，默认仅用首选模型，开启回退时最多尝试 4 个候选（“打开会话时预测”由下方单独控制）。',
  settingsEscLabel: '按 Esc 忽略建议',
  settingsEscDesc: '开启：灰字显示时按 Esc 立即销毁本轮建议，下一轮才重新预测。关闭：Esc 不处理自动补全，建议只在本轮发送消息或关闭开关时失效（更接近 Codex 的行为）。',
  settingsOpenLabel: '打开会话时自动补全',
  settingsOpenDesc: '开启：首次打开一个新会话或旧会话（包括重启 DSH 之后）时，读取该会话最近的已完成对话并预测一次，每个会话各自独立。关闭：只在每轮助手回复结束后预测。',
  settingsTurnsLabel: '上下文轮数',
  settingsTurnsDesc: '预测时带上最近几轮完整的「你问 + 助手答」。轮数多会提供更多背景，未必猜得更准；可选 1–5 轮，默认 3 轮，近期问答合计最多 3600 字符（默认 maxInputChars）。短记忆另计，默认最多 600 字符。实际范围取决于策略和配置。',
  turnUnit: '轮',
  settingsMemoryLabel: '短记忆（本会话早期摘要）',
  settingsMemoryDesc: '默认开启。在最近几轮之前，再回看本会话最多 6 轮，摘要共 600 字以内。优先保留用户原话，长文截取首尾。摘要在本地提取，无需额外调用模型，但会增加预测时的输入用量。',
  settingsNote: '设置保存在当前浏览器。连接同一宿主的窗口会同步预测设置。',
  effectiveRate: '有效采纳率',
  rewriteRate: '完全重写率',
  meanRetention: '平均保留率',
  onTimeRate: '预测赶上率',
  unknownQuality: '未能判定',
  qualityNote: '从 1.7 起统计。括号内为样本数。有效采纳指发送时保留至少一个建议字符。赶上率按首次展示与开始输入的回执先后估算。— 表示数据不足。',
  reasonTitle: '留空原因（占预测次数）',
  reasonNames: '本地跳过|模型拒答|规则过滤|空输出|截断',
  modelAliasHint: '重启后，尚未再次使用的模型组合显示短编号。名称不适合展示时也会显示短编号。',
  modelLimitHint: '已达 128 组上限。新的模型与推理档位组合仍计入总数和当日用量，不再单独列出。',
  modelTitle: '模型与请求推理档位（累计）',
  callCount: '调用次数',
  statsTitle: '预测质量（今日）',
  statsTitleTotals: '预测质量（累计）',
  statsScopeToday: '今日',
  statsScopeTotals: '累计',
  statsHint: '只记录数字指标，不保存提示词、建议原文或聊天内容。',
  statsPredictions: '预测次数',
  statsAbstain: '主动沉默率',
  statsUnchanged: '原样采纳率',
  statsEdited: '修改后采纳率',
  statsIgnored: '完全忽略率',
  statsLatency: '平均延迟',
  statsSaved: '实际节省输入',
  displayRate: '展示率', perThousand: '每千次展示调用数',
  shown: '实际展示', tabs: '按 Tab 采纳', unseen: '未展示即发送',
  displayDelay: '展示耗时 P50 / P95',
  retained: '每百次展示保留字数',
  limits: '运行参数', limitHint: '控制单次预测等待上限（100–120000 ms）和失败时最多尝试的候选数（1–4）。',
  timeout: '超时 (ms)', candidates: '最多候选',
  fastLimit: '极速档最多等待 6000 毫秒，只用 1 个候选。需要更长时间请切换到均衡档。',
  saveLimits: '保存限制',
  TIMEOUT: '预测超时，请检查网络或调高超时时间。',
  timeoutFast: '预测超时。极速档本次上限为 {ms} 毫秒，最长 6 秒。需要更长时间可切换到均衡档。',
  timeoutLimit: '预测超时。本次上限为 {ms} 毫秒，请检查网络或调整超时设置。',
  NO_MODEL: '没有可用模型，请在自动补全设置中选择预测模型。',
  NO_SESSION_MODEL: '尚未确认当前会话的服务商。请等待会话模型就绪，或在自动补全设置中指定模型。',
  NO_RESULT: '未收到预测结果，请稍后再试。',
  LLM_UNAVAILABLE: '模型服务不可用，请检查 DSH 的模型配置。',
  AUTH_FAILED: '模型认证失败，请检查服务商的登录状态或密钥。',
  RATE_LIMITED: '模型请求过于频繁，请稍后再试。',
  ACCOUNT_QUOTA: '模型服务商额度不足，请检查账户余额或切换模型。',
  MODEL_UNAVAILABLE: '所选模型不可用，请切换预测模型。',
  PROVIDER_ERROR: '预测失败，请稍后重试或切换模型。',
  statsResolved: '已结算',
  statsDropped: '已撤销',
  statsSavedUnit: ' 字',
  statsTokensIn: '输入 tokens（含缓存）',
  statsTokensOut: '输出 tokens',
  statsCacheRead: '缓存读',
  statsCacheWrite: '缓存写',
  statsOutcomeSuccess: '正常预测',
  statsOutcomeAbstain: '主动沉默',
  statsOutcomeTimeout: '超时',
  statsOutcomeError: '错误',
  statsVariants: '累计对照分组（策略 · 轮数 · 短记忆 · 提示词版本）',
  statsNoVariants: '暂无数据：开启自动补全并完成几轮对话后，这里会出现统计。',
  statsReset: '清空统计',
  statsResetConfirm: '确认清空？',
  statsResetTitle: '清空所有预测统计（不可恢复）',
  STATS_READ_FAILED: '统计读取失败。请检查文件权限后，在自动补全设置中重新读取。',
  STATS_WRITE_FAILED: '统计仅保留在内存中，请检查磁盘空间和写入权限。',
  statsRequestError: '无法读取统计，请检查 DSH 连接后重试。',
  statsResetError: '无法确认统计是否已清空，请刷新后查看。',
  statsCorruptRecovered: '统计文件曾损坏：旧文件已备份，统计已重新开始。',
  modelGroup: '模型与策略',
  modelSelectLabel: '预测模型',
  modelSelectDesc: '自动模式优先使用当前会话模型。无法确认服务商时，只有选择「允许跨服务商」才会从模型列表中自动选择。也可固定指定模型，保存后立即生效。「测试连接」会发送一次最小探测请求。',
  modelAutoOption: '自动（优先当前会话模型）',
  deepAuto: '自动（优先中档）', strategy: '预测策略', fast: '极速', balanced: '均衡', deep: '深度',
  fastHint: '最多 1–2 轮、1600 字符、6 秒。暂不使用短记忆，仅尝试首个候选。',
  balancedHint: '沿用当前轮数、短记忆、时限与回退设置。',
  deepHint: '追问使用设定轮数，其他最多 2 轮。可能增加等待时间。',
  deepEffort: '自动优先选择中档。手动指定的档位优先，不支持时回退至最低可用档。',
  reasoningEffortLabel: '思考强度',
  reasoningEffortDesc: '预测时的思考强度；「自动」优先选模型支持的最低档，选定强度不被当前模型支持时回退到自动。',
  reasoningEffortAuto: '自动（最低开销）',
  reasoningEffortNone: '关闭思考',
  reasoningEffortLow: '低',
  reasoningEffortMedium: '中',
  reasoningEffortHigh: '高',
  modelRefresh: '刷新列表',
  redactionUnknown: '脱敏状态待确认',
  configTemporary: '仅本次生效，重启后恢复默认配置',
  syncError: '设置未同步，请重试',
  disablePending: '本窗口已停止预测，宿主尚未确认停用，其他窗口仍可能发起预测。',
  policy: '失败回退范围', strict: '仅首选模型', same: '同一服务商', any: '允许跨服务商',
  configSaved: '已保存并即时生效',
  CONFIG_WRITE_FAILED: '配置未保存，请检查磁盘空间和写入权限后重试。',
  CONFIG_READ_FAILED: '配置读取失败，已暂停预测。请检查文件权限后，在自动补全设置中重新读取。',
  CONFIG_RECOVERY_FAILED: '无法安全备份或重置，请先重读或检查文件权限。',
  CONFIG_CONFLICT: '其他窗口已修改配置。数字输入已保留，下拉与开关已同步最新值；确认覆盖请再次保存或重新选择。',
  retryStorage: '重新读取配置和统计',
  backupReset: '备份损坏的配置并恢复默认值',
  confirmBackupReset: '确认备份并恢复默认配置？',
  recoveryError: '无法确认恢复结果，请检查 DSH 连接后重新读取。',
  configLoadError: '模型和运行设置读取失败。',
  retryConfig: '重新读取设置',
  configInvalid: '配置无效，请检查超时和候选数的取值。',
  configSaveError: '无法确认配置是否已保存，请检查 DSH 连接后重试。',
  memoryOn: '短记忆开',
  memoryOff: '短记忆关',
  statusEnabled: '已开启', statusPaused: '已暂停',
  statusOnTitle: '已开启：点击暂停本会话预测',
  statusOffTitle: '已暂停：点击恢复预测',
  pauseFailed: '会话状态未确认，请重试', actualModel: '本次预测模型',
  redactSecretsLabel: '发送前脱敏密钥/令牌',
  redactSecretsDesc: '开启后，在把对话原文发给预测模型前，先在本地把常见 API key、Token 等替换为 [REDACTED]（默认开）。',
  adoption: '综合采纳率', samples: '已判定样本',
  variantTurns: '轮数',
  switchOn: '已开启',
  switchOff: '已关闭',
  errorPrefix: '⚠ 自动补全暂不可用：',
  ghostHint: 'Tab 全部采纳 · Ctrl/Alt/⌘+→ 逐段采纳（可连按） · Esc 忽略',
  modelTest: '测试连接',
  modelTesting: '测试中…',
  modelTestOk: '连接正常',
  modelTestAbstain: '已连通（主动留空）',
  modelTestFailed: '测试请求失败，请检查 DSH 连接后重试。',
  filterRuleTitle: '规则过滤明细',
  filterRule_speaker_prefix: '角色前缀',
  filterRule_assistant_voice: '助手口吻',
  filterRule_authorization: '代替授权',
  filterRule_multi_option: '多选项',
  filterRule_predictor_voice: '预测器自述',
  filterRule_consent_rewrite: '改写同意',
  filterRule_unconfirmed_approval: '未确认同意',
  filterRule_intent_conflict: '意图冲突',
  filterRule_echo_repeat: '复读旧建议',
  filterRule_structural: '格式超限',
  statsRedactions: '密钥脱敏拦截',
  statsExport: '导出统计 JSON',
  statsExportTitle: '导出汇总统计摘要 JSON（含模型/分组标识，不含任何提示词、建议原文或聊天内容）',
  statsExported: '已导出统计 JSON',
}

const EN = {
  privacyEnter: 'Start private mode for this session. Stops plugin predictions and learning, clears plugin context and resumes only on new turns. Main chat is unaffected.',
  privacyExit: 'Exit private mode. The plugin can use new turns only and will not reload history.',
  privacyBlocked: 'Predictions are disabled in private mode. Exit private mode first.',
  privacySuspended: 'No predictions', privacyOn: 'Private', privacyOff: 'Privacy', privacyTemporary: 'Private until restart',
  privacyPending: 'Checking…', privacyUnknown: '⚠ Privacy unconfirmed', privacyFailed: 'Private mode is unconfirmed. Retry enabling it before sending sensitive information.',
  privacyTemporaryWarning: '⚠ Private until restart', privacyTemporaryError: 'Could not save. No predictions or learning now. History may be reloaded after restart. Click to retry.',
  privacyTemporaryExit: 'Private only until restart. History may be reloaded after restart. Click to exit private mode.',
  privacyDamaged: '⚠ Privacy file error', privacyDamagedHint: 'Privacy file damaged or unreadable. Predictions and learning stopped. Mode locked until file repair and restart.',
  personalization: 'Local writing preferences',
  personalizationHint: 'Learn from typed messages and suggestion feedback across non-private sessions. The preference file stores only aggregate numbers. Once enough samples exist, brief style hints go to the prediction model. Turning this off stops learning and use but keeps existing data.',
  profileLanguage: 'en',
  styleThreshold: 'No style hint yet. At least 8 typed samples and 75% agreement on a trait are needed.',
  stylePaused: 'Local writing preferences are off; no style hint is sent to the prediction model.',
  preferencesSummary: 'View and clear preferences', preferencesSamples: 'typed samples', preferencesSample: 'typed sample',
  styleTag: 'style',
  meanLength: 'Mean characters', shortRate: 'Short (≤12 chars)', questionRate: 'Ends in ?', punctuationRate: 'Final punctuation',
  lengthFeedback: 'By suggestion length · resolved / effective / fully rewritten',
  length_short: 'Short (≤12 chars)', length_medium: 'Medium (13–40 chars)', length_long: 'Long (>40 chars)',
  preferencesClearHint: 'Clearing preferences keeps quality stats. If enabled, learning continues from new samples.',
  preferencesClear: 'Clear writing preferences', preferencesConfirm: 'Click again to clear', preferencesCleared: 'Cleared',
  preferencesResetFailed: 'Could not confirm reset. Retry.', preferencesTemporary: 'Preferences are held in memory until restart.',
  preferencesUnreadable: 'Cannot read preferences. Learning and use paused. Clear the damaged data below.',
  preferencesWriteFailed: 'Could not save preferences. Changes may be lost on restart.',
  toggleOffTitle: 'Autocomplete: off (click to enable; each finished reply triggers one prediction using the first model by default, or up to 4 candidates when fallback is enabled; optionally also when opening a session)',
  toggleOnTitle: 'Autocomplete: on (grey text in the empty composer is the suggestion; each session keeps its own suggestion; Tab accepts, Esc dismisses; clearing the draft brings it back; it ends on send/next turn; click to turn off)',
  toggleBusySuffix: ' (predicting…)',
  settingsNav: 'Autocomplete',
  settingsTitle: 'Autocomplete',
  settingsGroup: 'Personalization',
  jumpNav: 'Jump to section', qualityNav: 'Quality', detailsTitle: 'Calls and usage',
  settingsEnableLabel: 'Enable autocomplete',
  settingsEnableDesc: 'Global switch. Once enabled, the bubble pauses or resumes only this session. Paused turns remain available for future predictions. When on, each finished assistant reply triggers one prediction using the first model by default, or up to 4 candidates when fallback is enabled (predicting on session open is controlled separately below).',
  settingsEscLabel: 'Esc dismisses the suggestion',
  settingsEscDesc: 'On: pressing Esc while the ghost suggestion is visible immediately discards it for this round. Off: Esc is left alone; the suggestion only ends when this turn is sent or the toggle is turned off (closer to Codex).',
  settingsOpenLabel: 'Predict when opening a session',
  settingsOpenDesc: 'On: the first time a new or past session is opened (including after restarting DSH), its recent completed exchange(s) are read and predicted once; each session keeps its own suggestion. Off: predict only after each completed assistant reply.',
  settingsTurnsLabel: 'Context rounds',
  settingsTurnsDesc: 'How many recent completed rounds (your prompt + the assistant reply) are sent when predicting. Choose 1–5, default 3. Recent exchanges share maxInputChars (default 3,600 characters). Short-term memory has a separate allowance (default 600). Strategy and configuration can change these limits.',
  turnUnit: '',
  settingsMemoryLabel: 'Short-term memory (earlier rounds in this session)',
  settingsMemoryDesc: 'On by default. Includes up to 6 earlier rounds from this session before the recent rounds, capped at 600 characters in total. Your own words take priority. Long passages keep the beginning and end. The summary is extracted locally without an extra model call, but adds input tokens to the prediction.',
  settingsNote: 'Settings are saved in this browser. Windows connected to the same host share prediction settings.',
  effectiveRate: 'Effective adoption',
  rewriteRate: 'Full rewrite rate',
  meanRetention: 'Mean retention',
  onTimeRate: 'Shown before typing',
  unknownQuality: 'Unmeasured',
  qualityNote: 'Since 1.7. Sample counts in parentheses. Effective adoption keeps at least one character at send. Timing estimates use the first display or typing receipt. — means insufficient data.',
  reasonTitle: 'Abstentions (% of predictions)',
  reasonNames: 'Local skip|Model abstained|Filtered|Empty|Truncated',
  modelAliasHint: 'Short IDs appear after a restart until the same combination is used again, or when a name cannot be displayed.',
  modelLimitHint: 'All 128 groups are in use. New combinations still count toward daily and overall totals without a separate row.',
  modelTitle: 'Models and requested effort (all time)',
  callCount: 'Calls',
  statsTitle: 'Prediction quality (today)',
  statsTitleTotals: 'Prediction quality (all time)',
  statsScopeToday: 'Today',
  statsScopeTotals: 'All time',
  statsHint: 'Numeric metrics only — prompts, suggestions and chat text are never stored in stats.',
  statsPredictions: 'Predictions',
  statsAbstain: 'Abstain rate',
  statsUnchanged: 'Accepted unchanged',
  statsEdited: 'Accepted then edited',
  statsIgnored: 'Ignored',
  statsLatency: 'Avg latency',
  statsSaved: 'Typing saved',
  displayRate: 'Display rate', perThousand: 'Calls / 1,000 shown',
  shown: 'Shown', tabs: 'Accepted by Tab', unseen: 'Unseen before send',
  displayDelay: 'Display time P50 / P95',
  retained: 'Chars kept / 100 shown',
  limits: 'Runtime limits', limitHint: 'Controls per-prediction timeout (100–120000 ms) and max fallback candidates (1–4).',
  timeout: 'Timeout (ms)', candidates: 'Candidates',
  fastLimit: 'Fast allows at most 6000 ms and one candidate. Choose Balanced to allow more time.',
  saveLimits: 'Save limits',
  TIMEOUT: 'Prediction timed out. Check your connection or increase the timeout.',
  timeoutFast: 'Prediction timed out. Fast used a {ms} ms limit and allows at most 6 seconds. Choose Balanced for a longer timeout.',
  timeoutLimit: 'Prediction timed out. The limit was {ms} ms. Check your connection or adjust the timeout.',
  NO_MODEL: 'No model available. Select a prediction model in Autocomplete settings.',
  NO_SESSION_MODEL: 'The session provider is unknown. Wait for the session model or select a model in Autocomplete settings.',
  NO_RESULT: 'No prediction received. Try again later.',
  LLM_UNAVAILABLE: 'Model service unavailable. Check your DSH model settings.',
  AUTH_FAILED: 'Model authentication failed. Check your provider sign-in or API key.',
  RATE_LIMITED: 'Too many model requests. Try again later.',
  ACCOUNT_QUOTA: 'Provider quota exhausted. Check your balance or switch models.',
  MODEL_UNAVAILABLE: 'Model unavailable. Choose another prediction model.',
  PROVIDER_ERROR: 'Prediction failed. Try again later or switch models.',
  statsResolved: 'resolved',
  statsDropped: 'withdrawn',
  statsSavedUnit: ' chars',
  statsTokensIn: 'input tokens (incl. cache)',
  statsTokensOut: 'output tokens',
  statsCacheRead: 'cache read',
  statsCacheWrite: 'cache write',
  statsOutcomeSuccess: 'predicted',
  statsOutcomeAbstain: 'abstain',
  statsOutcomeTimeout: 'timeout',
  statsOutcomeError: 'error',
  statsVariants: 'All-time comparison (strategy · rounds · memory · prompt)',
  statsNoVariants: 'No data yet. Turn autocomplete on and complete a few turns; numbers will appear here.',
  statsReset: 'Reset stats',
  statsResetConfirm: 'Confirm reset?',
  statsResetTitle: 'Clear all prediction statistics (cannot be undone)',
  STATS_READ_FAILED: 'Could not read stats. Check file permissions and reload in Autocomplete settings.',
  STATS_WRITE_FAILED: 'Stats are in memory only. Check disk space and write permissions.',
  statsRequestError: 'Could not load stats. Check your DSH connection and try again.',
  statsResetError: 'Could not confirm the reset. Refresh to check your stats.',
  statsCorruptRecovered: 'The stats file was corrupt: it was backed up and statistics restarted.',
  modelGroup: 'Model & strategy',
  modelSelectLabel: 'Prediction model',
  modelSelectDesc: 'Auto follows the current session model. If its provider is unknown, Auto can choose from the catalog only with “Allow other providers”. You can also pin a model here. Changes take effect immediately. Test model sends one minimal probe request.',
  modelAutoOption: 'Auto (follow current session model)',
  deepAuto: 'Auto (prefer medium)', strategy: 'Prediction strategy', fast: 'Fast', balanced: 'Balanced', deep: 'Deep',
  fastHint: 'Up to 1–2 turns, 1,600 characters and 6 seconds. No short memory. First candidate only.',
  balancedHint: 'Uses your current context, memory, timeout and fallback settings.',
  deepHint: 'Follow-ups use your turn limit, others up to 2. May take longer.',
  deepEffort: 'Auto prefers medium. Manual effort takes priority. Unsupported tiers fall back to the lowest available.',
  reasoningEffortLabel: 'Reasoning effort',
  reasoningEffortDesc: 'Effort used for predictions. Auto picks the cheapest supported tier; a chosen tier unsupported by the current model falls back to Auto.',
  reasoningEffortAuto: 'Auto (lowest cost)',
  reasoningEffortNone: 'None',
  reasoningEffortLow: 'Low',
  reasoningEffortMedium: 'Medium',
  reasoningEffortHigh: 'High',
  modelRefresh: 'Refresh',
  redactionUnknown: 'Redaction status unknown',
  configTemporary: 'Applied for this session only',
  syncError: 'Settings not synced. Retry',
  disablePending: 'Predictions stopped in this window. The host has not confirmed the change. Other windows may still request predictions.',
  policy: 'Fallback scope', strict: 'First model only', same: 'Same provider', any: 'Allow other providers',
  configSaved: 'Saved and applied',
  CONFIG_WRITE_FAILED: 'Settings were not saved. Check disk space and write permissions, then retry.',
  CONFIG_READ_FAILED: 'Could not read settings. Predictions are paused. Check file permissions and reload in Autocomplete settings.',
  CONFIG_RECOVERY_FAILED: 'Could not safely back up or reset settings. Try reloading or check file permissions.',
  CONFIG_CONFLICT: 'Another window changed these settings. Numeric inputs are preserved; dropdowns and toggles now reflect the latest values. Save or select again to confirm an overwrite.',
  retryStorage: 'Reload settings and stats',
  backupReset: 'Back up damaged settings and restore defaults',
  confirmBackupReset: 'Confirm backup and reset to defaults?',
  recoveryError: 'Could not confirm recovery. Check your DSH connection and reload.',
  configLoadError: 'Could not load model and runtime settings.',
  retryConfig: 'Retry loading settings',
  configInvalid: 'Invalid settings. Check your timeout and candidate limits.',
  configSaveError: 'Could not confirm the change. Check your DSH connection and try again.',
  memoryOn: 'memory on',
  memoryOff: 'memory off',
  statusEnabled: 'Enabled', statusPaused: 'Paused',
  statusOnTitle: 'Enabled: click to pause predictions for this session',
  statusOffTitle: 'Paused: click to resume predictions',
  pauseFailed: 'Session change unconfirmed. Retry.', actualModel: 'Prediction model',
  redactSecretsLabel: 'Redact secrets before sending',
  redactSecretsDesc: 'When on, common API keys and tokens in the conversation are replaced with [REDACTED] locally before the transcript is sent to the helper model (default on).',
  adoption: 'Adoption rate', samples: 'Resolved samples',
  variantTurns: 'rounds',
  switchOn: 'On',
  switchOff: 'Off',
  errorPrefix: '⚠ Autocomplete unavailable: ',
  ghostHint: 'Tab accept all · Ctrl/Alt/⌘+→ accept step by step · Esc dismiss',
  modelTest: 'Test model',
  modelTesting: 'Testing…',
  modelTestOk: 'Model ready',
  modelTestAbstain: 'Connected (abstained)',
  modelTestFailed: 'Test request failed. Check your DSH connection and retry.',
  filterRuleTitle: 'Filter breakdown',
  filterRule_speaker_prefix: 'Speaker prefix',
  filterRule_assistant_voice: 'Assistant voice',
  filterRule_authorization: 'Authorization',
  filterRule_multi_option: 'Multi-option',
  filterRule_predictor_voice: 'Predictor voice',
  filterRule_consent_rewrite: 'Consent rewrite',
  filterRule_unconfirmed_approval: 'Unconfirmed approval',
  filterRule_intent_conflict: 'Intent conflict',
  filterRule_echo_repeat: 'Echo repeat',
  filterRule_structural: 'Format/length',
  statsRedactions: 'Secrets redacted',
  statsExport: 'Export JSON',
  statsExportTitle: 'Download aggregate statistics summary JSON (includes model/group labels, no prompts, suggestions, or chat text)',
  statsExported: 'Stats JSON exported',
}
return { ZH, EN }
})()

// client/styles.js
const { CSS, SETTINGS_STYLE } = (() => {
const CSS = `
@keyframes dsh-ca-pulse{0%,100%{opacity:1}50%{opacity:.42}}
.dsh-ca-toggle{position:relative;display:inline-flex;align-items:center;justify-content:center;gap:4px;width:auto;min-width:28px;height:28px;padding:0 8px;border:0;border-radius:8px;background:transparent;color:var(--dsw-alias-label-secondary);cursor:pointer;opacity:.82;transition:background-color .12s ease,color .12s ease,opacity .12s ease;white-space:nowrap}
.dsh-ca-toggle-label{font-size:12px;line-height:16px;white-space:nowrap;font-variant-numeric:tabular-nums}
.dsh-ca-toggle:hover{background:var(--dsw-alias-bg-layer-2);color:var(--dsw-alias-label-primary);opacity:1}
.dsh-ca-toggle:active{background:var(--dsw-alias-bg-layer-1)}
.dsh-ca-toggle:focus-visible{outline:2px solid var(--dsw-alias-brand-primary);outline-offset:1px}
.dsh-ca-toggle[data-on="1"]{color:var(--dsw-alias-brand-primary);opacity:1}
.dsh-ca-toggle[data-on="1"]:hover{background:var(--dsw-alias-bg-layer-2);color:var(--dsw-alias-brand-primary)}
.dsh-ca-toggle[data-busy="1"] svg{animation:dsh-ca-pulse 1.2s ease-in-out infinite}
.dsh-ca-privacy{display:inline-flex;align-items:center;gap:4px;height:28px;padding:0 7px;border:0;border-radius:8px;background:transparent;font-size:12px;white-space:nowrap;color:var(--dsw-alias-label-secondary,inherit);cursor:pointer}
.dsh-ca-privacy:hover{background:var(--dsw-alias-bg-layer-2,rgba(128,128,128,.12))}
.dsh-ca-privacy[aria-pressed="true"]{color:var(--dsw-alias-brand-primary,#4d6bfe);background:rgba(77,107,254,.12);font-weight:600}
.dsh-ca-privacy[data-warning="1"]{color:var(--dsw-alias-state-error-primary,#c0392b)}
.dsh-ca-privacy:focus-visible{outline:2px solid var(--dsw-alias-brand-primary,#4d6bfe);outline-offset:1px}
.dsh-ca-privacy:disabled,.dsh-ca-switch:disabled{opacity:.65;cursor:default}
.dsh-ca-ghost{color:var(--dsw-alias-label-secondary);opacity:.66}
.dsh-ca-tab-hint{display:inline-block;margin-left:6px;padding:0 5px;border:0.5px solid currentColor;border-radius:4px;font-family:inherit;font-size:10px;line-height:15px;vertical-align:1px;opacity:.68}
.dsh-ca-switch:hover .dsh-ca-switch-track{filter:brightness(1.08)}
.dsh-ca-switch:focus-visible{outline:2px solid var(--dsw-alias-brand-primary,#4d6bfe);outline-offset:3px;border-radius:8px}
.dsh-ca-seg-btn:hover{filter:brightness(1.08)}
.dsh-ca-seg-btn:focus-visible{outline:2px solid var(--dsw-alias-brand-primary,#4d6bfe);outline-offset:2px}
.dsh-ca-stats-reset[data-armed="1"]{border-color:var(--dsw-alias-state-error-primary,#c0392b)!important;color:var(--dsw-alias-state-error-primary,#c0392b)!important;font-weight:600}
.dsh-ca-input:focus-visible,.dsh-ca-select:focus-visible,.dsh-ca-btn:focus-visible{outline:2px solid var(--dsw-alias-brand-primary,#4d6bfe);outline-offset:1px}
.dsh-ca-btn:hover{filter:brightness(1.08)}
.dsh-ca-switch-track{transition:background-color .15s ease}
.dsh-ca-switch-thumb{transition:transform .15s ease,background-color .15s ease}
.dsh-ca-seg-btn{transition:background-color .12s ease,color .12s ease}
@media (prefers-reduced-motion:reduce){.dsh-ca-toggle[data-busy="1"] svg{animation:none}.dsh-ca-toggle,.dsh-ca-switch-track,.dsh-ca-switch-thumb,.dsh-ca-seg-btn{transition:none}}
`

// Critical layout and switch visuals are inline so the switches stay
// visible even if a stylesheet rule or pseudo-element is not applied.
// Only theme tokens are used for colors, each with a plain fallback.
const SETTINGS_STYLE = {
  page: { display: 'flex', flexDirection: 'column', gap: '20px', width: '100%', minWidth: 0, padding: '8px 0', color: 'var(--dsw-alias-label-primary, inherit)' },
  title: { margin: 0, fontSize: '18px', lineHeight: '28px', fontWeight: 500 },
  group: { display: 'flex', flexDirection: 'column', gap: '10px', minWidth: 0 },
  groupTitle: { margin: 0, fontSize: '13px', lineHeight: '22px', fontWeight: 500, color: 'var(--dsw-alias-label-primary, inherit)' },
  card: {
    minWidth: 0, padding: '0 16px',
    border: '0.5px solid var(--dsw-alias-settings-card-stroke, var(--dsw-alias-border-l2, rgba(128,128,128,.32)))',
    borderRadius: 'var(--dsw-radius-xl, 12px)',
    background: 'var(--dsw-alias-settings-card-fill, transparent)',
  },
  row: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', rowGap: '10px', columnGap: '24px', padding: '14px 0' },
  rowText: { display: 'flex', flexDirection: 'column', gap: '3px', minWidth: 0, flex: '1 1 220px' },
  rowControl: {
    flex: '0 0 auto', marginLeft: 'auto',
    display: 'flex', alignItems: 'center', justifyContent: 'flex-end',
    flexWrap: 'wrap', gap: '8px', maxWidth: '100%',
  },
  rowTitle: { fontSize: '13px', lineHeight: '20px', fontWeight: 500, color: 'var(--dsw-alias-label-primary, inherit)' },
  rowDesc: { fontSize: '12px', lineHeight: '18px', color: 'var(--dsw-alias-label-secondary, inherit)' },
  note: { margin: 0, fontSize: '12px', lineHeight: '18px', color: 'var(--dsw-alias-label-secondary, inherit)' },
  switch: {
    display: 'inline-flex', alignItems: 'center', gap: '8px', flex: 'none', margin: 0, padding: '4px 0 4px 2px',
    border: 0, background: 'transparent', color: 'var(--dsw-alias-label-secondary, inherit)',
    font: 'inherit', fontSize: '12px', lineHeight: '16px', cursor: 'pointer',
  },
  track: { position: 'relative', display: 'inline-block', flex: 'none', width: '42px', height: '24px', borderRadius: '999px' },
  thumb: { position: 'absolute', top: '3px', left: '3px', width: '18px', height: '18px', borderRadius: '50%', boxShadow: '0 1px 2px rgba(0,0,0,.3)' },
  state: { minWidth: '3em', textAlign: 'left' },
  segments: {
    display: 'inline-flex', alignItems: 'center', gap: '4px', flex: 'none', padding: '3px', borderRadius: '10px',
    background: 'var(--dsw-alias-bg-layer-2, rgba(128,128,128,.14))',
    border: '0.5px solid var(--dsw-alias-border-l2, rgba(128,128,128,.32))',
  },
  segment: {
    minWidth: '34px', height: '26px', padding: '0 7px', border: 0, borderRadius: '7px',
    background: 'transparent', color: 'var(--dsw-alias-label-secondary, inherit)',
    font: 'inherit', fontSize: '12px', lineHeight: '26px', textAlign: 'center', cursor: 'pointer',
  },
  segmentActive: {
    background: 'var(--dsw-alias-brand-primary, #111827)',
    color: 'var(--dsw-alias-bg-layer-1, #ffffff)',
    fontWeight: 600,
  },
}
return { CSS, SETTINGS_STYLE }
})()

// client/transport.js
const { subscribeSession } = (() => {
// Each mounted composer owns one connection. Read state lazily after awaits.
function subscribeSession({
  sid, eligible, state, pollOwners, API, MAX_AGE_MS, POLL_MS, clear, applyPayload, interrupted,
}) {
  const owner = {}
  pollOwners.set(sid, owner)
  const active = () => pollOwners.get(sid) === owner && state.enabled
  const isHidden = () => typeof document !== 'undefined' && document.hidden === true
  let timer = null
  let ctrl = null
  let es = null
  let watchdog = null
  let sseRetryAt = 0
  let sseBackoffMs = 5000
  const POLL_BACKOFF_MAX_MS = 10000
  let pollBackoffMs = POLL_MS
  const resetPollBackoff = () => { pollBackoffMs = POLL_MS }
  const nextPollBackoff = () => {
    const delay = pollBackoffMs
    pollBackoffMs = Math.min(POLL_BACKOFF_MAX_MS, pollBackoffMs * 2)
    return delay
  }
  const noteSseFailure = () => {
    sseRetryAt = Date.now() + sseBackoffMs
    sseBackoffMs = Math.min(60000, Math.round(sseBackoffMs * 1.5))
  }
  const closeSse = () => {
    clearTimeout(watchdog)
    if (!es) return
    const old = es
    es = null
    try { old.close() } catch { /* ignore */ }
  }
  owner.pause = () => {
    closeSse()
    if (timer) { clearTimeout(timer); timer = null }
    ctrl?.abort()
    ctrl = null
  }
  const schedule = (ms) => {
    if (!active() || isHidden() || es) return
    const delay = sseRetryAt > Date.now() ? Math.min(ms, sseRetryAt - Date.now()) : ms
    if (timer) clearTimeout(timer)
    timer = setTimeout(tick, Math.max(0, delay))
  }
  const tick = async () => {
    timer = null
    if (isHidden() || es || !active()) return
    if (Date.now() >= sseRetryAt && connectSse()) return
    if (state.writing) await state.writing
    if (!active() || isHidden() || es) return
    const generation = state.generation
    ctrl?.abort()
    const request = ctrl = new AbortController()
    const timeout = setTimeout(() => request.abort(), MAX_AGE_MS)
    let nextDelay = POLL_MS
    try {
      if (state.writing) return
      const res = await fetch(API + (eligible ? '/suggestion' : '/session-state') + '?sessionId=' + encodeURIComponent(sid), { cache: 'no-store', signal: request.signal })
      if (!res.ok) throw new Error('HTTP ' + res.status)
      const j = await res.json()
      if (!active() || generation !== state.generation || ctrl !== request || isHidden() || request.signal.aborted || es) return
      if (!j?.ok) throw new Error('Invalid session response')
      nextDelay = applyPayload(j)
      resetPollBackoff()
      sseBackoffMs = Math.min(sseBackoffMs, 10000)
    } catch {
      // Do not leave last round's text actionable while disconnected.
      if (ctrl === request && active() && generation === state.generation && !es) {
        interrupted()
        clear()
        if (!isHidden()) nextDelay = nextPollBackoff()
      }
    } finally {
      clearTimeout(timeout)
      if (ctrl === request) schedule(nextDelay)
    }
  }
  const connectSse = () => {
    if (!eligible || typeof EventSource !== 'function' || !active() || isHidden()) return false
    closeSse()
    if (timer) { clearTimeout(timer); timer = null }
    try {
      const stream = new EventSource(API + '/events?sessionId=' + encodeURIComponent(sid))
      es = stream
      const arm = () => {
        clearTimeout(watchdog)
        watchdog = setTimeout(onError, MAX_AGE_MS * 2)
      }
      const onState = (ev) => {
        if (!active() || es !== stream || isHidden() || state.writing) return
        try {
          const j = JSON.parse(String(ev?.data || ''))
          if (j?.ok) { sseRetryAt = 0; sseBackoffMs = 5000; resetPollBackoff(); arm(); applyPayload(j) }
        } catch { /* ignore malformed frame */ }
      }
      // Heartbeats carry the authoritative snapshot, never renew a stale ID blindly.
      const onPing = onState
      const onError = () => {
        if (es !== stream) return
        closeSse()
        noteSseFailure()
        if (active()) {
          interrupted()
          clear()
          if (!isHidden()) void tick()
        }
      }
      arm()
      stream.addEventListener('state', onState)
      stream.addEventListener('ping', onPing)
      stream.addEventListener('error', onError)
      return true
    } catch {
      closeSse()
      noteSseFailure()
      return false
    }
  }
  const startTransport = () => {
    if (isHidden()) return
    if (!connectSse()) void tick()
  }
  owner.refresh = (invalidate = false) => {
    if (!active() || isHidden()) return
    if (invalidate) clear()
    sseRetryAt = 0
    if (timer) { clearTimeout(timer); timer = null }
    if (!connectSse()) void tick()
  }
  const onOnline = () => {
    if (!active() || isHidden()) return
    sseRetryAt = 0
    sseBackoffMs = 5000
    resetPollBackoff()
    if (!es) {
      if (timer) { clearTimeout(timer); timer = null }
      startTransport()
    }
  }
  const onVisibility = () => {
    if (!active()) return
    if (isHidden()) {
      owner.pause()
      clear()
    } else {
      sseBackoffMs = 5000
      if (timer) { clearTimeout(timer); timer = null }
      startTransport()
    }
  }
  if (typeof document !== 'undefined' && typeof document.addEventListener === 'function') {
    document.addEventListener('visibilitychange', onVisibility)
  }
  if (typeof window !== 'undefined' && typeof window.addEventListener === 'function') {
    window.addEventListener('online', onOnline)
  }
  startTransport()
  return () => {
    if (typeof document !== 'undefined' && typeof document.removeEventListener === 'function') {
      document.removeEventListener('visibilitychange', onVisibility)
    }
    if (typeof window !== 'undefined' && typeof window.removeEventListener === 'function') {
      window.removeEventListener('online', onOnline)
    }
    closeSse()
    if (pollOwners.get(sid) === owner) {
      pollOwners.delete(sid)
      clear(true)
    }
    if (timer) clearTimeout(timer)
    if (ctrl) ctrl.abort()
  }
}
return { subscribeSession }
})()

// client/stats.js
const { renderStats, buildSanitizedStatsExport } = (() => {
function buildSanitizedStatsExport(liveStats) {
  if (!liveStats || typeof liveStats !== 'object') return null
  const numKeys = [
    'displayRate', 'callsPer1000Shown', 'displaySaved', 'shown', 'tabs', 'unseen', 'dispatched',
    'displayP50', 'displayP95', 'predictions', 'modelCalls', 'abstainRate', 'timeoutRate', 'errorRate',
    'acceptedUnchanged', 'acceptedEdited', 'ignored', 'dropped', 'resolved',
    'adoptionRate', 'unchangedRate', 'editedRate', 'ignoredRate', 'savedChars', 'avgLatencyMs', 'redactions',
  ]
  const pickBucket = (row, extraKeys = []) => {
    if (!row || typeof row !== 'object') return null
    const out = {}
    for (const k of extraKeys) if (typeof row[k] === 'string') out[k] = row[k]
    for (const k of numKeys) if (k in row) out[k] = row[k]
    if (row.outcomes && typeof row.outcomes === 'object') {
      out.outcomes = {}
      for (const k of ['PREDICTED', 'ABSTAIN', 'TIMEOUT', 'ERROR']) out.outcomes[k] = Number(row.outcomes[k]) || 0
    }
    if (row.tokens && typeof row.tokens === 'object') {
      out.tokens = {}
      for (const k of ['input', 'output', 'cacheRead', 'cacheWrite', 'callsWithUsage']) out.tokens[k] = Number(row.tokens[k]) || 0
    }
    if (row.quality && typeof row.quality === 'object') {
      const q = row.quality
      out.quality = {}
      for (const k of ['resolved', 'effective', 'accepted', 'rewritten', 'unmeasured', 'retainedChars', 'effectiveRate', 'rewriteRate', 'meanRetention', 'onTime', 'late', 'timingSamples', 'onTimeRate', 'predictions', 'classified']) {
        if (k in q) out.quality[k] = q[k]
      }
      if (q.reasons && typeof q.reasons === 'object') {
        out.quality.reasons = {}
        for (const k of ['local', 'model', 'filtered', 'empty', 'truncated']) out.quality.reasons[k] = Number(q.reasons[k]) || 0
      }
      if (q.filterRules && typeof q.filterRules === 'object') {
        out.quality.filterRules = {}
        for (const [k, v] of Object.entries(q.filterRules)) out.quality.filterRules[k] = Number(v) || 0
      }
    }
    return out
  }
  return {
    schemaVersion: 1,
    exportedAt: new Date().toISOString(),
    promptVersion: liveStats.promptVersion ?? null,
    today: pickBucket(liveStats.today, ['date']),
    totals: pickBucket(liveStats.totals),
    variants: Array.isArray(liveStats.variants) ? liveStats.variants.map(v => pickBucket(v, ['key'])).filter(Boolean) : [],
    models: Array.isArray(liveStats.models) ? liveStats.models.map(m => pickBucket(m, ['key', 'label'])).filter(Boolean) : [],
  }
}

function renderStats({
  React, t, ui, liveStats, statsError, SETTINGS_STYLE, VARIANT_KEY_RE, setStatsScope, onReset, onExport,
}) {
  const h = React.createElement
  // ---- prediction quality panel (today + per-variant breakdown) ----
  const pct = (rate) => (typeof rate === 'number' && Number.isFinite(rate) ? (rate * 100).toFixed(1) + '%' : '—')
  const fmtMs = (value) => (typeof value === 'number' && Number.isFinite(value) ? Math.round(value) + ' ms' : '—')
  const formatVariant = (key) => {
    const m = VARIANT_KEY_RE.exec(String(key || ''))
    if (!m) return String(key || '')
    const styled = m[3].endsWith('.style')
    const promptVer = styled ? m[3].slice(0, -6) : m[3]
    return t(m[4] || 'balanced') + ' · ' + t('variantTurns') + ' ' + m[1] + ' · ' + (m[2] === 'on' ? t('memoryOn') : t('memoryOff')) + ' · ' + promptVer + (styled ? ' · ' + t('styleTag') : '')
  }
  const activeBucket = liveStats
    ? (ui.scope === 'totals' ? (liveStats.totals || liveStats.today || null) : (liveStats.today || null))
    : null
  const statCell = (key, label, value) => h('div', {
    key, className: 'dsh-ca-stat',
    style: { display: 'flex', flexDirection: 'column', gap: '2px', minWidth: 0 },
  },
    h('span', { key: 'label', style: { fontSize: '12px', lineHeight: '18px', color: 'var(--dsw-alias-label-secondary, inherit)' } }, label),
    h('span', { key: 'value', style: { fontSize: '18px', lineHeight: '26px', fontWeight: 600, color: 'var(--dsw-alias-label-primary, inherit)', overflowWrap: 'anywhere' } }, value),
  )
  const mutedText = { fontSize: '12px', lineHeight: '18px', color: 'var(--dsw-alias-label-secondary, inherit)' }
  let statsContent
  if (!activeBucket) {
    statsContent = h('div', { style: { ...mutedText, padding: '14px 0' } },
      statsError ? t(statsError) : t('statsNoVariants'))
  } else {
    const outcomes = activeBucket.outcomes || {}
    const variants = Array.isArray(liveStats.variants) ? liveStats.variants : []
    const tokenInfo = activeBucket.tokens || {}
    const cacheRead = tokenInfo.cacheRead || 0
    const cacheWrite = tokenInfo.cacheWrite || 0
    const totalInput = (tokenInfo.input || 0) + cacheRead + cacheWrite
    const tokenLine = t('statsTokensIn') + ' ' + totalInput
      + (cacheRead || cacheWrite ? ' (' + t('statsCacheRead') + ' ' + cacheRead + ' · ' + t('statsCacheWrite') + ' ' + cacheWrite + ')' : '')
      + ' · ' + t('statsTokensOut') + ' ' + (tokenInfo.output || 0)
    const q = activeBucket.quality
    const rates = ['effectiveRate', 'rewriteRate', 'meanRetention', 'onTimeRate']
    const qualityValues = row => {
      const counts = [row.resolved, row.accepted, row.accepted, row.timingSamples]
      return rates.map((key, i) => pct(row[key]) + ' (' + counts[i] + ')')
    }
    const tableRow = (key, tag, cells) => h('tr', { key }, ...cells.map((value, i) =>
      h(tag, { key: i, style: { textAlign: i ? 'right' : 'left', padding: '4px 8px', whiteSpace: 'nowrap' } }, value)))
    statsContent = h(React.Fragment, null,
      q && h(React.Fragment, null,
        h('div', { className: 'dsh-ca-stats-grid', style: { display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(145px,1fr))', gap: 8 } },
          ...qualityValues(q).map((value, i) => statCell(rates[i], t(rates[i]), value)),
          statCell('unknownQuality', t('unknownQuality'), String(q.unmeasured))),
        h('p', { style: mutedText }, t('qualityNote')),
        h('div', null, t('reasonTitle') + ' · ' + q.classified + ' / ' + q.predictions),
        h('p', { style: mutedText }, ['local', 'model', 'filtered', 'empty', 'truncated'].map((key, i) =>
          t('reasonNames').split('|')[i] + ' ' + q.reasons[key] + ' (' + pct(q.predictions ? q.reasons[key] / q.predictions : null) + ')').join(' · ')),
        (() => {
          if (!(q.reasons?.filtered > 0) || !q.filterRules) return null
          const items = Object.entries(q.filterRules).filter(([, n]) => n > 0)
          if (!items.length) return null
          return h('p', { className: 'dsh-ca-filter-rules', style: mutedText },
            t('filterRuleTitle') + '：' + items.map(([k, n]) => t('filterRule_' + k) + ' ' + n).join(' · '))
        })(),
        (activeBucket.redactions || 0) > 0 && h('p', { className: 'dsh-ca-redactions-note', style: mutedText },
          t('statsRedactions') + '：' + activeBucket.redactions),
        liveStats.models?.length > 0 && h('details', { style: { marginBottom: 12 } },
          h('summary', { style: { cursor: 'pointer' } }, t('modelTitle')),
          liveStats.models.some(m => /^#[a-f0-9]{8}$/.test(m.label)) && h('p', { style: mutedText }, t('modelAliasHint')),
          liveStats.modelsAtCapacity && h('p', { style: mutedText }, t('modelLimitHint')),
          h('div', { style: { overflowX: 'auto', fontSize: 12 } },
            h('table', null,
              h('thead', null, tableRow('head', 'th', ['modelTitle', 'callCount', ...rates, 'statsLatency'].map(k => t(k)))),
              h('tbody', null, ...liveStats.models.map(m => tableRow(m.key, 'td', [
                m.label, m.dispatched, ...qualityValues(m.quality), fmtMs(m.avgLatencyMs),
              ]))))))),
      h('details', { className: 'dsh-ca-usage' },
        h('summary', { style: { cursor: 'pointer', padding: '10px 0' } }, t('detailsTitle')),
        h('div', {
          className: 'dsh-ca-stats-grid',
          style: { display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: '14px 18px', padding: '14px 0 10px' },
        },
          statCell('predictions', t('statsPredictions'), String(activeBucket.predictions || 0)),
          statCell('abstain', t('statsAbstain'), pct(activeBucket.abstainRate)),
          statCell('samples', t('samples'), activeBucket.resolved ?? '—'),
          statCell('adoption', t('adoption'), pct(activeBucket.adoptionRate)),
          statCell('unchanged', t('statsUnchanged'), pct(activeBucket.unchangedRate)),
          statCell('edited', t('statsEdited'), pct(activeBucket.editedRate)),
          statCell('ignored', t('statsIgnored'), pct(activeBucket.ignoredRate)),
          statCell('latency', t('statsLatency'), fmtMs(activeBucket.avgLatencyMs)),
          statCell('saved', t('statsSaved'), (activeBucket.savedChars || 0) + t('statsSavedUnit')),
          statCell('displayRate', t('displayRate'), pct(activeBucket.displayRate)),
          statCell('perThousand', t('perThousand'), String(activeBucket.callsPer1000Shown ?? '—')),
          statCell('shown', t('shown'), String(activeBucket.shown || 0)),
          statCell('tabs', t('tabs'), String(activeBucket.tabs || 0)),
          statCell('unseen', t('unseen'), String(activeBucket.unseen || 0)),
          statCell('retained', t('retained'), activeBucket.shown ? (100 * activeBucket.displaySaved / activeBucket.shown).toFixed(1) : '—'),
          statCell('delay', t('displayDelay'), fmtMs(activeBucket.displayP50) + ' / ' + fmtMs(activeBucket.displayP95)),
          statCell('redactions', t('statsRedactions'), String(activeBucket.redactions || 0)),
        ),
        h('div', { style: mutedText },
          t('statsOutcomeSuccess') + ' ' + (outcomes.PREDICTED || 0) + ' · ' +
          t('statsOutcomeAbstain') + ' ' + (outcomes.ABSTAIN || 0) + ' · ' +
          t('statsOutcomeTimeout') + ' ' + (outcomes.TIMEOUT || 0) + ' · ' +
          t('statsOutcomeError') + ' ' + (outcomes.ERROR || 0) + ' · ' +
          t('statsResolved') + ' ' + (activeBucket.resolved || 0) + ' · ' +
          t('statsDropped') + ' ' + (activeBucket.dropped || 0)),
        h('div', { style: { ...mutedText, marginTop: '2px' } },
          tokenLine),
      ),
      h('details', {
        className: 'dsh-ca-stats-variants',
        style: { borderTop: '0.5px solid var(--dsw-alias-border-l2, rgba(128,128,128,.25))', marginTop: '12px', paddingTop: '10px', display: 'flex', flexDirection: 'column', gap: '6px' },
      },
        h('summary', { style: { cursor: 'pointer', fontSize: '12px', lineHeight: '18px', fontWeight: 500, color: 'var(--dsw-alias-label-primary, inherit)' } }, t('statsVariants')),
        variants.length
          ? variants.map((v) => h('div', {
            key: v.key, className: 'dsh-ca-stats-variant',
            style: { fontSize: '12px', lineHeight: '18px', color: 'var(--dsw-alias-label-secondary, inherit)' },
          }, formatVariant(v.key) + ' — ' +
            t('samples') + ' ' + v.resolved + ' · ' +
            t('effectiveRate') + ' ' + pct(v.quality?.effectiveRate) + ' · ' +
            t('onTimeRate') + ' ' + pct(v.quality?.onTimeRate) + ' · ' +
            t('adoption') + ' ' + pct(v.adoptionRate) + ' · ' +
            t('statsPredictions') + ' ' + v.predictions + ' · ' +
            t('statsAbstain') + ' ' + pct(v.abstainRate) + ' · ' +
            t('statsUnchanged') + ' ' + pct(v.unchangedRate) + ' · ' +
            t('statsEdited') + ' ' + pct(v.editedRate) + ' · ' +
            t('statsIgnored') + ' ' + pct(v.ignoredRate) + ' · ' +
            t('statsLatency') + ' ' + fmtMs(v.avgLatencyMs) + ' · ' +
            t('statsSaved') + ' ' + v.savedChars + t('statsSavedUnit')))
          : h('div', { style: mutedText }, t('statsNoVariants')),
      ),
      h('div', {
        style: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '16px', flexWrap: 'wrap', borderTop: '0.5px solid var(--dsw-alias-border-l2, rgba(128,128,128,.25))', marginTop: '12px', padding: '10px 0 12px' },
      },
        h('span', { style: { ...mutedText, fontSize: '11px', lineHeight: '16px', flex: '1 1 240px', minWidth: 0 } }, t('statsHint')),
        h('div', { className: 'dsh-ca-stats-actions', style: { display: 'flex', alignItems: 'center', justifyContent: 'flex-end', flexWrap: 'wrap', gap: '8px', flex: '0 0 auto', marginLeft: 'auto' } },
          h('button', {
            type: 'button', className: 'dsh-ca-stats-export',
            title: t('statsExportTitle'),
            onClick: onExport,
            style: { flex: 'none', padding: '4px 10px', border: '0.5px solid var(--dsw-alias-border-l2, rgba(128,128,128,.32))', borderRadius: '8px', background: 'transparent', color: 'var(--dsw-alias-label-secondary, inherit)', font: 'inherit', fontSize: '12px', lineHeight: '18px', cursor: 'pointer' },
          }, ui.exported ? t('statsExported') : t('statsExport')),
          !liveStats?.storage?.readError && h('button', {
            type: 'button', className: 'dsh-ca-stats-reset',
            'data-armed': ui.resetArmed ? '1' : undefined,
            title: t('statsResetTitle'),
            onClick: onReset,
            style: { flex: 'none', padding: '4px 10px', border: '0.5px solid var(--dsw-alias-border-l2, rgba(128,128,128,.32))', borderRadius: '8px', background: 'transparent', color: 'var(--dsw-alias-label-secondary, inherit)', font: 'inherit', fontSize: '12px', lineHeight: '18px', cursor: 'pointer' },
          }, ui.resetArmed ? t('statsResetConfirm') : t('statsReset')),
        ),
      ),
    )
  }
  const statsNotes = []
  if (statsError && activeBucket) statsNotes.push(t(statsError))
  const storageError = liveStats?.storage?.readError || liveStats?.storage?.lastSaveError
  if (storageError && storageError !== statsError) statsNotes.push(t(storageError === 'STATS_READ_FAILED' ? 'STATS_READ_FAILED' : 'STATS_WRITE_FAILED'))
  if (liveStats && liveStats.storage && liveStats.storage.loadedFromCorrupt) statsNotes.push(t('statsCorruptRecovered'))
  const scopeControl = h('div', {
    role: 'tablist', className: 'dsh-ca-stats-scope',
    style: { ...SETTINGS_STYLE.segments, padding: '2px', marginLeft: 'auto' },
  }, [
    ['today', t('statsScopeToday')],
    ['totals', t('statsScopeTotals')],
  ].map(([scopeKey, label]) => {
    const active = ui.scope === scopeKey
    return h('button', {
      key: scopeKey, type: 'button', role: 'tab', 'aria-selected': active,
      className: 'dsh-ca-seg-btn dsh-ca-scope-' + scopeKey,
      onClick: () => setStatsScope(scopeKey),
      style: { ...SETTINGS_STYLE.segment, height: '22px', lineHeight: '22px', padding: '0 8px', ...(active ? SETTINGS_STYLE.segmentActive : null) },
    }, label)
  }))
  return h('section', { tabIndex: -1, className: 'dsh-ca-group dsh-ca-stats-group', style: SETTINGS_STYLE.group },
    h('div', { style: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '12px' } },
      h('h3', { className: 'dsh-ca-group-title', style: SETTINGS_STYLE.groupTitle }, ui.scope === 'totals' ? t('statsTitleTotals') : t('statsTitle')),
      scopeControl,
    ),
    h('div', { className: 'dsh-ca-card dsh-ca-stats-card', style: SETTINGS_STYLE.card }, statsContent),
    ...(statsNotes.length ? [h('p', { key: 'stats-notes', className: 'dsh-ca-note', style: { ...SETTINGS_STYLE.note, color: 'var(--dsw-alias-state-error-primary, #c0392b)' } }, statsNotes.join(' · '))] : []),
  )
}
return { renderStats, buildSanitizedStatsExport }
})()

// client/ghost.js
const { createGhostController, modelLabel, shorten } = (() => {
// Routing prefixes are valid; never show absolute paths, URLs or traversal segments.
function modelLabel(route) {
  const valid = id => typeof id === 'string' && id.length <= 120 && !/^[A-Za-z]:\//.test(id) &&
    id.split('/').every(part => /^[\p{L}\p{N}_@][\p{L}\p{N}._@:+-]*$/u.test(part))
  return valid(route?.provider) && valid(route?.model) ? route.provider + '/' + route.model : ''
}

function readComposerText(el) {
  if (!el) return ''
  if (typeof el.value === 'string') return el.value
  if (typeof el.textContent === 'string') return el.textContent.replace(/[\r\n\u200B]/g, '')
  return ''
}

function isComposerEmpty(el) {
  if (!el) return true
  return readComposerText(el) === ''
}

function nextSuggestionChunk(fullText, currentDraft) {
  const full = String(fullText || '')
  const draft = String(currentDraft || '').replace(/\u00A0/g, ' ')
  if (!full || !draft || draft.length >= full.length || !full.startsWith(draft)) return ''
  return firstSuggestionChunk(full.slice(draft.length))
}

function isCaretAtEnd(el) {
  if (!el) return false
  if (typeof el.value === 'string') {
    if (typeof el.selectionStart === 'number' && typeof el.selectionEnd === 'number') {
      return el.selectionStart === el.value.length && el.selectionEnd === el.value.length
    }
    return true
  }
  if (typeof window !== 'undefined' && typeof window.getSelection === 'function') {
    const sel = window.getSelection()
    if (sel && sel.rangeCount > 0) {
      if (!sel.isCollapsed) return false
      if (typeof el.contains === 'function' && el.contains(sel.focusNode) && typeof document !== 'undefined' && typeof document.createRange === 'function') {
        const range = document.createRange()
        range.selectNodeContents(el)
        range.setStart(sel.focusNode, sel.focusOffset)
        return range.toString().replace(/[\r\n\u200B]/g, '') === ''
      }
    }
  }
  return true
}

function shorten(text, max = 96) {
  const chars = Array.from(String(text || '').replace(/\s+/g, ' ').trim())
  return chars.length > max ? chars.slice(0, max - 1).join('') + '…' : chars.join('')
}

function firstSuggestionChunk(text) {
  const s = String(text || '')
  const leading = s.match(/^\s+/)?.[0] || ''
  const body = s.slice(leading.length)
  const chars = Array.from(body)
  if (chars.length <= 6) return s
  if (/^[\u3040-\u30FF\u3400-\u9FFF\uAC00-\uD7AF]/.test(body)) {
    const limit = Math.min(13, chars.length - 2)
    for (let i = 2; i <= limit; i += 1) {
      if (/[，,；;：:、！？!?]/.test(chars[i])) {
        const end = chars[i + 1] === ' ' ? i + 2 : i + 1
        return leading + chars.slice(0, end).join('')
      }
    }
    let cut = Math.min(8, Math.max(4, Math.ceil(chars.length / 2)))
    const isIdent = ch => ch !== undefined && /[A-Za-z0-9._/-]/.test(ch)
    if (isIdent(chars[cut - 1]) && isIdent(chars[cut])) {
      let forward = cut
      while (forward < chars.length && isIdent(chars[forward])) forward += 1
      if (forward < chars.length && forward <= cut + 16) {
        cut = chars[forward] === ' ' ? forward + 1 : forward
      } else {
        let back = cut
        while (back > 0 && isIdent(chars[back - 1])) back -= 1
        if (back >= 2) cut = back
      }
    }
    return leading + chars.slice(0, cut).join('')
  }
  const m = body.match(/^(.{4,32}?[,;:!?](?:\s+|$))/)
  if (m && m[1].length < body.length) return leading + m[1]
  const tokens = body.match(/\S+\s*/g) || [body]
  if (tokens.length <= 2) return s
  return leading + tokens.slice(0, Math.min(4, Math.max(2, Math.ceil(tokens.length / 2)))).join('')
}

function createGhostController({
  React, API, MAX_AGE_MS, warn, useSugRevision,
  getRuntime, getEnabled, getPrefs, getSettingsEpoch, isPrivacyActive, notifySug,
}) {
  const h = React.createElement
  const { useEffect, useRef } = React
  const dismissed = new Map()          // latest rejected suggestion id for each session
  const suggestions = new Map()        // sessionId -> { actual, id, epoch, text, expiresAt }
  const generatingSessions = new Set() // sessionIds currently generating on Host
  const issues = new Map()             // sessionId -> { id, epoch, message }
  const mutedIssues = new Map()        // sessionId -> dismissed error ID, or safe message for older hosts
  const ghostRegistrations = new Map() // sessionId -> { epoch, dispose } from ctx.slots.register
  const ghostDom = new Map()           // sessionId -> { root, actions }
  const insertions = new WeakMap()     // editor element -> latest accepted receipt metadata
  const progressive = new WeakMap()    // editor element -> active multi-step partial accept state
  const sessionGens = new Map()        // sessionId -> invalidation counter
  let clearSeq = 0
  let ghostActive = false              // conversation.input.placeholder declaration currently alive
  let ghostEpoch = 0                   // increments per declaration lifetime

  function setGenerating(sid, busy) {
    if (!sid) return
    const had = generatingSessions.has(sid)
    if (Boolean(busy) === had) return
    if (busy) generatingSessions.add(sid)
    else generatingSessions.delete(sid)
    notifySug()
  }

  function disposeGhost(sid) {
    const entry = ghostRegistrations.get(sid)
    if (!entry) return
    ghostRegistrations.delete(sid)
    try { entry.dispose() } catch { /* ignore */ }
  }

  function disposeAllGhosts(epoch = null) {
    for (const [sid, entry] of [...ghostRegistrations]) {
      if (epoch !== null && entry.epoch !== epoch) continue
      ghostRegistrations.delete(sid)
      try { entry.dispose() } catch { /* ignore */ }
    }
  }

  // Reconcile placeholder registrations with sessions that currently have
  // something to show. Registrations exist only while the slot declaration
  // is alive (ghostActive, managed via ctx.slots.inject); when the declaration
  // collapses and returns, still-needed sessions are registered again.
  function syncGhosts() {
    const wanted = new Set([...suggestions.keys(), ...issues.keys()])
    for (const sid of [...ghostRegistrations.keys()]) {
      if (!wanted.has(sid)) disposeGhost(sid)
    }
    const ctx = getRuntime().ctx
    if (!ctx || !ghostActive) return
    for (const sid of wanted) {
      if (ghostRegistrations.has(sid)) continue
      const select = (owner) => (owner && owner.sessionId === sid ? { sessionId: sid } : null)
      try {
        const dispose = ctx.slots.register({ name: 'conversation.input.placeholder', priority: -10, select }, GhostText)
        ghostRegistrations.set(sid, { epoch: ghostEpoch, dispose })
      } catch {
        warn('placeholder registration failed')
      }
    }
  }

  function updateSuggestion(sid, next) {
    if (!sid || !getEnabled()) return
    const prev = suggestions.get(sid)
    if (next && typeof next.text === 'string' && next.text.trim()) {
      if (dismissed.has(sid) && dismissed.get(sid) === next.id) return
      dismissed.delete(sid)
      const expiresAt = Date.now() + MAX_AGE_MS
      if (prev && prev.id === next.id && prev.text === next.text) {
        prev.expiresAt = expiresAt
        return
      }
      const actual = modelLabel(next.resolved)
      suggestions.set(sid, { actual, id: next.id, epoch: getSettingsEpoch(), text: next.text, expiresAt })
    } else {
      if (!prev) return
      suggestions.delete(sid)
    }
    notifySug()
    syncGhosts()
  }

  function updateIssue(sid, message, errorId) {
    if (!sid || !getEnabled()) return
    const text = typeof message === 'string' ? message.trim() : ''
    const prev = issues.get(sid)
    if (!text) {
      if (!prev) return
      issues.delete(sid)
      notifySug()
      syncGhosts()
      return
    }
    const id = Number.isSafeInteger(errorId) && errorId > 0 ? errorId : null
    if (mutedIssues.get(sid) === (id ?? text)) return
    mutedIssues.delete(sid)
    if (prev && prev.id === id && prev.message === text) return
    issues.set(sid, { id, epoch: getSettingsEpoch(), message: text })
    notifySug()
    syncGhosts()
  }

  function clearSessionPreview(sid) {
    sessionGens.set(sid, (sessionGens.get(sid) || 0) + 1)
    updateSuggestion(sid, null)
    updateIssue(sid, null)
    setGenerating(sid, false)
    mutedIssues.delete(sid)
  }

  function clearLocalSuggestions() {
    clearSeq += 1
    dismissed.clear()
    suggestions.clear()
    generatingSessions.clear()
    issues.clear()
    mutedIssues.clear()
    ghostDom.clear()
    syncGhosts()
    notifySug()
  }

  function dismissSuggestion(sid) {
    sessionGens.set(sid, (sessionGens.get(sid) || 0) + 1)
    const current = suggestions.get(sid)
    const issue = issues.get(sid)
    if (current) dismissed.set(sid, current.id)
    if (issue) mutedIssues.set(sid, issue.id ?? issue.message)
    updateSuggestion(sid, null)
    updateIssue(sid, null)
    // A dismissal without an ID can withdraw a newer suggestion on an older host.
    if (!current && !issue?.id) return
    const target = current ? { id: current.id, epoch: current.epoch } : { errorId: issue.id, epoch: issue.epoch }
    try {
      fetch(API + '/dismiss', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ sessionId: sid, ...target }),
        keepalive: true,
      }).catch(() => {})
    } catch { /* ignore */ }
  }

  function retractIfEmpty(editor, target) {
    if (!target || insertions.get(editor) !== target || !isComposerEmpty(editor)) return
    insertions.delete(editor)
    progressive.delete(editor)
    if (target.epoch !== getSettingsEpoch() || isPrivacyActive(target.sessionId)) return
    fetch(API + '/provenance', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...target, kind: 'undo' }), keepalive: true,
    }).catch(() => {})
  }

  function acceptSuggestion(sid, editor, { partial = false } = {}) {
    const current = suggestions.get(sid)
    const dom = ghostDom.get(sid)
    if (!current || !dom || !dom.actions) return false
    if (Date.now() >= current.expiresAt) {
      updateSuggestion(sid, null)
      return false
    }
    const insertedText = partial ? firstSuggestionChunk(current.text) : current.text
    try {
      const actions = dom.actions
      if (actions.captureInsertion && actions.insertText) {
        const span = actions.captureInsertion()
        if (!actions.insertText(insertedText, span)) return false
      } else {
        actions.setDraft(insertedText)
      }
    } catch {
      warn('insert failed')
      return false
    }
    const receipt = globalThis.crypto?.randomUUID?.() ?? Date.now() + '-' + Math.random().toString(36).slice(2)
    const target = { sessionId: sid, suggestionId: current.id, epoch: current.epoch, receipt }
    insertions.set(editor, target)
    if (partial && insertedText.length < current.text.length) {
      progressive.set(editor, {
        sessionId: sid, suggestionId: current.id, epoch: current.epoch,
        clearSeq, sessionGen: sessionGens.get(sid) || 0,
        fullText: current.text, actions: dom.actions,
      })
    } else {
      progressive.delete(editor)
    }
    try {
      fetch(API + '/provenance', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...target, kind: 'accept', text: current.text }),
        keepalive: true,
      }).catch(() => {})
    } catch { /* ignore */ }
    return true
  }

  function continuePartialAccept(editor) {
    const prog = progressive.get(editor)
    const ins = insertions.get(editor)
    if (!prog || !ins || ins.sessionId !== prog.sessionId || ins.suggestionId !== prog.suggestionId) return false
    if (!getEnabled() || isPrivacyActive(prog.sessionId) || prog.epoch !== getSettingsEpoch() ||
        prog.clearSeq !== clearSeq || prog.sessionGen !== (sessionGens.get(prog.sessionId) || 0)) {
      progressive.delete(editor)
      return false
    }
    const activeSug = suggestions.get(prog.sessionId)
    if ((activeSug && activeSug.id !== prog.suggestionId) || dismissed.get(prog.sessionId) === prog.suggestionId) {
      progressive.delete(editor)
      return false
    }
    if (isComposerEmpty(editor) || !isCaretAtEnd(editor)) return false
    const draft = readComposerText(editor)
    const normalizedDraft = draft.replace(/\u00A0/g, ' ')
    const chunk = nextSuggestionChunk(prog.fullText, draft)
    if (!chunk) {
      if (normalizedDraft === prog.fullText) progressive.delete(editor)
      return false
    }
    try {
      const actions = prog.actions
      if (actions?.captureInsertion && actions?.insertText) {
        const span = actions.captureInsertion()
        if (!actions.insertText(chunk, span)) return false
      } else if (actions?.setDraft) {
        actions.setDraft(draft + chunk)
      } else {
        return false
      }
    } catch {
      warn('insert failed')
      return false
    }
    if (normalizedDraft + chunk === prog.fullText) progressive.delete(editor)
    return true
  }

  function GhostText(props) {
    useSugRevision()
    const sid = props.matched?.sessionId || props.sessionId
    const entry = sid ? suggestions.get(sid) : null
    const issue = sid ? issues.get(sid) : null
    const ref = useRef(null)

    useEffect(() => {
      if (!sid) return undefined
      const el = ref.current
      if (!el) return undefined
      let node = el
      let root = null
      for (let i = 0; i < 10 && node; i += 1) {
        if (typeof node.querySelector === 'function' && node.querySelector('[contenteditable="true"], textarea')) { root = node; break }
        node = node.parentElement
      }
      if (!root) return undefined
      ghostDom.set(sid, { root, actions: props.inputActions })
      const report = () => {
        if (!entry || document.hidden || !el.isConnected || !el.getClientRects().length) return
        fetch(API + '/shown', {
          method: 'POST', headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ sessionId: sid, id: entry.id, epoch: entry.epoch }),
        }).catch(() => {})
      }
      report()
      document.addEventListener?.('visibilitychange', report)
      return () => {
        document.removeEventListener?.('visibilitychange', report)
        const cur = ghostDom.get(sid)
        if (cur && cur.root === root) ghostDom.delete(sid)
      }
    }, [sid, props.inputActions, entry?.id, entry?.epoch, Boolean(issue)])

    if (entry) {
      const tr = getRuntime().t
      return h('span', { ref, className: 'dsh-ca-ghost', title: tr ? tr('ghostHint') : undefined },
        entry.text,
        h('kbd', { key: 'tab-hint', className: 'dsh-ca-tab-hint', 'aria-hidden': true }, 'Tab'),
      )
    }
    if (!issue) return null
    const tr = getRuntime().t
    const prefix = tr ? tr('errorPrefix') : '⚠ 自动补全暂不可用：'
    return h('span', {
      ref, className: 'dsh-ca-ghost dsh-ca-issue', title: issue.message,
      style: { color: 'var(--dsw-alias-state-error-primary, #c0392b)', opacity: 1 },
    }, prefix + shorten(issue.message))
  }

  function attachPlaceholderSlot(ctx) {
    ctx.slots.inject('conversation.input.placeholder', () => {
      ghostActive = true
      const epoch = ++ghostEpoch
      syncGhosts()
      return () => {
        disposeAllGhosts(epoch)
        if (ghostEpoch === epoch) ghostActive = false
      }
    })
  }

  function attachKeyboardHandlers(ctx) {
    ctx.effect(() => {
      const onEdit = event => {
        const editor = event.target?.closest?.('[contenteditable="true"], textarea') || event.target
        if (!insertions.has(editor) || event.isComposing) return
        if (event.inputType === 'historyUndo' || event.inputType?.startsWith('delete')) {
          retractIfEmpty(editor, insertions.get(editor))
        }
      }
      const onKey = (event) => {
        if (!event || event.defaultPrevented || event.isComposing) return
        const active = document.activeElement
        const insertion = insertions.get(active)
        if (insertion && (event.key === 'Backspace' || event.key === 'Delete' ||
            ((event.ctrlKey || event.metaKey) && !event.shiftKey && event.key?.toLowerCase() === 'z'))) {
          // DSH's own undo handler can replace content without an input event.
          setTimeout(() => retractIfEmpty(active, insertion), 0)
        }
        const isPartialRight = event.key === 'ArrowRight' && !event.shiftKey && (event.ctrlKey || event.metaKey || event.altKey)
        if (isPartialRight) {
          if (!active || (active.matches && !active.matches('[contenteditable="true"], textarea'))) return
          if (!isComposerEmpty(active)) {
            if (!continuePartialAccept(active)) return
            event.preventDefault()
            event.stopPropagation()
            if (typeof event.stopImmediatePropagation === 'function') event.stopImmediatePropagation()
            return
          }
          let sid = null
          for (const [id, entry] of ghostDom) {
            if (entry.root && entry.root.contains(active)) { sid = id; break }
          }
          if (!sid || !suggestions.has(sid)) return
          if (!acceptSuggestion(sid, active, { partial: true })) return
          event.preventDefault()
          event.stopPropagation()
          if (typeof event.stopImmediatePropagation === 'function') event.stopImmediatePropagation()
          return
        }
        if (event.altKey || event.ctrlKey || event.metaKey) return
        if (event.key !== 'Tab' && event.key !== 'Escape') return
        if (event.key === 'Tab' && event.shiftKey) return
        if (!active || (active.matches && !active.matches('[contenteditable="true"], textarea'))) return
        let sid = null
        for (const [id, entry] of ghostDom) {
          if (entry.root && entry.root.contains(active)) { sid = id; break }
        }
        if (!sid) return
        const hasSug = suggestions.has(sid)
        const hasIssue = issues.has(sid)
        if (!hasSug && !hasIssue) return
        if (event.key === 'Tab') {
          if (!hasSug || !isComposerEmpty(active)) return
          if (!acceptSuggestion(sid, active)) return
          event.preventDefault()
          event.stopPropagation()
          if (typeof event.stopImmediatePropagation === 'function') event.stopImmediatePropagation()
        } else {
          // Esc is optional: users who prefer Codex semantics can leave
          // Esc to DSH and let the suggestion live until this turn is sent.
          if (!getPrefs().escDismiss) return
          if (insertion?.sessionId === sid && insertion.suggestionId === suggestions.get(sid)?.id) {
            retractIfEmpty(active, insertion)
          }
          event.preventDefault()
          event.stopPropagation()
          if (typeof event.stopImmediatePropagation === 'function') event.stopImmediatePropagation()
          dismissSuggestion(sid)
        }
      }
      window.addEventListener('keydown', onKey, true)
      window.addEventListener('input', onEdit, true)
      return () => {
        window.removeEventListener('keydown', onKey, true)
        window.removeEventListener('input', onEdit, true)
      }
    })
  }

  function resetState() {
    disposeAllGhosts()
    ghostActive = false
    clearLocalSuggestions()
  }

  return {
    suggestions, generatingSessions, issues, mutedIssues,
    setGenerating, updateSuggestion, updateIssue, clearSessionPreview,
    clearLocalSuggestions, dismissSuggestion, acceptSuggestion, retractIfEmpty,
    attachPlaceholderSlot, attachKeyboardHandlers, resetState,
  }
}
return { createGhostController, modelLabel, shorten }
})()

// client/settings.js
const { makeSettings } = (() => {
function makeSettings({
  React, t, SETTINGS_STYLE, VARIANT_KEY_RE, CONTEXT_TURNS_MIN, CONTEXT_TURNS_MAX, renderStats,
  useEnabled, usePrefs, useStatsUi, useConfigUi, useStats,
  getEnabled, getPrefs, getConfigUi, getStatsUi,
  setEnabled, setPref, setContextTurns,
  loadStatsView, loadConfigView, loadModelsView, saveRuntimeConfig, editField,
  testModelConnection, abortModelTest, formatPredictionError,
  recoverStorage, resetPreferences, retrySettings,
  setStatsScope, armStatsReset, disarmStatsReset, requestStatsReset, exportStatsJson,
  patchConfigUi, clearPreferenceResetTimer,
}) {
  const h = React.createElement
  const { useEffect } = React

  return function ComposerAutocompleteSettings() {
    const on = useEnabled()
    const current = usePrefs()
    const ui = useStatsUi()
    const cfgUi = useConfigUi()
    const { data: liveStats, error: statsError } = useStats()

    // Refresh while the settings/detail page is open; the Host keeps the
    // counters, this only reads them while visible.
    useEffect(() => {
      let stopped = false
      let initialized = false
      let timer = null
      const refresh = () => {
        if (stopped || document.hidden) return
        void loadStatsView()
        void loadConfigView(initialized)
        if (!initialized) {
          initialized = true
          void loadModelsView(false)
        }
      }
      const visibility = () => {
        clearInterval(timer)
        if (stopped || document.hidden) return
        refresh()
        timer = setInterval(refresh, 5000)
      }
      document.addEventListener?.('visibilitychange', visibility)
      visibility()
      return () => {
        stopped = true
        document.removeEventListener?.('visibilitychange', visibility)
        clearInterval(timer)
        clearPreferenceResetTimer()
        abortModelTest?.()
        patchConfigUi({ confirmPreferences: false, resetNotice: '', testResult: null })
      }
    }, [])

    // A real, visible pill switch: track + thumb + state word, all as
    // elements with inline styles so nothing depends on CSS pseudo-elements.
    const switchButton = (checked, label, onClick, disabled = false, stateText = null, busy = false) => h('button', {
      type: 'button', role: 'switch', 'aria-checked': checked, 'aria-label': label + '：' + (stateText ?? (checked ? t('switchOn') : t('switchOff'))),
      ...(busy ? { 'aria-busy': true } : null),
      className: 'dsh-ca-switch', onClick, disabled, style: SETTINGS_STYLE.switch,
    },
      h('span', {
        key: 'track', className: 'dsh-ca-switch-track', 'aria-hidden': true,
        style: {
          ...SETTINGS_STYLE.track,
          background: checked
            ? 'var(--dsw-alias-brand-primary, #4d6bfe)'
            : 'var(--dsw-alias-border-l2, rgba(128,128,128,.45))',
        },
      },
        h('span', {
          key: 'thumb', className: 'dsh-ca-switch-thumb',
          style: {
            ...SETTINGS_STYLE.thumb,
            background: 'var(--dsw-alias-bg-layer-1, #ffffff)',
            transform: checked ? 'translateX(18px)' : 'translateX(0px)',
          },
        }),
      ),
      h('span', { key: 'state', className: 'dsh-ca-switch-state', style: SETTINGS_STYLE.state }, stateText ?? (checked ? t('switchOn') : t('switchOff'))),
    )

    const turnsControl = h('div', {
      role: 'radiogroup', 'aria-label': t('settingsTurnsLabel'),
      className: 'dsh-ca-seg', style: SETTINGS_STYLE.segments,
    }, Array.from({ length: CONTEXT_TURNS_MAX - CONTEXT_TURNS_MIN + 1 }, (_, i) => i + CONTEXT_TURNS_MIN).map((n) => {
      const active = current.contextTurns === n
      return h('button', {
        key: n, type: 'button', role: 'radio', 'aria-checked': active,
        'aria-label': t('settingsTurnsLabel') + ' ' + n,
        className: 'dsh-ca-seg-btn',
        onClick: () => setContextTurns(n),
        style: { ...SETTINGS_STYLE.segment, ...(active ? SETTINGS_STYLE.segmentActive : null) },
      }, String(n) + t('turnUnit'))
    }))

    const row = (label, desc, control, first) => h('div', {
      className: 'dsh-ca-row',
      style: {
        ...SETTINGS_STYLE.row,
        ...(first ? null : { borderTop: '0.5px solid var(--dsw-alias-border-l2, rgba(128,128,128,.25))' }),
      },
    },
      h('div', { className: 'dsh-ca-row-text', style: SETTINGS_STYLE.rowText },
        h('span', { className: 'dsh-ca-row-title', style: SETTINGS_STYLE.rowTitle }, label),
        h('span', { className: 'dsh-ca-row-desc', style: SETTINGS_STYLE.rowDesc }, desc),
      ),
      h('div', { className: 'dsh-ca-row-control', style: SETTINGS_STYLE.rowControl }, control),
    )

    const onReset = () => {
      if (getStatsUi().resetArmed) {
        disarmStatsReset()
        void requestStatsReset()
      } else {
        armStatsReset()
      }
    }

    const statsSection = renderStats({
      React, t, ui, liveStats, statsError, SETTINGS_STYLE, VARIANT_KEY_RE, setStatsScope, onReset, onExport: exportStatsJson,
    })

    // ---- model, strategy & runtime limits section ---------------------------
    const selectValue = cfgUi.provider === 'auto' || cfgUi.model === 'auto'
      ? 'auto' : cfgUi.provider + '\u0000' + cfgUi.model
    const modelOptions = [{ value: 'auto', label: t('modelAutoOption') }]
    const seen = new Set(['auto'])
    for (const m of cfgUi.models) {
      const id = m.id ?? m.model
      const value = m.provider + '\u0000' + id
      if (seen.has(value)) continue
      seen.add(value)
      modelOptions.push({ value, label: m.name && m.name !== id ? m.name + ' (' + m.provider + '/' + id + ')' : m.provider + '/' + id })
    }
    if (!seen.has(selectValue)) modelOptions.push({ value: selectValue, label: cfgUi.provider + '/' + cfgUi.model })

    const inputStyle = {
      height: '28px', padding: '0 8px', borderRadius: '8px',
      border: '0.5px solid var(--dsw-alias-border-l2, rgba(128,128,128,.35))',
      background: 'var(--dsw-alias-bg-layer-1, transparent)',
      color: 'var(--dsw-alias-label-primary, inherit)', font: 'inherit', fontSize: '12px',
    }
    const btnStyle = {
      height: '28px', padding: '0 10px', borderRadius: '8px',
      border: '0.5px solid var(--dsw-alias-border-l2, rgba(128,128,128,.35))',
      background: 'transparent', color: 'var(--dsw-alias-label-primary, inherit)',
      font: 'inherit', fontSize: '12px', cursor: 'pointer',
    }
    const modelControl = h('div', { style: { display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap', justifyContent: 'flex-end' } },
      h('select', {
        'aria-label': t('modelSelectLabel'),
        className: 'dsh-ca-select dsh-ca-model-select',
        value: selectValue,
        disabled: !cfgUi.loaded || cfgUi.saving,
        onChange: (ev) => {
          const val = String(ev?.target?.value || 'auto')
          if (val === 'auto') { void saveRuntimeConfig({ provider: 'auto', model: 'auto' }); return }
          const sep = val.indexOf('\u0000')
          if (sep > 0) void saveRuntimeConfig({ provider: val.slice(0, sep), model: val.slice(sep + 1) })
        },
        style: { ...inputStyle, maxWidth: '240px' },
      }, modelOptions.map((opt) => h('option', { key: opt.value, value: opt.value }, opt.label))),
      h('button', {
        type: 'button', className: 'dsh-ca-btn dsh-ca-models-refresh',
        disabled: cfgUi.saving,
        onClick: () => { void loadModelsView(true) },
        style: btnStyle,
      }, t('modelRefresh')),
      h('button', {
        type: 'button', className: 'dsh-ca-btn dsh-ca-model-test',
        disabled: !cfgUi.loaded || cfgUi.saving || cfgUi.testing,
        onClick: () => { void testModelConnection() },
        style: btnStyle,
      }, t(cfgUi.testing ? 'modelTesting' : 'modelTest')),
    )

    const validInteger = (value, min, max) => {
      const s = String(value ?? '').trim()
      if (!s) return false
      const n = Number(s)
      return Number.isInteger(n) && n >= min && n <= max
    }
    const limitBounds = { timeoutMs: [100, 120000], maxCandidates: [1, 4] }
    const limitFields = [['timeoutMs', 'timeout'], ['maxCandidates', 'candidates']]
    const limitsValid = limitFields.every(([key]) => validInteger(cfgUi[key], limitBounds[key][0], limitBounds[key][1]))

    const limitControls = h('div', { style: { display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap', justifyContent: 'flex-end' } },
      ...limitFields.map(([key, label]) => h('label', {
        key, style: { display: 'inline-flex', alignItems: 'center', gap: '4px', fontSize: '12px', color: 'var(--dsw-alias-label-secondary, inherit)' },
      },
        h('span', null, t(label)),
        h('input', {
          type: 'number', min: limitBounds[key][0], max: limitBounds[key][1], step: '1',
          'aria-label': t(label),
          className: 'dsh-ca-input dsh-ca-price-' + key,
          value: cfgUi[key] ?? '',
          disabled: !cfgUi.loaded || cfgUi.saving,
          onChange: ev => editField(key, String(ev?.target?.value ?? '')),
          style: { ...inputStyle, width: key === 'timeoutMs' ? '72px' : '54px' },
        }),
      )),
      h('button', {
        type: 'button', className: 'dsh-ca-btn dsh-ca-limits-save', style: btnStyle,
        disabled: !cfgUi.loaded || cfgUi.saving || !limitsValid,
        onClick: () => saveRuntimeConfig(Object.fromEntries(limitFields.map(([key]) => [key, Number(cfgUi[key])]))),
      }, t('saveLimits')),
    )

    const profile = cfgUi.preferences
    const pctText = v => v == null ? '—' : Math.round(v * 100) + '%'
    const profileDetails = profile && h('details', {
      className: 'dsh-ca-preferences',
      style: { padding: '10px 0 14px', borderTop: '0.5px solid var(--dsw-alias-border-l2, rgba(128,128,128,.25))' },
    },
      h('summary', { style: { cursor: 'pointer', fontSize: '12px', fontWeight: 500 } },
        t('preferencesSummary') + ' · ' + profile.samples + ' ' + t(profile.samples === 1 && t('profileLanguage') === 'en' ? 'preferencesSample' : 'preferencesSamples')),
      h('div', { style: { display: 'flex', flexDirection: 'column', gap: '8px', paddingTop: '10px', fontSize: '12px' } },
        h('div', { style: SETTINGS_STYLE.rowDesc }, [
          t('meanLength') + ' ' + (profile.meanLength != null ? Number(profile.meanLength).toFixed(1) : '—'),
          t('shortRate') + ' ' + pctText(profile.shortRate),
          t('questionRate') + ' ' + pctText(profile.questionRate),
          t('punctuationRate') + ' ' + pctText(profile.punctuationRate),
        ].join(' · ')),
        h('div', { style: SETTINGS_STYLE.rowDesc },
          cfgUi.personalization && !profile.readError && !profile.lastSaveError
            ? (profile.hints?.[t('profileLanguage')] || t('styleThreshold'))
            : t('stylePaused')),
        h('div', { style: SETTINGS_STYLE.rowDesc },
          t('lengthFeedback') + ': ' + ['short', 'medium', 'long'].map(k => {
            const b = profile.byLength?.[k] || { resolved: 0, effective: 0, rewritten: 0 }
            return t('length_' + k) + ' ' + b.resolved + ' / ' + b.effective + ' / ' + b.rewritten
          }).join(' · ')),
        h('div', { style: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '12px', flexWrap: 'wrap' } },
          h('span', { style: { ...SETTINGS_STYLE.rowDesc, flex: '1 1 220px', minWidth: 0 } }, t('preferencesClearHint')),
          h('button', {
            type: 'button', className: 'dsh-ca-btn dsh-ca-reset-preferences', style: { ...btnStyle, marginLeft: 'auto' },
            disabled: cfgUi.saving || cfgUi.recovering, onClick: resetPreferences,
          }, t(cfgUi.confirmPreferences ? 'preferencesConfirm' : 'preferencesClear')),
        ),
        cfgUi.resetNotice && h('div', { role: 'status', style: SETTINGS_STYLE.rowDesc }, t(cfgUi.resetNotice)),
      ),
    )

    const modelSection = h('section', { tabIndex: -1, className: 'dsh-ca-group dsh-ca-model-group', style: SETTINGS_STYLE.group },
      h('h3', { className: 'dsh-ca-group-title', style: SETTINGS_STYLE.groupTitle }, t('modelGroup')),
      h('div', { className: 'dsh-ca-card', style: SETTINGS_STYLE.card },
        row(t('modelSelectLabel'), t('modelSelectDesc'), modelControl, true),
        row(t('strategy'), t((cfgUi.strategy || 'balanced') + 'Hint'), h('select', {
          className: 'dsh-ca-select dsh-ca-strategy', 'aria-label': t('strategy'),
          value: cfgUi.strategy || 'balanced', disabled: !cfgUi.loaded || cfgUi.saving,
          style: inputStyle, onChange: ev => saveRuntimeConfig({ strategy: ev.target.value }),
        }, ['fast', 'balanced', 'deep'].map(key => h('option', { key, value: key }, t(key)))), false),
        row(t('reasoningEffortLabel'), cfgUi.strategy === 'deep' ? t('deepEffort') : t('reasoningEffortDesc'), h('select', {
          className: 'dsh-ca-select dsh-ca-effort-select', 'aria-label': t('reasoningEffortLabel'),
          value: cfgUi.reasoningEfforts.includes(cfgUi.reasoningEffort) ? cfgUi.reasoningEffort : 'auto',
          disabled: !cfgUi.loaded || cfgUi.saving,
          style: inputStyle,
          onChange: ev => saveRuntimeConfig({ reasoningEffort: String(ev?.target?.value ?? 'auto') }),
        }, cfgUi.reasoningEfforts.map(key => h('option', { key, value: key },
          key === 'auto' && cfgUi.strategy === 'deep' ? t('deepAuto') : t('reasoningEffort' + key.charAt(0).toUpperCase() + key.slice(1))))), false),
        row(t('policy'), '', h('select', {
          'aria-label': t('policy'), value: cfgUi.fallback, disabled: !cfgUi.loaded || cfgUi.saving,
          style: inputStyle, onChange: ev => saveRuntimeConfig({ fallback: ev.target.value }),
        }, ['strict', 'same', 'any'].map(key => h('option', { key, value: key }, t(key)))), false),
        row(t('limits'), (cfgUi.strategy === 'fast' ? t('fastLimit') + ' ' : '') + t('limitHint'), limitControls, false),
      ),
      ...(cfgUi.testResult ? [(() => {
        const res = cfgUi.testResult
        if (res.ok) {
          const route = res.resolved?.provider && res.resolved?.model ? res.resolved.provider + '/' + res.resolved.model : ''
          const statusText = res.outcome === 'ABSTAIN' ? t('modelTestAbstain') : t('modelTestOk')
          const parts = ['✓ ' + statusText]
          if (route) parts.push(route)
          if (res.latencyMs != null) parts.push(res.latencyMs + ' ms')
          if (res.preview) parts.push('“' + res.preview + '”')
          return h('p', { key: 'cfg-test', role: 'status', className: 'dsh-ca-note dsh-ca-test-result', style: { ...SETTINGS_STYLE.note, color: 'var(--dsw-alias-brand-primary, #4d6bfe)' } }, parts.join(' · '))
        }
        const errText = res.error === 'modelTestFailed' ? t('modelTestFailed') : formatPredictionError(res)
        return h('p', { key: 'cfg-test', role: 'alert', className: 'dsh-ca-note dsh-ca-test-result', style: { ...SETTINGS_STYLE.note, color: 'var(--dsw-alias-state-error-primary, #c0392b)' } }, '⚠ ' + errText)
      })()] : []),
      ...(cfgUi.savedMessage ? [h('p', { key: 'cfg-saved', className: 'dsh-ca-note dsh-ca-cfg-saved', style: { ...SETTINGS_STYLE.note, color: 'var(--dsw-alias-brand-primary, #4d6bfe)' } }, cfgUi.savedMessage)] : []),
      ...(cfgUi.error ? [h('p', { key: 'cfg-err', className: 'dsh-ca-note dsh-ca-cfg-error', style: { ...SETTINGS_STYLE.note, color: 'var(--dsw-alias-state-error-primary, #c0392b)' } }, t(cfgUi.error))] : []),
      cfgUi.error === 'configLoadError' ? h('button', {
        type: 'button', style: { ...btnStyle, alignSelf: 'flex-end' }, onClick: () => loadConfigView(),
      }, t('retryConfig')) : null,
    )

    return h('div', { className: 'dsh-ca-page', style: SETTINGS_STYLE.page },
      cfgUi.disablePending ? h('p', { role: 'status' }, t('disablePending')) : null,
      cfgUi.syncFailed ? h('button', { type: 'button', style: { ...btnStyle, alignSelf: 'flex-end' }, onClick: retrySettings }, t('syncError')) : null,
      cfgUi.readError ? h('p', { role: 'alert' }, t('CONFIG_READ_FAILED')) : null,
      cfgUi.recoveryError ? h('p', { role: 'alert' }, t(cfgUi.recoveryError)) : null,
      cfgUi.readError || liveStats?.storage?.readError ? h('div', { style: { display: 'flex', gap: '8px', flexWrap: 'wrap', justifyContent: 'flex-end' } },
        h('button', { type: 'button', style: btnStyle, disabled: cfgUi.recovering, onClick: () => recoverStorage() }, t('retryStorage')),
        cfgUi.readError ? h('button', {
          type: 'button', style: btnStyle, disabled: cfgUi.recovering,
          onClick: () => cfgUi.confirmReset === 'config' ? recoverStorage('config') : patchConfigUi({ confirmReset: 'config' }),
        }, t(cfgUi.confirmReset === 'config' ? 'confirmBackupReset' : 'backupReset')) : null,
      ) : null,
      h('div', { className: 'dsh-ca-header', style: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '12px' } },
        h('h2', { className: 'dsh-ca-title', style: SETTINGS_STYLE.title }, t('settingsTitle')),
        h('nav', { 'aria-label': t('jumpNav'), className: 'dsh-ca-jump-nav', style: { display: 'flex', flexWrap: 'wrap', gap: '6px', marginLeft: 'auto', justifyContent: 'flex-end' } },
          ...[['general', 'settingsGroup'], ['model', 'modelGroup'], ['stats', 'qualityNav']].map(([group, label]) =>
            h('button', {
              key: group, type: 'button', className: 'dsh-ca-btn', style: btnStyle,
              onClick: ev => {
                const target = ev.currentTarget.closest('.dsh-ca-page').querySelector('.dsh-ca-' + group + '-group')
                target.focus({ preventScroll: true })
                target.scrollIntoView({ block: 'start' })
              },
            }, t(label)))),
      ),
      h('section', { tabIndex: -1, className: 'dsh-ca-group dsh-ca-general-group', style: SETTINGS_STYLE.group },
        h('h3', { className: 'dsh-ca-group-title', style: SETTINGS_STYLE.groupTitle }, t('settingsGroup')),
        h('div', { className: 'dsh-ca-card', style: SETTINGS_STYLE.card },
          row(t('settingsEnableLabel'), t('settingsEnableDesc'), switchButton(on, t('settingsEnableLabel'), () => setEnabled(!getEnabled())), true),
          row(t('settingsEscLabel'), t('settingsEscDesc'), switchButton(current.escDismiss, t('settingsEscLabel'), () => setPref('escDismiss', !getPrefs().escDismiss)), false),
          row(t('settingsOpenLabel'), t('settingsOpenDesc'), switchButton(current.openSession !== false, t('settingsOpenLabel'), () => setPref('openSession', !(getPrefs().openSession !== false))), false),
          row(t('settingsTurnsLabel'), t('settingsTurnsDesc'), turnsControl, false),
          row(t('settingsMemoryLabel'), t('settingsMemoryDesc'), switchButton(current.memory === true, t('settingsMemoryLabel'), () => setPref('memory', getPrefs().memory !== true)), false),
          row(t('redactSecretsLabel'), t('redactSecretsDesc'), !cfgUi.loaded
            ? switchButton(false, t('redactSecretsLabel'), () => {}, true, t('redactionUnknown'), !cfgUi.error)
            : switchButton(cfgUi.redactSecrets !== false, t('redactSecretsLabel'), () => saveRuntimeConfig({ redactSecrets: cfgUi.redactSecrets === false })), false),
          row(t('personalization'), t('personalizationHint'),
            switchButton(Boolean(cfgUi.personalization), t('personalization'),
              () => saveRuntimeConfig({ personalization: !getConfigUi().personalization }),
              !cfgUi.loaded || cfgUi.saving || cfgUi.recovering || !profile || Boolean(profile.readError && !cfgUi.personalization)), false),
          cfgUi.editingPreferences && cfgUi.error
            ? h('p', { role: 'alert', style: SETTINGS_STYLE.note }, t(cfgUi.error)) : null,
          profile && (profile.readError || profile.lastSaveError || !profile.persistent)
            ? h('p', { role: 'status', style: SETTINGS_STYLE.note }, t(profile.readError ? 'preferencesUnreadable'
              : profile.lastSaveError ? 'preferencesWriteFailed' : 'preferencesTemporary')) : null,
          profileDetails,
        ),
      ),
      modelSection,
      statsSection,
      h('p', { className: 'dsh-ca-note', style: SETTINGS_STYLE.note }, t('settingsNote')),
    )
  }
}
return { makeSettings }
})()


/**
 * Client half of dsh-autocomplete-desktop.
 *
 * 1. conversation.input.left: toolbar toggle & privacy buttons.
 * 2. conversation.input.placeholder: per-session ghost suggestion & error hint.
 * 3. settings.section / plugins.bundle.config: shared settings & quality view.
 *
 * Zero runtime imports except `react` from the browser module table.
 */
window.__ModuleLoader__.load({
  id: 'dsh-autocomplete-desktop',
  factory(require) {
    const React = require('react')
    const h = React.createElement
    const useSyncExternalStore = React.useSyncExternalStore
    const { useEffect, useRef } = React

    const API = '/composer-autocomplete'
    // Fallback only: the host sends the authoritative list with /config.
    const REASONING_EFFORTS = ['auto', 'none', 'low', 'medium', 'high']
    const VARIANT_KEY_RE = /^turns=(\d+);memory=(on|off);prompt=([A-Za-z0-9._-]+)(?:;strategy=(fast|deep))?$/
    const ENABLED_KEY = 'dsh-composer-autocomplete:enabled'
    const PREFS_KEY = 'dsh-composer-autocomplete:prefs'
    const NS = 'composer-autocomplete'

    const STYLE_ID = 'dsh-ca-style'
    function mountSharedStyle() {
      if (typeof document === 'undefined' || !document.head || typeof document.createElement !== 'function') return () => {}
      let el = typeof document.getElementById === 'function' ? document.getElementById(STYLE_ID) : null
      let owned = false
      if (!el) {
        el = document.createElement('style')
        el.id = STYLE_ID
        el.textContent = CSS
        document.head.appendChild(el)
        owned = true
      }
      return () => {
        if (owned && el && el.parentNode) el.parentNode.removeChild(el)
      }
    }

    function IconAutocomplete() {
      return h('svg', {
        viewBox: '0 0 24 24', width: 17, height: 17, 'aria-hidden': true,
        fill: 'none', stroke: 'currentColor', strokeWidth: 1.7,
        strokeLinecap: 'round', strokeLinejoin: 'round', style: { display: 'block' },
      },
        h('path', { d: 'M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z' }),
        h('path', { d: 'M13 8H7' }),
        h('path', { d: 'M17 12H7' }),
      )
    }

    function SettingsIcon(props) {
      const size = (props && props.size) || 16
      return h('svg', {
        viewBox: '0 0 24 24', width: size, height: size, 'aria-hidden': true,
        fill: 'none', stroke: 'currentColor', strokeWidth: 1.7,
        strokeLinecap: 'round', strokeLinejoin: 'round', style: { display: 'block' },
      },
        h('path', { d: 'M9.937 15.5A2 2 0 0 0 8.5 14.063l-6.135-1.582a.5.5 0 0 1 0-.962L8.5 9.936A2 2 0 0 0 9.937 8.5l1.582-6.135a.5.5 0 0 1 .963 0L14.063 8.5A2 2 0 0 0 15.5 9.937l6.135 1.581a.5.5 0 0 1 0 .964L15.5 14.063a2 2 0 0 0-1.437 1.437l-1.582 6.135a.5.5 0 0 1-.963 0z' }),
        h('path', { d: 'M20 3v4' }),
        h('path', { d: 'M22 5h-4' }),
      )
    }

    // ---- shared client state -------------------------------------------------

    function readEnabled() {
      try { return window.localStorage.getItem(ENABLED_KEY) === '1' } catch { return false }
    }

    let enabled = readEnabled()
    let sugRevision = 0
    const MIGRATE_LEGACY_CONTEXT = false
    const CONTEXT_VERSION = 1
    const CONTEXT_TURNS_MIN = 1
    const CONTEXT_TURNS_MAX = 5
    const DEFAULT_TURNS = 3
    function normalizeTurns(value) {
      const n = Number(value)
      return Number.isInteger(n) && n >= CONTEXT_TURNS_MIN && n <= CONTEXT_TURNS_MAX ? n : DEFAULT_TURNS
    }
    function loadPrefs(migrate = false) {
      const defaults = { escDismiss: true, openSession: true, contextTurns: DEFAULT_TURNS, memory: true, contextVersion: CONTEXT_VERSION }
      let saved
      try {
        saved = JSON.parse(window.localStorage.getItem(PREFS_KEY))
      } catch { return defaults }
      if (!saved || typeof saved !== 'object' || Array.isArray(saved)) return defaults
      const version = Number.isInteger(saved.contextVersion) ? saved.contextVersion : 0
      const upgrade = migrate && version < CONTEXT_VERSION
      const result = {
        escDismiss: typeof saved.escDismiss === 'boolean' ? saved.escDismiss : true,
        openSession: typeof saved.openSession === 'boolean' ? saved.openSession : true,
        contextTurns: upgrade ? DEFAULT_TURNS : normalizeTurns(saved.contextTurns),
        memory: upgrade || typeof saved.memory !== 'boolean' ? true : saved.memory,
        contextVersion: Math.max(version, CONTEXT_VERSION),
      }
      // One atomic write on first load only. Storage listeners never run the migration.
      if (upgrade) {
        try { window.localStorage.setItem(PREFS_KEY, JSON.stringify({ ...saved, ...result })) } catch { /* storage unavailable */ }
      }
      return result
    }
    let prefs = loadPrefs(MIGRATE_LEGACY_CONTEXT)
    const POLL_GENERATING_MS = 350
    const POLL_MS = 650
    const POLL_IDLE_MS = 2500
    const MAX_AGE_MS = 5000
    const RESET_CONFIRM_MS = 3000
    let settingsEpoch = ''
    let settingsRevision = -1
    let settingsGeneration = 0
    let writing = null
    const pendingSettings = new Map()
    const pausedSessions = new Set()
    const changingPause = new Set()
    const pauseErrors = new Set()
    const privacy = new Map()
    const changingPrivacy = new Set()
    const privacyErrors = new Set()
    const unconfirmedPrivacy = new Set()
    const privacyReaders = new Set()
    const PRIVACY_SIGNAL = 'dsh-composer-autocomplete:refresh-privacy'

    const pollOwners = new Map()
    const enabledListeners = new Set()
    const sugListeners = new Set()
    const prefsListeners = new Set()
    const statsListeners = new Set()
    const statsUiListeners = new Set()
    const configUiListeners = new Set()
    let statsSnapshot = { data: null, error: '' }
    let statsUi = { scope: 'today', resetArmed: false, exported: false }
    let configUi = {
      loaded: false, fallback: 'strict', syncFailed: false, disablePending: false,
      models: [],
      provider: 'auto',
      model: 'auto',
      reasoningEffort: 'auto',
      reasoningEfforts: REASONING_EFFORTS,
      timeoutMs: '25000',
      maxCandidates: '4',
      redactSecrets: true,
      saving: false,
      testing: false,
      testResult: null,
      savedMessage: '',
      error: '',
    }
    let resetArmTimer = null
    let exportNoticeTimer = null
    let configSavedTimer = null
    let preferenceResetTimer = null
    let statsTag = ''
    let configTag = ''
    let statsRequest = 0
    let configRequest = 0
    let modelsRequest = 0
    let testRequest = 0
    let testCtrl = null
    const runtime = { ctx: null, t: null }

    function subscribeEnabled(fn) { enabledListeners.add(fn); return () => enabledListeners.delete(fn) }
    function subscribeSug(fn) { sugListeners.add(fn); return () => sugListeners.delete(fn) }
    function subscribePrefs(fn) { prefsListeners.add(fn); return () => prefsListeners.delete(fn) }
    function subscribeStats(fn) { statsListeners.add(fn); return () => statsListeners.delete(fn) }
    function subscribeStatsUi(fn) { statsUiListeners.add(fn); return () => statsUiListeners.delete(fn) }
    function subscribeConfigUi(fn) { configUiListeners.add(fn); return () => configUiListeners.delete(fn) }
    function notifyEnabled() { for (const fn of [...enabledListeners]) { try { fn() } catch { /* ignore */ } } }
    function notifySug() { sugRevision += 1; for (const fn of [...sugListeners]) { try { fn() } catch { /* ignore */ } } }
    function notifyPrefs() { for (const fn of [...prefsListeners]) { try { fn() } catch { /* ignore */ } } }
    function notifyStats() { for (const fn of [...statsListeners]) { try { fn() } catch { /* ignore */ } } }
    function notifyStatsUi() { for (const fn of [...statsUiListeners]) { try { fn() } catch { /* ignore */ } } }
    function notifyConfigUi() { for (const fn of [...configUiListeners]) { try { fn() } catch { /* ignore */ } } }
    function useEnabled() { return useSyncExternalStore(subscribeEnabled, () => enabled) }
    function useSugRevision() { return useSyncExternalStore(subscribeSug, () => sugRevision) }
    function usePrefs() { return useSyncExternalStore(subscribePrefs, () => prefs) }
    function useStats() { return useSyncExternalStore(subscribeStats, () => statsSnapshot) }
    function useStatsUi() { return useSyncExternalStore(subscribeStatsUi, () => statsUi) }
    function useConfigUi() { return useSyncExternalStore(subscribeConfigUi, () => configUi) }

    function warn(message) { try { console.warn('[composer-autocomplete]', message) } catch { /* ignore */ } }

    const ghost = createGhostController({
      React, API, MAX_AGE_MS, warn, useSugRevision,
      getRuntime: () => runtime,
      getEnabled: () => enabled,
      getPrefs: () => prefs,
      getSettingsEpoch: () => settingsEpoch,
      isPrivacyActive: sid => Boolean(privacy.get(sid)?.active),
      notifySug,
    })

    // ---- privacy & pause state -----------------------------------------------

    function signalPrivacyChange() {
      // No identifiers, state or conversation data cross the storage channel.
      try {
        window.localStorage.setItem(PRIVACY_SIGNAL, '1')
        window.localStorage.removeItem(PRIVACY_SIGNAL)
      } catch { /* focus also refreshes inactive windows */ }
    }
    function forgetPrivacy(sid, failed = false) {
      const known = privacy.delete(sid)
      if (failed) privacyErrors.add(sid)
      if (known || failed) notifySug()
    }
    function reflectPrivacy(sid, data) {
      if (typeof data.privateSession !== 'boolean') return
      if (typeof document !== 'undefined' && document.hidden) return
      const active = data.privateSession
      const error = Boolean(data.privacyError)
      const readError = Boolean(data.privacyReadError)
      const temporary = data.privacyPersistent === false
      const privacyRevision = data.privacyRevision
      const previous = privacy.get(sid)
      if (active) ghost.clearSessionPreview(sid)
      const recovered = privacyErrors.delete(sid)
      const confirmed = active && unconfirmedPrivacy.delete(sid)
      if (!recovered && !confirmed && previous?.active === active && previous.error === error &&
          previous.readError === readError && previous.temporary === temporary &&
          previous.privacyRevision === privacyRevision) return
      privacy.set(sid, { active, error, readError, temporary, privacyRevision, epoch: data.settingsEpoch })
      notifySug()
    }
    // With global predictions disabled, read only non-content toolbar state.
    // A state read must never mark presence, subscribe to SSE or load history.
    async function readPrivacy(sid, signal) {
      if (writing) await writing
      const startedEpoch = settingsEpoch
      const res = await fetch(API + '/session-state?sessionId=' + encodeURIComponent(sid), { cache: 'no-store', signal })
      const j = await res.json()
      if (signal.aborted || startedEpoch !== settingsEpoch ||
          (j?.settingsEpoch === settingsEpoch && j.settingsRevision < settingsRevision)) return
      if (!res.ok || typeof j.privateSession !== 'boolean' || !receiveSettings(j)) throw new Error()
      reflectPrivacy(sid, j)
    }
    async function changePrivacy(sid, target, seen) {
      if (changingPrivacy.has(sid) || seen?.readError) return
      // A background refresh must never grant permission to exit a newer lock.
      if (!target && (!seen?.active || !Number.isSafeInteger(seen.privacyRevision))) return
      changingPrivacy.add(sid)
      privacyErrors.delete(sid)
      ghost.clearSessionPreview(sid)
      notifySug()
      const ctrl = new AbortController()
      const timeout = setTimeout(() => ctrl.abort(), MAX_AGE_MS)
      try {
        if (!settingsEpoch || !privacy.has(sid) || !enabled) await readPrivacy(sid, ctrl.signal)
        if (!privacy.has(sid) || ctrl.signal.aborted || (!target && seen.epoch !== settingsEpoch)) throw new Error()
        const res = await fetch(API + '/privacy', {
          method: 'POST', headers: { 'Content-Type': 'application/json' }, signal: ctrl.signal,
          body: JSON.stringify({
            sessionId: sid, privateSession: target, epoch: settingsEpoch,
            ...(!target ? { privacyRevision: seen.privacyRevision } : {}),
          }),
        })
        const j = await res.json()
        if (j?.settingsEpoch !== settingsEpoch || !Number.isInteger(j.settingsRevision) || j.settingsRevision < settingsRevision) throw new Error()
        if (res.status === 409 && j.privateSession === true) {
          receiveSettings({ ...j, ok: true })
          reflectPrivacy(sid, j)
          return
        }
        if (j.privacyError && j.privateSession) {
          receiveSettings({ ...j, ok: true })
          reflectPrivacy(sid, j)
          return
        }
        if (!res.ok || j.privateSession !== target || !receiveSettings(j)) throw new Error()
        reflectPause(sid, j)
      } catch {
        if (target) unconfirmedPrivacy.add(sid)
        forgetPrivacy(sid, true)
      } finally {
        clearTimeout(timeout)
        signalPrivacyChange()
        changingPrivacy.delete(sid)
        notifySug()
      }
    }
    function reflectPause(sid, payload) {
      reflectPrivacy(sid, payload)
      if (typeof payload.paused !== 'boolean') return
      const clearedError = pauseErrors.delete(sid)
      const changed = payload.paused !== pausedSessions.has(sid)
      if (!clearedError && !changed) return
      if (payload.paused) pausedSessions.add(sid)
      else pausedSessions.delete(sid)
      if (payload.paused) ghost.updateSuggestion(sid, null)
      notifySug()
    }
    async function changePause(sid) {
      if (changingPause.has(sid)) return
      changingPause.add(sid)
      pauseErrors.delete(sid)
      notifySug()
      const controller = new AbortController()
      const timeout = setTimeout(() => controller.abort(), MAX_AGE_MS)
      try {
        const res = await fetch(API + '/pause', {
          method: 'POST', headers: { 'Content-Type': 'application/json' }, signal: controller.signal,
          body: JSON.stringify({ sessionId: sid, paused: !pausedSessions.has(sid), epoch: settingsEpoch }),
        })
        const j = await res.json()
        if (!res.ok || j.settingsEpoch !== settingsEpoch || !receiveSettings(j)) throw new Error()
        reflectPause(sid, j)
      } catch {
        pauseErrors.add(sid)
      } finally {
        clearTimeout(timeout)
        changingPause.delete(sid)
        notifySug()
      }
    }

    // ---- runtime config & stats stores ---------------------------------------

    function limitsView(c) {
      return {
        timeoutMs: String(c.timeoutMs ?? 25000),
        maxCandidates: String(c.maxCandidates ?? 4),
      }
    }
    function sameView(a, b) {
      if (Object.is(a, b)) return true
      if (!a || !b || typeof a !== 'object' || typeof b !== 'object' ||
          Array.isArray(a) !== Array.isArray(b)) return false
      const keys = Object.keys(a)
      return keys.length === Object.keys(b).length &&
        keys.every(key => Object.prototype.hasOwnProperty.call(b, key) && sameView(a[key], b[key]))
    }
    function patchConfigUi(patch) {
      if (Object.keys(patch).every(key => sameView(configUi[key], patch[key]))) return
      configUi = { ...configUi, ...patch }
      notifyConfigUi()
    }
    function clearConfigSavedTimer() {
      if (configSavedTimer) { clearTimeout(configSavedTimer); configSavedTimer = null }
    }
    function clearPreferenceResetTimer() {
      if (preferenceResetTimer) { clearTimeout(preferenceResetTimer); preferenceResetTimer = null }
    }

    const drafts = new Map()
    let configBase = {}
    let savedFields = {}
    const validNumber = value => Boolean(value?.trim()) && Number.isFinite(Number(value)) && Number(value) >= 0
    const sameNumber = (value, saved) => validNumber(value) && Number(value) === Number(saved)

    function editField(key, value) {
      if (sameNumber(value, savedFields[key])) drafts.delete(key)
      else drafts.set(key, { value, base: drafts.get(key)?.base ?? configBase })
      patchConfigUi({ [key]: value })
    }

    function syncConfig(j) {
      configTag = ''
      const c = j.config
      const prevTimeout = savedFields.timeoutMs
      const prevMaxCandidates = savedFields.maxCandidates
      configBase = Number.isSafeInteger(j.configRevision) && typeof j.settingsEpoch === 'string'
        ? { baseRevision: j.configRevision, baseEpoch: j.settingsEpoch } : {}
      savedFields = limitsView(c)
      const view = { ...savedFields }
      for (const key of Object.keys(view)) {
        const draft = drafts.get(key)
        if (!draft) continue
        if (!j.readError && sameNumber(draft.value, view[key])) drafts.delete(key)
        else view[key] = draft.value
      }
      const reasoningEfforts = Array.isArray(j.reasoningEfforts) && j.reasoningEfforts.length
        ? j.reasoningEfforts : configUi.reasoningEfforts
      const nextProvider = c.provider || 'auto'
      const nextModel = c.model || 'auto'
      const nextFallback = c.fallback || 'strict'
      const nextStrategy = ['fast', 'deep'].includes(c.strategy) ? c.strategy : 'balanced'
      const nextEffort = reasoningEfforts.includes(c.reasoningEffort) ? c.reasoningEffort : 'auto'
      const modelChanged = configUi.loaded && (
        nextProvider !== configUi.provider || nextModel !== configUi.model ||
        nextFallback !== configUi.fallback || nextStrategy !== configUi.strategy ||
        nextEffort !== configUi.reasoningEffort
      )
      const testConfigChanged = modelChanged || (configUi.loaded && (
        savedFields.timeoutMs !== prevTimeout || savedFields.maxCandidates !== prevMaxCandidates
      ))
      if (testConfigChanged) abortModelTest()
      patchConfigUi({
        ...(!j.readError ? { confirmReset: null } : {}),
        ...view, readError: Boolean(j.readError), loaded: !j.readError,
        provider: nextProvider, model: nextModel, fallback: nextFallback,
        strategy: nextStrategy,
        reasoningEfforts,
        reasoningEffort: nextEffort,
        redactSecrets: c.redactSecrets !== false,
        personalization: c.personalization === true, preferences: j.preferences ?? null,
      })
    }

    function readView(path, tag) {
      return fetch(API + path, {
        cache: 'no-store', ...(tag ? { headers: { 'If-None-Match': tag } } : {}),
      })
    }
    async function loadConfigView(background = false) {
      if (configUi.saving || configUi.recovering) return
      const request = ++configRequest
      if (!background) patchConfigUi({ loaded: false, error: '' })
      try {
        const tag = background && configUi.loaded ? configTag : ''
        const res = await readView('/config', tag)
        if (res.status === 304 && tag) return
        const j = await res.json()
        if (request !== configRequest) return
        if (!res.ok || !j?.ok || !j.config) throw new Error()
        syncConfig(j)
        configTag = res.headers?.get?.('ETag') || ''
        if (!background || configUi.error === 'configLoadError') {
          patchConfigUi({ error: j.lastSaveError ? 'CONFIG_WRITE_FAILED' : '', editingPreferences: false })
        }
      } catch {
        if (request === configRequest) patchConfigUi({ loaded: false, error: 'configLoadError' })
      }
    }
    async function recoverStorage(target) {
      if (configUi.recovering || configUi.saving) return
      configRequest++
      patchConfigUi({ recovering: true, confirmReset: null, recoveryError: '' })
      const body = target ? { action: 'backup-reset', target } : { action: 'retry' }
      let error = ''
      try {
        const res = await fetch(API + '/storage/retry', {
          method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body),
        })
        const j = await res.json()
        if (!res.ok || !j?.ok) error = j?.error === 'CONFIG_RECOVERY_FAILED' ? j.error : 'recoveryError'
      } catch { error = 'recoveryError' }
      patchConfigUi({ recovering: false, recoveryError: error })
      await Promise.all([loadConfigView(), loadStatsView()])
    }
    async function loadModelsView(refresh = false) {
      const request = ++modelsRequest
      try {
        const res = await fetch(API + '/models' + (refresh ? '?refresh=1' : ''), { cache: 'no-store' })
        if (!res.ok) return
        const j = await res.json()
        if (request !== modelsRequest || !j?.ok || !Array.isArray(j.models)) return
        patchConfigUi({ models: j.models })
      } catch { /* catalog unavailable */ }
    }
    function abortModelTest() {
      testRequest += 1
      if (testCtrl) {
        try { testCtrl.abort() } catch { /* ignore */ }
        testCtrl = null
      }
      if (configUi.testing || configUi.testResult !== null) {
        patchConfigUi({ testing: false, testResult: null })
      }
    }
    async function testModelConnection() {
      if (!configUi.loaded || configUi.saving || configUi.recovering || configUi.testing) return
      const request = ++testRequest
      if (testCtrl) { try { testCtrl.abort() } catch { /* ignore */ } }
      patchConfigUi({ testing: true, testResult: null })
      const ctrl = testCtrl = new AbortController()
      const timer = setTimeout(() => ctrl.abort(), 16000)
      try {
        const res = await fetch(API + '/test', {
          method: 'POST', headers: { 'Content-Type': 'application/json' },
          body: '{}', signal: ctrl.signal,
        })
        const j = await res.json().catch(() => null)
        if (request !== testRequest) return
        if (j?.ok) {
          patchConfigUi({
            testing: false,
            testResult: {
              ok: true, outcome: j.outcome, latencyMs: j.latencyMs ?? null,
              resolved: j.resolved || null, preview: j.preview || null,
            },
          })
        } else {
          patchConfigUi({
            testing: false,
            testResult: {
              ok: false, error: j?.error || 'modelTestFailed',
              errorModel: j?.errorModel || null, timeout: j?.timeout || null,
              latencyMs: j?.latencyMs ?? null,
            },
          })
        }
      } catch {
        if (request !== testRequest) return
        patchConfigUi({ testing: false, testResult: { ok: false, error: 'modelTestFailed' } })
      } finally {
        clearTimeout(timer)
        if (testCtrl === ctrl) testCtrl = null
      }
    }
    async function saveRuntimeConfig(fields) {
      if (!configUi.loaded || configUi.saving || configUi.recovering) return
      const submitted = new Map()
      const patch = {}
      let base = configBase
      for (const [key, value] of Object.entries(fields)) {
        if (['provider', 'model', 'fallback', 'redactSecrets', 'personalization', 'strategy', 'reasoningEffort'].includes(key)) { patch[key] = value; continue }
        const draft = drafts.get(key)
        if (!draft) continue
        submitted.set(key, draft)
        patch[key] = value
        if (draft.base.baseEpoch !== configBase.baseEpoch || draft.base.baseRevision < base.baseRevision) base = draft.base
      }
      if (!Object.keys(patch).length) return
      clearConfigSavedTimer()
      configRequest++
      patchConfigUi({ saving: true, savedMessage: '', error: '', editingPreferences: patch.personalization !== undefined })
      try {
        const res = await fetch(API + '/config', {
          method: 'POST', headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ ...patch, ...base }),
        })
        const j = await res.json().catch(() => null)
        if (res.status === 409 && j?.error === 'CONFIG_CONFLICT' && j.config) {
          syncConfig(j)
          for (const id of submitted.keys()) {
            const draft = drafts.get(id)
            if (draft) draft.base = configBase
          }
          const immediateKeys = ['provider', 'model', 'fallback', 'redactSecrets', 'personalization', 'strategy', 'reasoningEffort']
          const hasDraftDiff = [...submitted.keys()].some(id => drafts.has(id))
          const hasImmediateDiff = immediateKeys.some(k => Object.prototype.hasOwnProperty.call(patch, k) && patch[k] !== j.config[k])
          if (!hasDraftDiff && !hasImmediateDiff) {
            const tr = runtime.t
            patchConfigUi({
              saving: false,
              editingPreferences: false,
              error: '',
              savedMessage: tr ? tr(j.persisted === false ? 'configTemporary' : 'configSaved') : 'Saved',
            })
            configSavedTimer = setTimeout(() => {
              configSavedTimer = null
              if (configUi.savedMessage) patchConfigUi({ savedMessage: '' })
            }, 2500)
            return
          }
          patchConfigUi({ saving: false, error: 'CONFIG_CONFLICT' })
          return
        }
        if (!res.ok || !j?.ok || !j.config) {
          const error = j?.error === 'CONFIG_WRITE_FAILED' ? 'CONFIG_WRITE_FAILED'
            : res.status === 400 ? 'configInvalid' : 'configSaveError'
          patchConfigUi({ saving: false, error })
          return
        }
        for (const [id, draft] of submitted) if (drafts.get(id) === draft) drafts.delete(id)
        syncConfig(j)
        for (const id of submitted.keys()) {
          const newer = drafts.get(id)
          if (newer) newer.base = configBase
        }
        const tr = runtime.t
        const modelChanged = patch.strategy !== undefined || patch.provider !== undefined || patch.model !== undefined || patch.fallback !== undefined || patch.reasoningEffort !== undefined
        const testConfigChanged = modelChanged || patch.timeoutMs !== undefined || patch.maxCandidates !== undefined
        if (testConfigChanged) abortModelTest()
        patchConfigUi({
          saving: false,
          editingPreferences: false,
          savedMessage: tr ? tr(j.persisted === false ? 'configTemporary' : 'configSaved') : 'Saved',
          error: '',
        })
        if (patch.personalization !== undefined || modelChanged) {
          receiveSettings(j)
          refreshStreams(true)
        }
        configSavedTimer = setTimeout(() => {
          configSavedTimer = null
          if (configUi.savedMessage) patchConfigUi({ savedMessage: '' })
        }, 2500)
        void loadStatsView()
      } catch {
        patchConfigUi({ saving: false, savedMessage: '', error: 'configSaveError' })
      }
    }

    async function resetPreferences() {
      if (configUi.saving || configUi.recovering) return
      clearPreferenceResetTimer()
      if (!configUi.confirmPreferences) {
        patchConfigUi({ confirmPreferences: true, resetNotice: '' })
        preferenceResetTimer = setTimeout(() => patchConfigUi({ confirmPreferences: false }), RESET_CONFIRM_MS)
        return
      }
      configRequest++
      configTag = ''
      patchConfigUi({ saving: true, confirmPreferences: false })
      const ctrl = new AbortController()
      const timeout = setTimeout(() => ctrl.abort(), MAX_AGE_MS)
      try {
        const res = await fetch(API + '/preferences/reset', {
          method: 'POST', headers: { 'Content-Type': 'application/json' }, signal: ctrl.signal,
          body: JSON.stringify({ action: 'reset', epoch: configBase.baseEpoch || settingsEpoch }),
        })
        const j = await res.json()
        if (!res.ok || !j?.ok || !j.preferences) throw new Error()
        patchConfigUi({ preferences: j.preferences, resetNotice: 'preferencesCleared' })
        refreshStreams(true)
      } catch {
        patchConfigUi({ resetNotice: 'preferencesResetFailed' })
      } finally {
        clearTimeout(timeout)
        patchConfigUi({ saving: false })
        preferenceResetTimer = setTimeout(() => patchConfigUi({ resetNotice: '' }), RESET_CONFIRM_MS)
        await loadConfigView(true)
      }
    }

    function setStatsScope(scope) {
      const next = scope === 'totals' ? 'totals' : 'today'
      if (statsUi.scope === next) return
      statsUi = { ...statsUi, scope: next }
      notifyStatsUi()
    }
    function clearExportNotice() {
      if (exportNoticeTimer) { clearTimeout(exportNoticeTimer); exportNoticeTimer = null }
      if (!statsUi.exported) return
      statsUi = { ...statsUi, exported: false }
      notifyStatsUi()
    }
    function exportStatsJson() {
      const payload = buildSanitizedStatsExport(statsSnapshot.data)
      if (!payload) return
      const json = JSON.stringify(payload, null, 2)
      const date = payload.today?.date || new Date().toISOString().slice(0, 10)
      let ok = true
      try {
        if (typeof Blob === 'function' && typeof URL !== 'undefined' && typeof URL.createObjectURL === 'function' && typeof document !== 'undefined' && typeof document.createElement === 'function') {
          const blob = new Blob([json], { type: 'application/json' })
          const url = URL.createObjectURL(blob)
          const a = document.createElement('a')
          a.href = url
          a.download = 'dsh-autocomplete-stats-' + date + '.json'
          document.body?.appendChild?.(a)
          a.click?.()
          a.remove?.()
          setTimeout(() => { try { URL.revokeObjectURL(url) } catch { /* ignore */ } }, 1000)
        }
      } catch { ok = false }
      if (!ok) return
      if (exportNoticeTimer) clearTimeout(exportNoticeTimer)
      statsUi = { ...statsUi, exported: true }
      notifyStatsUi()
      exportNoticeTimer = setTimeout(() => {
        exportNoticeTimer = null
        if (!statsUi.exported) return
        statsUi = { ...statsUi, exported: false }
        notifyStatsUi()
      }, RESET_CONFIRM_MS)
    }
    function disarmStatsReset() {
      if (resetArmTimer) { clearTimeout(resetArmTimer); resetArmTimer = null }
      if (!statsUi.resetArmed) return
      statsUi = { ...statsUi, resetArmed: false }
      notifyStatsUi()
    }
    function armStatsReset() {
      if (resetArmTimer) clearTimeout(resetArmTimer)
      statsUi = { ...statsUi, resetArmed: true }
      notifyStatsUi()
      resetArmTimer = setTimeout(() => {
        resetArmTimer = null
        if (!statsUi.resetArmed) return
        statsUi = { ...statsUi, resetArmed: false }
        notifyStatsUi()
      }, RESET_CONFIRM_MS)
    }

    // ---- cross-window preferences & host sync --------------------------------

    function installSettings(on, next, save = true) {
      const changed = enabled !== on
      const changedPrefs = Object.keys(prefs).some((key) => prefs[key] !== next[key])
      if (!changed && !changedPrefs) return
      const invalidate = !on || next.memory !== prefs.memory || next.contextTurns !== prefs.contextTurns
      enabled = on
      if (changed && !on) for (const owner of pollOwners.values()) owner.pause()
      if (changedPrefs) prefs = next
      if (save) {
        try {
          if (changed) window.localStorage.setItem(ENABLED_KEY, enabled ? '1' : '0')
          if (changedPrefs) window.localStorage.setItem(PREFS_KEY, JSON.stringify(prefs))
        } catch { /* storage may be disabled */ }
      }
      if (invalidate) ghost.clearLocalSuggestions()
      if (changed) notifyEnabled()
      if (changedPrefs) notifyPrefs()
    }

    function setPref(key, value) {
      if (prefs[key] === value) return
      installSettings(enabled, { ...prefs, [key]: value })
      if (key !== 'escDismiss') sendSettings({ [key === 'openSession' ? 'predictOnOpen' : key]: value })
    }

    function setContextTurns(value) {
      setPref('contextTurns', normalizeTurns(value))
    }

    function setEnabled(next) {
      const value = Boolean(next)
      if (value === enabled) return
      installSettings(value, prefs)
      sendSettings({ enabled: value })
    }

    async function loadStatsView() {
      const request = ++statsRequest
      let next
      try {
        const tag = statsSnapshot.error ? '' : statsTag
        const res = await readView('/stats', tag)
        if (res.status === 304 && tag) return
        const j = await res.json()
        if (request !== statsRequest) return
        if (res.ok && j?.ok && j.today) {
          statsTag = res.headers?.get?.('ETag') || ''
          next = { data: j, error: '' }
        } else next = { ...statsSnapshot, error: j?.error === 'STATS_READ_FAILED' ? 'STATS_READ_FAILED' : 'statsRequestError' }
      } catch {
        if (request !== statsRequest) return
        next = { ...statsSnapshot, error: 'statsRequestError' }
      }
      if (sameView(statsSnapshot, next)) return
      statsSnapshot = next
      notifyStats()
    }

    async function requestStatsReset() {
      try {
        const res = await fetch(API + '/stats/reset', {
          method: 'POST', headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ action: 'reset' }),
        })
        const j = await res.json()
        if (!res.ok || !j?.ok) {
          statsSnapshot = { ...statsSnapshot, error: j?.error === 'STATS_WRITE_FAILED' ? 'STATS_WRITE_FAILED' : 'statsResetError' }
          notifyStats()
          return
        }
        await loadStatsView()
      } catch {
        statsSnapshot = { ...statsSnapshot, error: 'statsResetError' }
        notifyStats()
      }
    }

    function receiveSettings(data) {
      if (!data?.ok || !data.settingsReady || !Number.isInteger(data.settingsRevision) ||
          typeof data.settingsEpoch !== 'string' || typeof data.enabled !== 'boolean') return false
      if (data.settingsEpoch !== settingsEpoch) {
        settingsGeneration += 1
        pausedSessions.clear()
        privacy.clear()
        privacyErrors.clear()
        settingsEpoch = data.settingsEpoch
        settingsRevision = -1
        ghost.clearLocalSuggestions()
      }
      if (data.settingsRevision < settingsRevision) return false
      if (!data.enabled) pausedSessions.clear()
      const matches = () => enabled === data.enabled && prefs.openSession === data.predictOnOpen &&
        prefs.contextTurns === normalizeTurns(data.contextTurns) && prefs.memory === data.memory
      if (data.settingsRevision === settingsRevision) return matches()
      settingsRevision = data.settingsRevision
      const value = key => pendingSettings.get(key)?.body[key] ?? data[key]
      installSettings(value('enabled'), {
        ...prefs, openSession: value('predictOnOpen'), contextTurns: normalizeTurns(value('contextTurns')), memory: value('memory'),
      })
      return matches()
    }

    const refreshStreams = (invalidate = false) => {
      for (const owner of pollOwners.values()) owner.refresh?.(invalidate)
    }
    function updateSyncStatus() {
      const syncFailed = [...pendingSettings.values()].some(entry => entry.failed)
      const disablePending = pendingSettings.get('enabled')?.body.enabled === false
      if (configUi.syncFailed !== syncFailed || configUi.disablePending !== disablePending) {
        patchConfigUi({ syncFailed, disablePending })
      }
    }
    function retrySettings() {
      for (const entry of [...pendingSettings.values()]) {
        if (entry.failed) sendSettings(entry.body.init ? null : entry.body)
      }
    }
    function sendSettings(patch, retry = true) {
      if (!patch && writing) return
      const generation = ++settingsGeneration
      const body = patch ?? { init: true, enabled, predictOnOpen: prefs.openSession }
      if (!patch) {
        let saved
        try { saved = JSON.parse(window.localStorage.getItem(PREFS_KEY)) } catch {}
        if (Number.isInteger(saved?.contextTurns)) body.contextTurns = prefs.contextTurns
        if (typeof saved?.memory === 'boolean') body.memory = prefs.memory
      }
      const key = patch ? Object.keys(patch)[0] : 'init'
      const entry = { body, failed: false }
      pendingSettings.set(key, entry)
      updateSyncStatus()
      const current = () => runtime.ctx && pendingSettings.get(key) === entry
      const previous = writing
      const request = (async () => {
        if (previous) await previous
        if (!current()) return
        const ctrl = new AbortController()
        const timeout = setTimeout(() => ctrl.abort(), MAX_AGE_MS)
        try {
          const res = await fetch(API + '/state', {
            method: 'POST', headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(body), signal: ctrl.signal,
          })
          if (!res.ok) throw new Error('HTTP ' + res.status)
          const data = await res.json()
          if (!current()) return
          if (!data?.ok || (patch && data[key] !== body[key])) throw new Error('unconfirmed setting')
          pendingSettings.delete(key)
          if (data.settingsReady) pendingSettings.delete('init')
          if (generation === settingsGeneration) receiveSettings(data)
          updateSyncStatus()
        } catch {
          if (!current()) return
          warn('state update failed')
          entry.failed = true
          updateSyncStatus()
          if (retry) setTimeout(() => {
            if (current()) sendSettings(patch, false)
          }, 500)
        } finally {
          clearTimeout(timeout)
        }
      })()
      writing = request
      request.then(() => {
        if (writing !== request) return
        writing = null
        refreshStreams()
      })
    }

    // Older hosts may include the original provider response, even in an error code.
    const predictionErrors = new Set([
      'TIMEOUT', 'NO_MODEL', 'NO_SESSION_MODEL',
      'CONFIG_READ_FAILED', 'STATS_READ_FAILED',
      'NO_RESULT', 'LLM_UNAVAILABLE', 'AUTH_FAILED', 'RATE_LIMITED', 'ACCOUNT_QUOTA', 'MODEL_UNAVAILABLE', 'PROVIDER_ERROR',
    ])
    function predictionMessage(t, payload) {
      if (!predictionErrors.has(payload.error)) return t('PROVIDER_ERROR')
      const limit = payload.timeout?.ms
      const message = payload.error === 'TIMEOUT' && Number.isSafeInteger(limit) && limit >= 100 && limit <= 120000
        ? t(payload.timeout.fast === true ? 'timeoutFast' : 'timeoutLimit').replace('{ms}', String(limit))
        : t(payload.error)
      if (payload.error === 'CONFIG_READ_FAILED' || payload.error === 'STATS_READ_FAILED') return message
      const actual = modelLabel(payload.errorModel)
      return actual ? message + ' (' + actual + ')' : message
    }

    // ---- toolbar toggle button ---------------------------------------------

    function makeToggle(t) {
      return function ComposerAutocompleteToggle(props) {
        const on = useEnabled()
        useSugRevision()
        const sid = props.sessionId
        const inputMode = props.useInput ? props.useInput(input => input?.draft ? 'draft' :
          input?.draft === '' && !input.attachmentIds?.length && input.phase === 'plain' ? 'empty' : 'other') : 'empty'
        const eligible = inputMode === 'empty'
        const timingRef = useRef(null)
        const issue = sid ? ghost.issues.get(sid) : null
        const { syncFailed, disablePending } = useConfigUi()
        const busy = Boolean(on && sid && ghost.generatingSessions.has(sid))
        const actual = ghost.suggestions.get(sid)?.actual
        const sessionPaused = Boolean(on && sid && pausedSessions.has(sid))
        const mode = privacy.get(sid)
        const pendingPrivacy = changingPrivacy.has(sid)
        const failedPrivacy = privacyErrors.has(sid) || unconfirmedPrivacy.has(sid)
        const locked = Boolean(mode?.active)
        const statusActive = Boolean(on && !sessionPaused && !locked && !pendingPrivacy)
        const privacyHint = mode?.readError ? t('privacyDamagedHint')
          : mode?.error ? t('privacyTemporaryError') : failedPrivacy ? t('privacyFailed')
          : locked ? t(mode.temporary ? 'privacyTemporaryExit' : 'privacyExit') : t('privacyEnter')
        const privacyLabel = pendingPrivacy ? t('privacyPending') : mode?.readError ? t('privacyDamaged')
          : mode?.error ? t('privacyTemporaryWarning') : failedPrivacy ? t('privacyUnknown')
          : !mode ? t('privacyPending') : locked ? t(mode.temporary ? 'privacyTemporary' : 'privacyOn') : t('privacyOff')
        const actionHint = locked && on ? t('privacyBlocked') : !on ? t('toggleOffTitle') : sessionPaused ? t('statusOffTitle') : t('statusOnTitle')
        const pauseError = sid && pauseErrors.has(sid) ? t('pauseFailed') : ''
        const title = (disablePending ? t('disablePending') : actionHint) +
          (pauseError ? ' ⚠ ' + pauseError : '') +
          (syncFailed ? ' ⚠ ' + t('syncError') : '') +
          (busy ? t('toggleBusySuffix') : '') +
          (actual ? '\n' + t('actualModel') + ' · ' + actual : '') +
          (issue ? '\n' + t('errorPrefix') + shorten(issue.message, 160) : '')

        useEffect(() => {
          const observed = timingRef.current
          timingRef.current = null
          if (!on || !sid) return undefined
          if (!privacy.get(sid)?.active && !changingPrivacy.has(sid) && inputMode === 'draft' && observed?.sessionId === sid && observed.epoch === settingsEpoch && !document.hidden) {
            fetch(API + '/input-start', {
              method: 'POST', headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify(observed), keepalive: true,
            }).catch(() => {})
          }
          const clear = (transition = false) => {
            if (!transition) timingRef.current = null
            ghost.updateSuggestion(sid, null)
            ghost.updateIssue(sid, null)
            ghost.setGenerating(sid, false)
          }
          const applyPayload = (j) => {
            if (!eligible) {
              if (j?.settingsReady === false) sendSettings()
              else if (receiveSettings(j) && typeof j.paused === 'boolean') reflectPause(sid, j)
              return POLL_IDLE_MS
            }
            if (j?.ok && j.settingsReady === false) {
              ghost.clearLocalSuggestions()
              sendSettings()
              return POLL_MS
            }
            if (!receiveSettings(j) || !enabled) {
              clear()
              return POLL_MS
            }
            if (typeof j.paused === 'boolean') reflectPause(sid, j)
            if (j.paused || j.privateSession || changingPrivacy.has(sid)) { clear(); return POLL_IDLE_MS }
            timingRef.current = j.timingId ? { timingId: j.timingId, sessionId: sid, epoch: settingsEpoch } : null
            ghost.setGenerating(sid, j.status === 'generating')
            if (j.suggestion && typeof j.suggestion.text === 'string') {
              ghost.mutedIssues.delete(sid)
              ghost.updateSuggestion(sid, j.suggestion)
              ghost.updateIssue(sid, null)
              return POLL_IDLE_MS
            }
            ghost.updateSuggestion(sid, null)
            if (j.status === 'error' && j.error) {
              ghost.updateIssue(sid, predictionMessage(t, j), j.errorId)
              return POLL_IDLE_MS
            }
            ghost.mutedIssues.delete(sid)
            ghost.updateIssue(sid, null)
            if (j.status === 'generating') return POLL_GENERATING_MS
            if (j.abstained) return POLL_IDLE_MS
            return POLL_MS
          }
          return subscribeSession({
            sid, eligible, pollOwners, API, MAX_AGE_MS, POLL_MS, clear, applyPayload,
            interrupted: () => forgetPrivacy(sid, true),
            state: {
              get enabled() { return enabled },
              get generation() { return settingsGeneration },
              get writing() { return writing },
            },
          })
        }, [on, sid, inputMode])

        useEffect(() => {
          if (!sid) return undefined
          if (on) return () => forgetPrivacy(sid)
          let ctrl
          const refresh = () => {
            ctrl?.abort()
            if (document.hidden) return
            if (changingPrivacy.has(sid)) return
            const request = ctrl = new AbortController()
            const timer = setTimeout(() => {
              if (request.signal.aborted) return
              request.abort()
              forgetPrivacy(sid, true)
            }, MAX_AGE_MS)
            readPrivacy(sid, request.signal).catch(() => {
              if (!request.signal.aborted && !changingPrivacy.has(sid)) forgetPrivacy(sid, true)
            }).finally(() => clearTimeout(timer))
          }
          refresh()
          privacyReaders.add(refresh)
          window.addEventListener?.('focus', refresh)
          document.addEventListener?.('visibilitychange', refresh)
          return () => {
            ctrl?.abort()
            privacyReaders.delete(refresh)
            window.removeEventListener?.('focus', refresh)
            document.removeEventListener?.('visibilitychange', refresh)
            forgetPrivacy(sid)
          }
        }, [on, sid])

        return h(React.Fragment, null,
          h('button', {
            key: 'button', type: 'button', className: 'dsh-ca-toggle',
            'data-on': statusActive ? '1' : undefined,
            'data-status': !on ? 'off' : locked ? 'private' : statusActive ? 'on' : 'paused',
            'data-busy': busy ? '1' : undefined,
            'aria-pressed': statusActive,
            'aria-label': actionHint,
            disabled: Boolean((on && locked) || pendingPrivacy || changingPause.has(sid)),
            title,
            onClick: () => {
              if (!enabled) { setEnabled(true); return }
              if (sid) { void changePause(sid); return }
              setEnabled(false)
            },
          },
            h(IconAutocomplete),
            h('span', { key: 'status-label', className: 'dsh-ca-toggle-label' }, t(!on ? 'switchOff' : pendingPrivacy ? 'privacyPending' : locked ? 'privacySuspended' : statusActive ? 'statusEnabled' : 'statusPaused')),
            syncFailed ? '⚠' : null,
            issue || pauseError ? h('span', {
              key: 'issue-dot', className: 'dsh-ca-toggle-issue', 'aria-hidden': true,
              style: {
                position: 'absolute', top: '2px', right: '2px', width: '7px', height: '7px',
                borderRadius: '50%', background: 'var(--dsw-alias-state-error-primary, #e5484d)',
                boxShadow: '0 0 0 2px var(--dsw-alias-bg-layer-1, #fff)',
              },
            }) : null,
          ),
          sid && h('button', {
            key: 'privacy', type: 'button', className: 'dsh-ca-privacy',
            'aria-label': privacyLabel + ' · ' + privacyHint, title: privacyHint,
            'aria-pressed': locked && !failedPrivacy,
            disabled: pendingPrivacy || changingPause.has(sid) || Boolean(mode?.readError) ||
              (!mode && !failedPrivacy) ||
              (locked && !mode.error && !Number.isSafeInteger(mode.privacyRevision)),
            'data-warning': mode?.error || failedPrivacy ? '1' : undefined,
            onClick: () => changePrivacy(sid, !locked || failedPrivacy || Boolean(mode?.error), mode),
          },
            h('svg', { width: 14, height: 14, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 1.8, 'aria-hidden': true },
              h('rect', { x: 4, y: 10, width: 16, height: 12, rx: 3 }),
              h('path', { d: locked ? 'M7 10V7a5 5 0 0110 0v3' : 'M7 10V7a5 5 0 0110 0' }),
            ),
            h('span', { 'aria-live': 'polite' }, privacyLabel)),
        )
      }
    }

    return {
      inject: ['slots', 'locale'],
      apply(ctx) {
        runtime.ctx = ctx
        ctx.effect(() => {
          const unmountStyle = mountSharedStyle()
          const onStorage = (event) => {
            if (!event) return
            if (event.key === PRIVACY_SIGNAL && event.newValue === '1') {
              for (const refresh of [...privacyReaders]) refresh()
              return
            }
            if (event.key !== null && event.key !== ENABLED_KEY && event.key !== PREFS_KEY) return
            settingsGeneration += 1
            const on = readEnabled(), next = loadPrefs()
            if (on !== enabled) pendingSettings.delete('enabled')
            for (const field of ['openSession', 'contextTurns', 'memory']) {
              if (prefs[field] !== next[field]) pendingSettings.delete(field === 'openSession' ? 'predictOnOpen' : field)
            }
            updateSyncStatus()
            installSettings(on, next, false)
          }
          window.addEventListener('storage', onStorage)
          return () => {
            unmountStyle()
            disarmStatsReset()
            clearExportNotice()
            clearPreferenceResetTimer()
            clearConfigSavedTimer()
            window.removeEventListener('storage', onStorage)
            settingsGeneration += 1
            settingsRevision = -1
            pendingSettings.clear()
            pausedSessions.clear()
            changingPause.clear()
            pauseErrors.clear()
            privacy.clear()
            changingPrivacy.clear()
            privacyErrors.clear()
            unconfirmedPrivacy.clear()
            privacyReaders.clear()
            drafts.clear()
            savedFields = {}
            configBase = {}
            statsTag = ''
            configTag = ''
            abortModelTest()
            ghost.resetState()
            runtime.ctx = null
            runtime.t = null
          }
        })

        ctx.effect(() => {
          const d1 = ctx.locale.register(NS, 'zh', ZH)
          const d2 = ctx.locale.register(NS, 'en', EN)
          return () => { try { d1() } catch {} try { d2() } catch {} }
        })
        const t = ctx.locale.bind(NS)
        runtime.t = t

        sendSettings()
        ghost.attachPlaceholderSlot(ctx)
        ghost.attachKeyboardHandlers(ctx)

        const ToggleEntry = makeToggle(t)
        ctx.slots.inject('conversation.input.left', () => ctx.slots.register({
          name: 'conversation.input.left', id: 'composer-autocomplete-toggle', order: 21,
        }, ToggleEntry))

        const SettingsPage = makeSettings({
          React, t, SETTINGS_STYLE, VARIANT_KEY_RE, CONTEXT_TURNS_MIN, CONTEXT_TURNS_MAX, renderStats,
          useEnabled, usePrefs, useStatsUi, useConfigUi, useStats,
          getEnabled: () => enabled,
          getPrefs: () => prefs,
          getConfigUi: () => configUi,
          getStatsUi: () => statsUi,
          setEnabled, setPref, setContextTurns,
          loadStatsView, loadConfigView, loadModelsView, saveRuntimeConfig, editField,
          testModelConnection, abortModelTest, formatPredictionError: (payload) => predictionMessage(t, payload),
          recoverStorage, resetPreferences, retrySettings,
          setStatsScope, armStatsReset, disarmStatsReset, requestStatsReset, exportStatsJson,
          patchConfigUi, clearPreferenceResetTimer,
        })
        ctx.slots.inject('settings.section', () => ctx.slots.register({
          name: 'settings.section', id: 'composer-autocomplete', order: 5,
          label: () => t('settingsNav'), locale: NS,
        }, SettingsPage))
        ctx.slots.inject('settings.section.icon', () => ctx.slots.register({
          name: 'settings.section.icon', id: 'composer-autocomplete', order: 5,
          label: () => t('settingsNav'), locale: NS,
        }, SettingsIcon))
        const BundleConfig = (props) => (props && props.view === 'page' ? h(SettingsPage, null) : null)
        ctx.slots.inject('plugins.bundle.config', () => ctx.slots.register({
          name: 'plugins.bundle.config', key: 'dsh-autocomplete-desktop', locale: NS,
        }, BundleConfig))
      },
    }
  },
})

})()
