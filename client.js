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
  preferencesSummary: '查看与清除偏好', preferencesSamples: '条手打样本',
  meanLength: '平均字数', shortRate: '短句占比（≤12 字）', questionRate: '问号结尾', punctuationRate: '句末标点',
  lengthFeedback: '按建议长度统计 · 已判定 / 有效采纳 / 完全重写',
  length_short: '短（≤12 字）', length_medium: '中（13–40 字）', length_long: '长（>40 字）',
  preferencesClearHint: '仅清除偏好，保留质量统计。开关保持开启时，新样本会继续积累。',
  preferencesClear: '清除表达偏好', preferencesConfirm: '再次点击确认清除', preferencesCleared: '已清除',
  preferencesResetFailed: '清除未确认，请重试', preferencesTemporary: '偏好仅保留到本次运行结束。',
  preferencesUnreadable: '无法读取偏好，暂停学习和使用。可在下方清除受损数据。',
  preferencesWriteFailed: '偏好未能保存，重启后可能丢失。',
  toggleOffTitle: '自动补全：关（点击开启；每轮回复结束会额外进行一次预测，失败时最多尝试 4 个候选模型；还可选在打开会话时预测）',
  toggleOnTitle: '自动补全：开（空输入框里的灰色字就是建议；每个会话各自保留自己的建议；Tab 采纳，Esc 忽略；草稿删空会重现，发送或新一轮后才作废；点击关闭）',
  toggleBusySuffix: '（预测中…）',
  settingsNav: '自动补全',
  settingsTitle: '自动补全',
  settingsGroup: '个性化',
  billingGroup: '价格与限额', jumpNav: '快速定位', qualityNav: '预测质量', detailsTitle: '调用、用量与费用明细',
  settingsEnableLabel: '启用自动补全',
  settingsEnableDesc: '这是全局开关。开启后，气泡按钮只暂停或恢复当前会话，暂停期间的问答仍可用于后续预测。开启后，每轮助手回复结束时会额外进行一次预测，失败时最多尝试 4 个候选模型（“打开会话时预测”由下方单独控制）。',
  settingsEscLabel: '按 Esc 忽略建议',
  settingsEscDesc: '开启：灰字显示时按 Esc 立即销毁本轮建议，下一轮才重新预测。关闭：Esc 不处理自动补全，建议只在本轮发送消息或关闭开关时失效（更接近 Codex 的行为）。',
  settingsOpenLabel: '打开会话时自动补全',
  settingsOpenDesc: '开启：首次打开一个新会话或旧会话（包括重启 DSH 之后）时，读取该会话最近的已完成对话并预测一次，每个会话各自独立。关闭：只在每轮助手回复结束后预测。',
  settingsTurnsLabel: '上下文轮数',
  settingsTurnsDesc: '预测时带上最近几轮完整的「你问 + 助手答」。轮数多会提供更多背景，也可能增加费用，未必猜得更准；可选 1–5 轮，默认 3 轮，近期问答合计最多 3600 字符（默认 maxInputChars）。短记忆另计，默认最多 600 字符。实际范围取决于策略和配置。',
  turnUnit: '轮',
  settingsMemoryLabel: '短记忆（本会话早期摘要）',
  settingsMemoryDesc: '默认开启。在最近几轮之前，再回看本会话最多 6 轮，摘要共 600 字以内。优先保留用户原话，长文截取首尾。摘要在本地提取，无需额外调用模型，但会增加预测时的输入用量。',
  settingsNote: '设置保存在当前浏览器。连接同一宿主的窗口会同步预测设置。',
  effectiveRate: '有效采纳率',
  rewriteRate: '完全重写率',
  meanRetention: '平均保留率',
  onTimeRate: '预测赶上率',
  unknownQuality: '未能判定',
  charCost: '每千保留字符费用',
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
  statsCost: '每千次预测（按通用价重估）',
  displayRate: '展示率', perThousand: '每千次展示调用数',
  shown: '实际展示', tabs: '按 Tab 采纳', unseen: '未展示即发送',
  displayDelay: '展示耗时 P50 / P95', displayCost: '每千次展示估算费用',
  retained: '每百次展示保留字数', coverage: '已完整计价 / 总调用', partialCoverage: '仅部分计价的调用', spend: '估算费用',
  dailyActive: '今日用量与已生效限额',
  dailyDispatched: '已调用',
  dailyEstimate: '已计价部分估算',
  dailyCoverage: '完整计价 / 总调用',
  noLimit: '不限',
  limitReached: '已达上限',
  incompletePricing: '部分调用缺少用量或单价，估算金额可能偏低。',
  dailyTemporary: '统计仅保存在内存中，重启宿主后额度会重置。',
  dailyUnavailable: '暂时无法读取今日用量或限额。',
  fxRefresh: '刷新汇率',
  fxPreview: '当前草稿按此汇率换算',
  limits: '调用限制', limitHint: '每日上限填 0 表示不限。按已上报用量估算，达标后停止后续调用，可能超出预算。清空统计也会重置额度。',
  timeout: '超时 (ms)', candidates: '最多候选', dailyCalls: '每日调用', dailyBudget: '每日预算',
  fastLimit: '极速档最多等待 6000 毫秒，只用 1 个候选。需要更长时间请切换到均衡档。',
  modelRate: '所选模型单价', rateHint: '与通用价使用相同货币。三项都填 0 恢复通用价。',
  saveLimits: '保存限制',
  DAILY_CALL_LIMIT: '已达到每日调用上限，可在设置中调整或明天再试。',
  DAILY_BUDGET: '已达到每日估算预算，可在设置中调整或明天再试。',
  PRICE_REQUIRED: '启用每日预算后，请填写输入和输出单价。',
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
  statsCostUnset: '未填单价',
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
  STATS_READ_FAILED: '统计读取失败。请检查文件权限后，在自动补全设置中重新读取。设有每日限额时暂停预测。',
  STATS_WRITE_FAILED: '统计仅保留在内存中，请检查磁盘空间和写入权限。',
  statsRequestError: '无法读取统计，请检查 DSH 连接后重试。',
  statsResetError: '无法确认统计是否已清空，请刷新后查看。',
  statsCorruptRecovered: '统计文件曾损坏：旧文件已备份，统计已重新开始。',
  statsCostHint: '费用只统计已上报用量且有单价的部分。可在「价格与限额」设置单价，0 表示未配置。',
  modelGroup: '模型与策略',
  modelSelectLabel: '预测模型',
  modelSelectDesc: '自动模式优先使用当前会话模型。无法确认服务商时，只有选择「允许跨服务商」才会从模型列表中自动选择。也可固定指定模型，保存后立即生效。',
  modelAutoOption: '自动（优先当前会话模型）',
  deepAuto: '自动（优先中档）', strategy: '预测策略', fast: '极速', balanced: '均衡', deep: '深度',
  fastHint: '最多 1–2 轮、1600 字符、6 秒。暂不使用短记忆，仅尝试首个候选。',
  balancedHint: '沿用当前轮数、短记忆、时限与回退设置。',
  deepHint: '追问使用设定轮数，其他最多 2 轮。可能增加等待和费用。',
  deepEffort: '自动优先选择中档。手动指定的档位优先，不支持时回退至最低可用档。',
  reasoningEffortLabel: '思考强度',
  reasoningEffortDesc: '预测时的思考强度；「自动」优先选模型支持的最低档，选定强度不被当前模型支持时回退到自动。',
  reasoningEffortAuto: '自动（最低开销）',
  reasoningEffortNone: '关闭思考',
  reasoningEffortLow: '低',
  reasoningEffortMedium: '中',
  reasoningEffortHigh: '高',
  modelRefresh: '刷新列表',
  pricingLabel: '估算单价',
  pricingUnit: '每百万 token',
  pricingDesc: '通用单价用于费用估算和每日预算。指定模型的单价优先。切换货币时按当前参考汇率换算，刷新汇率不会改写已填金额。',
  pricingCurrency: '货币',
  pricingCurrencyUsd: '美元',
  pricingCurrencyCny: '人民币',
  currencyChanged: '其他窗口已切换币种，旧金额草稿已清除，请重新核对。',
  redactionUnknown: '脱敏状态待确认',
  saveCurrencyFirst: '切换前请先保存模型单价和预算草稿。切换后请先保存通用单价。',
  fxRateLabel: '汇率',
  fxUpdated: '更新',
  fxStale: '离线缓存',
  fxLoading: '汇率查询中…',
  fxLoadError: '汇率获取失败，暂无法换算价格',
  pricingInput: '输入',
  pricingOutput: '输出',
  pricingCacheRead: '缓存读',
  pricingSave: '保存单价',
  configTemporary: '仅本次生效，重启后恢复默认配置',
  syncError: '设置未同步，请重试',
  disablePending: '本窗口已停止预测，宿主尚未确认停用，其他窗口仍可能发起预测。',
  policy: '失败回退范围', strict: '仅首选模型', same: '同一服务商', any: '允许跨服务商',
  configSaved: '已保存并即时生效',
  CONFIG_WRITE_FAILED: '配置未保存，请检查磁盘空间和写入权限后重试。',
  CONFIG_READ_FAILED: '配置读取失败，已暂停预测。请检查文件权限后，在自动补全设置中重新读取。',
  CONFIG_RECOVERY_FAILED: '无法安全备份或重置，请先重读或检查文件权限。',
  CONFIG_CONFLICT: '其他窗口已修改配置。已保留你的输入，确认覆盖后请再次保存或重新选择。',
  retryStorage: '重新读取配置和统计',
  backupReset: '备份损坏的配置并恢复默认值',
  confirmBackupReset: '确认备份并恢复默认配置？',
  recoveryError: '无法确认恢复结果，请检查 DSH 连接后重新读取。',
  configLoadError: '模型和费用设置读取失败。',
  retryConfig: '重新读取设置',
  configInvalid: '配置无效，请检查单价和调用限制的取值。',
  configSaveError: '无法确认配置是否已保存，请检查 DSH 连接后重试。',
  memoryOn: '短记忆开',
  memoryOff: '短记忆关',
  statusEnabled: '已开启', statusPaused: '已暂停',
  statusOnTitle: '已开启：点击暂停本会话预测',
  statusOffTitle: '已暂停：点击恢复预测',
  pauseFailed: '会话状态未确认，请重试', actualModel: '本次预测模型',
  redactSecretsLabel: '发送前脱敏密钥/令牌',
  redactSecretsDesc: '开启后，在把对话原文发给预测模型前，先在本地把常见 API key、Token 等替换为 [REDACTED]（默认开）。',
  refPriceTitle: '参考价格（在线）',
  refPriceHint: '自动查询 OpenRouter 公开模型价格（美元/百万 tokens，仅供参考，以服务商账单为准）。支持模糊匹配带路由前缀或日期后缀的模型名；输入关键词后从候选里点选模型，点「填入」只填进下方输入框，可再手动修改后保存。',
  refPriceSource: '来源：OpenRouter',
  refPriceLoading: '查询中…',
  refPriceEmpty: '输入模型名或关键词搜索参考价',
  refPriceSearchLabel: '搜索参考模型',
  refPriceSearchPlaceholder: '输入模型名关键词，如 DeepSeek V4.1 flash',
  refPriceSearch: '搜索',
  refPriceCandidates: '匹配到的参考模型',
  refPriceMatchedKeywords: '匹配关键词',
  refPriceRefresh: '刷新价格',
  refPriceApply: '填入通用单价',
  refPriceApplyModel: '填入所选模型',
  refPriceStale: '离线缓存',
  refPriceNoMatch: '未找到匹配的公开参考价，可直接在下方「估算单价」手动填写后保存',
  refPriceLoadError: '在线查询价格失败（可稍后重试或手动填写）',
  adoption: '综合采纳率', perAdoption: '每次采纳估算费用', samples: '已判定样本',
  variantTurns: '轮数',
  switchOn: '已开启',
  switchOff: '已关闭',
  errorPrefix: '⚠ 自动补全暂不可用：',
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
  preferencesSummary: 'View and clear preferences', preferencesSamples: 'typed samples',
  meanLength: 'Mean characters', shortRate: 'Short (≤12 chars)', questionRate: 'Ends in ?', punctuationRate: 'Final punctuation',
  lengthFeedback: 'By suggestion length · resolved / effective / fully rewritten',
  length_short: 'Short (≤12 chars)', length_medium: 'Medium (13–40 chars)', length_long: 'Long (>40 chars)',
  preferencesClearHint: 'Clearing preferences keeps quality stats. If enabled, learning continues from new samples.',
  preferencesClear: 'Clear writing preferences', preferencesConfirm: 'Click again to clear', preferencesCleared: 'Cleared',
  preferencesResetFailed: 'Could not confirm reset. Retry.', preferencesTemporary: 'Preferences are held in memory until restart.',
  preferencesUnreadable: 'Cannot read preferences. Learning and use paused. Clear the damaged data below.',
  preferencesWriteFailed: 'Could not save preferences. Changes may be lost on restart.',
  toggleOffTitle: 'Autocomplete: off (click to enable; each finished reply triggers one prediction, with up to 4 candidate models tried on failure; optionally also when opening a session)',
  toggleOnTitle: 'Autocomplete: on (grey text in the empty composer is the suggestion; each session keeps its own suggestion; Tab accepts, Esc dismisses; clearing the draft brings it back; it ends on send/next turn; click to turn off)',
  toggleBusySuffix: ' (predicting…)',
  settingsNav: 'Autocomplete',
  settingsTitle: 'Autocomplete',
  settingsGroup: 'Personalization',
  billingGroup: 'Pricing & limits', jumpNav: 'Jump to section', qualityNav: 'Quality', detailsTitle: 'Calls, usage and costs',
  settingsEnableLabel: 'Enable autocomplete',
  settingsEnableDesc: 'Global switch. Once enabled, the bubble pauses or resumes only this session. Paused turns remain available for future predictions. When on, each finished assistant reply triggers one prediction, with up to 4 candidate models tried on failure (predicting on session open is controlled separately below).',
  settingsEscLabel: 'Esc dismisses the suggestion',
  settingsEscDesc: 'On: pressing Esc while the ghost suggestion is visible immediately discards it for this round. Off: Esc is left alone; the suggestion only ends when this turn is sent or the toggle is turned off (closer to Codex).',
  settingsOpenLabel: 'Predict when opening a session',
  settingsOpenDesc: 'On: the first time a new or past session is opened (including after restarting DSH), its recent completed exchange(s) are read and predicted once; each session keeps its own suggestion. Off: predict only after each completed assistant reply.',
  settingsTurnsLabel: 'Context rounds',
  settingsTurnsDesc: 'How many recent completed rounds (your prompt + the assistant reply) are sent when predicting. More rounds can cost more without improving accuracy; choose 1–5, default 3. Recent exchanges share maxInputChars (default 3,600 characters). Short-term memory has a separate allowance (default 600). Strategy and configuration can change these limits.',
  turnUnit: '',
  settingsMemoryLabel: 'Short-term memory (earlier rounds in this session)',
  settingsMemoryDesc: 'On by default. Includes up to 6 earlier rounds from this session before the recent rounds, capped at 600 characters in total. Your own words take priority. Long passages keep the beginning and end. The summary is extracted locally without an extra model call, but adds input tokens to the prediction.',
  settingsNote: 'Settings are saved in this browser. Windows connected to the same host share prediction settings.',
  effectiveRate: 'Effective adoption',
  rewriteRate: 'Full rewrite rate',
  meanRetention: 'Mean retention',
  onTimeRate: 'Shown before typing',
  unknownQuality: 'Unmeasured',
  charCost: 'Cost per 1k retained chars',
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
  statsCost: 'Cost / 1,000 at general rates',
  displayRate: 'Display rate', perThousand: 'Calls / 1,000 shown',
  shown: 'Shown', tabs: 'Accepted by Tab', unseen: 'Unseen before send',
  displayDelay: 'Display time P50 / P95', displayCost: 'Est. cost / 1,000 shown',
  retained: 'Chars kept / 100 shown', coverage: 'Fully priced / total calls', partialCoverage: 'Partially priced calls', spend: 'Estimated cost',
  dailyActive: 'Today’s usage and saved limits',
  dailyDispatched: 'Calls sent',
  dailyEstimate: 'Estimated priced usage',
  dailyCoverage: 'Fully priced / total',
  noLimit: 'Unlimited',
  limitReached: 'Limit reached',
  incompletePricing: 'Missing usage or prices may understate the estimate.',
  dailyTemporary: 'In-memory statistics only. Restarting the host resets daily limits.',
  dailyUnavailable: 'Today’s usage or limits are unavailable.',
  fxRefresh: 'Refresh rate',
  fxPreview: 'Conversion rate for this draft',
  limits: 'Call limits', limitHint: '0 disables daily limits. Reported usage stops subsequent calls after the estimate reaches the budget. Overruns are possible. Resetting statistics resets limits.',
  timeout: 'Timeout (ms)', candidates: 'Candidates', dailyCalls: 'Calls/day', dailyBudget: 'Budget/day',
  fastLimit: 'Fast allows at most 6000 ms and one candidate. Choose Balanced to allow more time.',
  modelRate: 'Selected model rates', rateHint: 'Uses the same currency. Set all three to 0 for general rates.',
  saveLimits: 'Save limits',
  DAILY_CALL_LIMIT: 'Daily call limit reached. Adjust the limit in Settings or try tomorrow.',
  DAILY_BUDGET: 'Estimated daily budget reached. Adjust the budget in Settings or try tomorrow.',
  PRICE_REQUIRED: 'Set input and output prices to use the daily budget.',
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
  statsCostUnset: 'price unset',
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
  STATS_READ_FAILED: 'Could not read stats. Check file permissions and reload in Autocomplete settings. Predictions pause when daily limits apply.',
  STATS_WRITE_FAILED: 'Stats are in memory only. Check disk space and write permissions.',
  statsRequestError: 'Could not load stats. Check your DSH connection and try again.',
  statsResetError: 'Could not confirm the reset. Refresh to check your stats.',
  statsCorruptRecovered: 'The stats file was corrupt: it was backed up and statistics restarted.',
  statsCostHint: 'Estimates include only reported usage with a known price. Set prices under Pricing & Limits. A zero means unset.',
  modelGroup: 'Model & strategy',
  modelSelectLabel: 'Prediction model',
  modelSelectDesc: 'Auto follows the current session model. If its provider is unknown, Auto can choose from the catalog only with “Allow other providers”. You can also pin a model here. Changes take effect immediately.',
  modelAutoOption: 'Auto (follow current session model)',
  deepAuto: 'Auto (prefer medium)', strategy: 'Prediction strategy', fast: 'Fast', balanced: 'Balanced', deep: 'Deep',
  fastHint: 'Up to 1–2 turns, 1,600 characters and 6 seconds. No short memory. First candidate only.',
  balancedHint: 'Uses your current context, memory, timeout and fallback settings.',
  deepHint: 'Follow-ups use your turn limit, others up to 2. May cost more or take longer.',
  deepEffort: 'Auto prefers medium. Manual effort takes priority. Unsupported tiers fall back to the lowest available.',
  reasoningEffortLabel: 'Reasoning effort',
  reasoningEffortDesc: 'Effort used for predictions. Auto picks the cheapest supported tier; a chosen tier unsupported by the current model falls back to Auto.',
  reasoningEffortAuto: 'Auto (lowest cost)',
  reasoningEffortNone: 'None',
  reasoningEffortLow: 'Low',
  reasoningEffortMedium: 'Medium',
  reasoningEffortHigh: 'High',
  modelRefresh: 'Refresh',
  pricingLabel: 'Pricing',
  pricingUnit: '1M tokens',
  pricingDesc: 'General rates apply to cost estimates and the daily budget. Model rates take priority. Switching currency uses the current reference rate. Refreshing it leaves existing amounts unchanged.',
  pricingCurrency: 'Currency',
  pricingCurrencyUsd: 'US dollar',
  pricingCurrencyCny: 'Chinese yuan',
  currencyChanged: 'Currency changed in another window. Old monetary drafts cleared. Review the rates.',
  redactionUnknown: 'Redaction status unknown',
  saveCurrencyFirst: 'Save model rates and budget before switching. Save general rates after switching.',
  fxRateLabel: 'Exchange rate',
  fxUpdated: 'updated',
  fxStale: 'cached/offline',
  fxLoading: 'Fetching exchange rate…',
  fxLoadError: 'Could not fetch the exchange rate; prices cannot be converted',
  pricingInput: 'Input',
  pricingOutput: 'Output',
  pricingCacheRead: 'Cache read',
  pricingSave: 'Save pricing',
  configTemporary: 'Applied for this session only',
  syncError: 'Settings not synced. Retry',
  disablePending: 'Predictions stopped in this window. The host has not confirmed the change. Other windows may still request predictions.',
  policy: 'Fallback scope', strict: 'First model only', same: 'Same provider', any: 'Allow other providers',
  configSaved: 'Saved and applied',
  CONFIG_WRITE_FAILED: 'Settings were not saved. Check disk space and write permissions, then retry.',
  CONFIG_READ_FAILED: 'Could not read settings. Predictions are paused. Check file permissions and reload in Autocomplete settings.',
  CONFIG_RECOVERY_FAILED: 'Could not safely back up or reset settings. Try reloading or check file permissions.',
  CONFIG_CONFLICT: 'Another window changed these settings. Your edits are still here. Save or select again to confirm an overwrite.',
  retryStorage: 'Reload settings and stats',
  backupReset: 'Back up damaged settings and restore defaults',
  confirmBackupReset: 'Confirm backup and reset to defaults?',
  recoveryError: 'Could not confirm recovery. Check your DSH connection and reload.',
  configLoadError: 'Could not load model and pricing settings.',
  retryConfig: 'Retry loading settings',
  configInvalid: 'Invalid settings. Check your rates and call limits.',
  configSaveError: 'Could not confirm the change. Check your DSH connection and try again.',
  memoryOn: 'memory on',
  memoryOff: 'memory off',
  statusEnabled: 'Enabled', statusPaused: 'Paused',
  statusOnTitle: 'Enabled: click to pause predictions for this session',
  statusOffTitle: 'Paused: click to resume predictions',
  pauseFailed: 'Session change unconfirmed. Retry.', actualModel: 'Prediction model',
  redactSecretsLabel: 'Redact secrets before sending',
  redactSecretsDesc: 'When on, common API keys and tokens in the conversation are replaced with [REDACTED] locally before the transcript is sent to the helper model (default on).',
  refPriceTitle: 'Reference prices (online)',
  refPriceHint: 'Fetched from OpenRouter public model pricing (USD per 1M tokens, reference only; provider bills apply). Fuzzy matching tolerates routing prefixes and date suffixes. Type a keyword, pick a candidate, then "Fill" only writes to the inputs below so you can edit before saving.',
  refPriceSource: 'Source: OpenRouter',
  refPriceLoading: 'Searching…',
  refPriceEmpty: 'Search a model name or keyword for reference prices',
  refPriceSearchLabel: 'Search reference models',
  refPriceSearchPlaceholder: 'Type a model keyword, e.g. DeepSeek V4.1 flash',
  refPriceSearch: 'Search',
  refPriceCandidates: 'Matching reference models',
  refPriceMatchedKeywords: 'Matched keywords',
  refPriceRefresh: 'Refresh prices',
  refPriceApply: 'Fill general rates',
  refPriceApplyModel: 'Fill model rate',
  refPriceStale: 'cached/offline',
  refPriceNoMatch: 'No matching public price found — enter prices manually below and save',
  refPriceLoadError: 'Could not fetch online prices (retry or enter prices manually)',
  adoption: 'Adoption rate', perAdoption: 'Estimated cost per adoption', samples: 'Resolved samples',
  variantTurns: 'rounds',
  switchOn: 'On',
  switchOff: 'Off',
  errorPrefix: '⚠ Autocomplete unavailable: ',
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
`

// Critical layout and switch visuals are inline so the switches stay
// visible even if a stylesheet rule or pseudo-element is not applied.
// Only theme tokens are used for colors, each with a plain fallback.
const SETTINGS_STYLE = {
  page: { display: 'flex', flexDirection: 'column', gap: '20px', width: '100%', minWidth: 0, padding: '8px 0', color: 'var(--dsw-alias-label-primary, inherit)' },
  title: { margin: '0 0 -4px', fontSize: '18px', lineHeight: '28px', fontWeight: 500 },
  group: { display: 'flex', flexDirection: 'column', gap: '10px', minWidth: 0 },
  groupTitle: { margin: 0, fontSize: '13px', lineHeight: '22px', fontWeight: 500, color: 'var(--dsw-alias-label-primary, inherit)' },
  card: {
    minWidth: 0, padding: '0 16px',
    border: '0.5px solid var(--dsw-alias-settings-card-stroke, var(--dsw-alias-border-l2, rgba(128,128,128,.32)))',
    borderRadius: 'var(--dsw-radius-xl, 12px)',
    background: 'var(--dsw-alias-settings-card-fill, transparent)',
  },
  row: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '24px', padding: '14px 0' },
  rowText: { display: 'flex', flexDirection: 'column', gap: '3px', minWidth: 0, flex: '1 1 auto' },
  rowTitle: { fontSize: '13px', lineHeight: '20px', fontWeight: 500, color: 'var(--dsw-alias-label-primary, inherit)' },
  rowDesc: { fontSize: '12px', lineHeight: '18px', color: 'var(--dsw-alias-label-secondary, inherit)' },
  note: { margin: 0, fontSize: '12px', lineHeight: '18px', color: 'var(--dsw-alias-label-secondary, inherit)' },
  switch: {
    display: 'inline-flex', alignItems: 'center', gap: '8px', flex: 'none', margin: 0, padding: '4px 2px',
    border: 0, background: 'transparent', color: 'var(--dsw-alias-label-secondary, inherit)',
    font: 'inherit', fontSize: '12px', lineHeight: '16px', cursor: 'pointer',
  },
  track: { position: 'relative', display: 'inline-block', flex: 'none', width: '42px', height: '24px', borderRadius: '999px', transition: 'background-color .15s ease' },
  thumb: { position: 'absolute', top: '3px', left: '3px', width: '18px', height: '18px', borderRadius: '50%', boxShadow: '0 1px 2px rgba(0,0,0,.3)', transition: 'transform .15s ease, background-color .15s ease' },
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
    transition: 'background-color .12s ease, color .12s ease',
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
  owner.refresh = () => {
    if (!es || !active() || isHidden()) return
    clear()
    if (!connectSse()) void tick()
  }
  const onVisibility = () => {
    if (!active()) return
    if (isHidden()) {
      owner.pause()
      interrupted()
      clear()
    } else {
      if (timer) { clearTimeout(timer); timer = null }
      startTransport()
    }
  }
  if (typeof document !== 'undefined' && typeof document.addEventListener === 'function') {
    document.addEventListener('visibilitychange', onVisibility)
  }
  startTransport()
  return () => {
    if (typeof document !== 'undefined' && typeof document.removeEventListener === 'function') {
      document.removeEventListener('visibilitychange', onVisibility)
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

// client/billing.js
const { renderDailyUsage } = (() => {
// Keep counts, limits and currency together even while the form has unsaved edits.
function renderDailyUsage(h, t, stats, error, note) {
  const wrap = (...children) => h('div', {
    className: 'dsh-ca-daily', style: { paddingBottom: 14, overflowWrap: 'anywhere' },
  }, ...children)
  if (error || stats?.storage?.readError || stats?.dailyLimits === null) {
    return wrap(h('span', { style: note }, t('dailyUnavailable')))
  }
  if (!stats?.today || !stats.dailyLimits) return null
  const { dispatched, pricedCalls, partialPricedCalls, date } = stats.today
  const { calls, budget, spend } = stats.dailyLimits
  // Keep sub-cent charges legible without rounding them to zero.
  const money = value => stats.currency + value.toLocaleString('en-US', {
    useGrouping: false, minimumFractionDigits: 2, maximumFractionDigits: 12,
  })
  const metric = (key, value, limit, reached) => h('div', {
    className: 'dsh-ca-' + key, style: { minWidth: 0 },
  },
    h('div', { style: note }, t(key)),
    h('div', { style: { fontVariantNumeric: 'tabular-nums', fontSize: 14, fontWeight: 600 } },
      value, ' / ', limit,
      reached && h('span', { style: { fontSize: 12, marginLeft: 6, color: 'var(--dsw-alias-state-error-primary,#bf5227)' } }, t('limitReached'))))
  return wrap(
    h('div', { style: { ...note, marginBottom: 6 } }, t('dailyActive'), ' · ', date),
    h('div', { style: {
      display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(min(100%,145px),1fr))', gap: 12,
      padding: '10px 12px', borderRadius: 8, background: 'var(--dsw-alias-bg-layer-2,rgba(128,128,128,.08))',
    } },
    metric('dailyDispatched', dispatched, calls || t('noLimit'), calls > 0 && dispatched >= calls),
    metric('dailyEstimate', spend > 0 ? money(spend) : '—', budget ? money(budget) : t('noLimit'), budget > 0 && spend >= budget),
    metric('dailyCoverage', pricedCalls, dispatched, false)),
    pricedCalls < dispatched && h('div', { style: note },
      partialPricedCalls > 0 && t('partialCoverage') + ' ' + partialPricedCalls + ' · ', t('incompletePricing')),
    stats.persistent === false && h('div', { style: note }, t('dailyTemporary')),
  )
}
return { renderDailyUsage }
})()

// client/stats.js
const { renderStats } = (() => {
function renderStats({
  React, t, ui, liveStats, statsError, SETTINGS_STYLE, VARIANT_KEY_RE, setStatsScope, onReset,
}) {
  const h = React.createElement
  // ---- prediction quality panel (today + per-variant breakdown) ----
  const pct = (rate) => (typeof rate === 'number' && Number.isFinite(rate) ? (rate * 100).toFixed(1) + '%' : '—')
  const fmtMs = (value) => (typeof value === 'number' && Number.isFinite(value) ? Math.round(value) + ' ms' : '—')
  const formatVariant = (key) => {
    const m = VARIANT_KEY_RE.exec(String(key || ''))
    if (!m) return String(key || '')
    return t(m[4] || 'balanced') + ' · ' + t('variantTurns') + ' ' + m[1] + ' · ' + (m[2] === 'on' ? t('memoryOn') : t('memoryOff')) + ' · ' + m[3]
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
  const costText = (() => {
    if (!activeBucket) return '—'
    if (!liveStats.pricing || !liveStats.pricing.configured) return t('statsCostUnset')
    const v = activeBucket.costPer1000
    if (typeof v !== 'number' || !Number.isFinite(v)) return '—'
    return String(liveStats.currency || '') + (v > 0 && v < 0.01 ? v.toFixed(6) : v.toFixed(4))
  })()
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
    const charCost = row => row.costPer1000Chars == null ? '—' : liveStats.currency + row.costPer1000Chars
    const tableRow = (key, tag, cells) => h('tr', { key }, ...cells.map((value, i) =>
      h(tag, { key: i, style: { textAlign: i ? 'right' : 'left', padding: '4px 8px', whiteSpace: 'nowrap' } }, value)))
    statsContent = h(React.Fragment, null,
      q && h(React.Fragment, null,
        h('div', { className: 'dsh-ca-stats-grid', style: { display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(145px,1fr))', gap: 8 } },
          ...qualityValues(q).map((value, i) => statCell(rates[i], t(rates[i]), value)),
          statCell('unknownQuality', t('unknownQuality'), String(q.unmeasured)),
          statCell('charCost', t('charCost'), charCost(q))),
        h('p', { style: mutedText }, t('qualityNote')),
        h('div', null, t('reasonTitle') + ' · ' + q.classified + ' / ' + q.predictions),
        h('p', { style: mutedText }, ['local', 'model', 'filtered', 'empty', 'truncated'].map((key, i) =>
          t('reasonNames').split('|')[i] + ' ' + q.reasons[key] + ' (' + pct(q.predictions ? q.reasons[key] / q.predictions : null) + ')').join(' · ')),
        liveStats.models?.length > 0 && h('details', { style: { marginBottom: 12 } },
          h('summary', { style: { cursor: 'pointer' } }, t('modelTitle')),
          liveStats.models.some(m => /^#[a-f0-9]{8}$/.test(m.label)) && h('p', { style: mutedText }, t('modelAliasHint')),
          liveStats.modelsAtCapacity && h('p', { style: mutedText }, t('modelLimitHint')),
          h('div', { style: { overflowX: 'auto', fontSize: 12 } },
            h('table', null,
              h('thead', null, tableRow('head', 'th', ['modelTitle', 'callCount', ...rates, 'statsLatency', 'charCost'].map(k => t(k)))),
              h('tbody', null, ...liveStats.models.map(m => tableRow(m.key, 'td', [
                m.label, m.dispatched, ...qualityValues(m.quality), fmtMs(m.avgLatencyMs), charCost(m.quality),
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
          statCell('perAdoption', t('perAdoption'), activeBucket.costPerAdoption == null ? '—' : liveStats.currency + activeBucket.costPerAdoption),
          statCell('unchanged', t('statsUnchanged'), pct(activeBucket.unchangedRate)),
          statCell('edited', t('statsEdited'), pct(activeBucket.editedRate)),
          statCell('ignored', t('statsIgnored'), pct(activeBucket.ignoredRate)),
          statCell('latency', t('statsLatency'), fmtMs(activeBucket.avgLatencyMs)),
          statCell('saved', t('statsSaved'), (activeBucket.savedChars || 0) + t('statsSavedUnit')),
          statCell('cost', t('statsCost'), costText),
          statCell('displayRate', t('displayRate'), pct(activeBucket.displayRate)),
          statCell('perThousand', t('perThousand'), String(activeBucket.callsPer1000Shown ?? '—')),
          statCell('shown', t('shown'), String(activeBucket.shown || 0)),
          statCell('tabs', t('tabs'), String(activeBucket.tabs || 0)),
          statCell('unseen', t('unseen'), String(activeBucket.unseen || 0)),
          statCell('retained', t('retained'), activeBucket.shown ? (100 * activeBucket.displaySaved / activeBucket.shown).toFixed(1) : '—'),
          statCell('delay', t('displayDelay'), fmtMs(activeBucket.displayP50) + ' / ' + fmtMs(activeBucket.displayP95)),
          statCell('coverage', t('coverage'), (activeBucket.pricedCalls || 0) + ' / ' + (activeBucket.dispatched || 0)),
          statCell('partialCoverage', t('partialCoverage'), String(activeBucket.partialPricedCalls ?? '—')),
          statCell('spend', t('spend'), activeBucket.spend == null ? '—' : liveStats.currency + activeBucket.spend),
          statCell('displayCost', t('displayCost'), activeBucket.costPer1000Shown == null ? '—' : liveStats.currency + activeBucket.costPer1000Shown),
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
            t('perAdoption') + ' ' + (v.costPerAdoption == null ? '—' : liveStats.currency + v.costPerAdoption) + ' · ' +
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
        h('span', { style: { ...mutedText, fontSize: '11px', lineHeight: '16px', flex: '1 1 240px', minWidth: 0 } }, t('statsCostHint')),
        !liveStats?.storage?.readError && h('button', {
          type: 'button', className: 'dsh-ca-stats-reset',
          'data-armed': ui.resetArmed ? '1' : undefined,
          title: t('statsResetTitle'),
          onClick: onReset,
          style: { flex: 'none', padding: '4px 10px', border: '0.5px solid var(--dsw-alias-border-l2, rgba(128,128,128,.32))', borderRadius: '8px', background: 'transparent', color: 'var(--dsw-alias-label-secondary, inherit)', font: 'inherit', fontSize: '12px', lineHeight: '18px', cursor: 'pointer' },
        }, ui.resetArmed ? t('statsResetConfirm') : t('statsReset')),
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
    style: { ...SETTINGS_STYLE.segments, padding: '2px' },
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
    h('div', { style: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '12px' } },
      h('h3', { className: 'dsh-ca-group-title', style: SETTINGS_STYLE.groupTitle }, ui.scope === 'totals' ? t('statsTitleTotals') : t('statsTitle')),
      scopeControl,
    ),
    h('div', { className: 'dsh-ca-card dsh-ca-stats-card', style: SETTINGS_STYLE.card }, statsContent),
    ...(statsNotes.length ? [h('p', { key: 'stats-notes', className: 'dsh-ca-note', style: { ...SETTINGS_STYLE.note, color: 'var(--dsw-alias-state-error-primary, #c0392b)' } }, statsNotes.join(' · '))] : []),
    h('p', { className: 'dsh-ca-note', style: SETTINGS_STYLE.note }, t('statsHint')),
  )
}
return { renderStats }
})()


/**
 * Client half of dsh-autocomplete-desktop.
 *
 * 1. conversation.input.left: a toolbar toggle button (persisted in
 *    localStorage, default OFF). While ON it polls the Host half for the
 *    current session's suggestion (the GET also refreshes presence).
 * 2. conversation.input.placeholder: while a ready suggestion exists for a
 *    session, a chain entry bound to that session renders the suggestion as
 *    ghost text in the empty built-in composer. The entry is registered only
 *    while a suggestion exists, so with no suggestion the built-in prompt
 *    still shows.
 * 3. Tab accepts the visible suggestion through the public inputActions
 *    insertText or setDraft (editable draft, never auto-sent). Accepting does not destroy
 *    the suggestion: it stays alive for this round, so clearing the draft
 *    before sending brings the ghost back. Esc explicitly dismisses it; a new
 *    turn/start (or turning the toggle off) ends it too.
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
    function clearSessionPreview(sid) {
      updateSuggestion(sid, null)
      updateIssue(sid, null)
      setGenerating(sid, false)
      mutedIssues.delete(sid)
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
      if (active) clearSessionPreview(sid)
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
      clearSessionPreview(sid)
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
          // A failed save may still force privacy for this run. Fence
          // delayed snapshots even though the settings write was rejected.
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
      if (payload.paused === pausedSessions.has(sid)) return
      if (payload.paused) pausedSessions.add(sid)
      else pausedSessions.delete(sid)
      if (payload.paused) updateSuggestion(sid, null)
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
    const pollOwners = new Map()
    const dismissed = new Map() // latest rejected suggestion id for each session
    const enabledListeners = new Set()
    const sugListeners = new Set()
    const prefsListeners = new Set()
    const statsListeners = new Set()
    const statsUiListeners = new Set()
    const configUiListeners = new Set()
    let statsSnapshot = { data: null, error: '' }
    let statsUi = { scope: 'today', resetArmed: false }
    let configUi = {
      loaded: false, fallback: 'strict', syncFailed: false, disablePending: false,
      models: [],
      provider: 'auto',
      model: 'auto',
      reasoningEffort: 'auto',
      reasoningEfforts: REASONING_EFFORTS,
      currency: '¥',
      redactSecrets: true,
      refQuery: '', refQueryCustom: false, refAutoRoute: '', refCandidates: [], refSelectedId: '',
      refKeywords: [], refSearching: false, refLoading: false, refFetchedAt: 0, refStale: false, refError: '',
      fxRate: 0, fxSource: '', fxFetchedAt: 0, fxStale: false, fxError: '', fxLoading: false,
      priceInputPerM: '0',
      priceOutputPerM: '0',
      priceCacheReadPerM: '0',
      saving: false,
      savedMessage: '',
      error: '',
    }
    let resetArmTimer = null
    let configSavedTimer = null
    let statsTag = ''
    let configTag = ''
    let statsRequest = 0
    let configRequest = 0
    let modelsRequest = 0
    const suggestions = new Map()      // sessionId -> { id, epoch, text, expiresAt }
    const generatingSessions = new Set() // sessionIds currently generating on Host
    const issues = new Map()           // sessionId -> { id, epoch, message }
    const mutedIssues = new Map()      // sessionId -> dismissed error ID, or safe message for older hosts
    const ghostRegistrations = new Map() // sessionId -> { epoch, dispose } from ctx.slots.register
    const ghostDom = new Map()         // sessionId -> { root, actions }
    const runtime = { ctx: null, t: null }
    let ghostActive = false            // conversation.input.placeholder declaration currently alive
    let ghostEpoch = 0                 // increments per declaration lifetime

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

    function limitsView(c) {
      return {
        timeoutMs: String(c.timeoutMs ?? 25000), maxCandidates: String(c.maxCandidates ?? 4),
        dailyCalls: String(c.dailyCalls ?? 0), dailyBudget: String(c.dailyBudget ?? 0),
      }
    }
    function ratesView(c) {
      const rates = c.rates?.[JSON.stringify([c.provider, c.model])] || [0, 0, 0]
      return { rateInput: String(rates[0]), rateOutput: String(rates[1]), rateCache: String(rates[2]) }
    }
    // JSON responses allocate fresh arrays and objects on every poll. Compare
    // the complete view, including storage warnings and local-day changes.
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
    // Keep a draft's original revision across background refreshes. Model
    // prices belong to a specific route even if another window switches it.
    const drafts = new Map()
    const draftKey = (key, c) => key.startsWith('rate')
      ? JSON.stringify([key, c.provider, c.model]) : key
    let configBase = {}
    let savedCurrency = null
    let savedFields = {}
    let draftRate = 0
    const moneyField = key => key.startsWith('rate') || key.startsWith('price') || key === 'dailyBudget' || key === 'currency'
    function convertPreview(view, symbol, rate) {
      const factor = symbol === '¥' ? rate : 1 / rate
      for (const key of FX_PRICE_KEYS) {
        if (Number(view[key]) > 0) view[key] = formatConvertedPrice(Number(view[key]) * factor)
      }
      view.currency = symbol
    }
    function savedView(symbol) {
      const view = { ...savedFields }
      if (symbol !== savedCurrency) convertPreview(view, symbol, draftRate)
      return view
    }
    const validNumber = value => Boolean(value?.trim()) && Number.isFinite(Number(value)) && Number(value) >= 0
    const sameNumber = (value, saved) => validNumber(value) && Number(value) === Number(saved)
    const blocksConversion = id => id.startsWith('["rate') || id === 'dailyBudget'
    function editField(key, value, symbol = configUi.currency) {
      const id = draftKey(key, configUi)
      // Compare against the last host snapshot, in the unit shown by the
      // preview. Empty text is a real draft even if the saved amount is 0.
      if (key === 'currency' ? value === savedCurrency : sameNumber(value, savedView(symbol)[key])) {
        drafts.delete(id)
      } else {
        drafts.set(id, { value, base: drafts.get(id)?.base ?? configBase })
      }
      const unblocked = configUi.error === 'saveCurrencyFirst' && ![...drafts.keys()].some(blocksConversion)
      patchConfigUi({ [key]: value, ...(unblocked ? { error: '' } : {}) })
    }
    function syncConfig(j) {
      configTag = ''
      const c = j.config
      configBase = Number.isSafeInteger(j.configRevision) && typeof j.settingsEpoch === 'string'
        ? { baseRevision: j.configRevision, baseEpoch: j.settingsEpoch } : {}
      savedFields = {
        ...limitsView(c), ...ratesView(c), currency: c.currency === '¥' ? '¥' : '$',
        priceInputPerM: String(c.priceInputPerM ?? 0),
        priceOutputPerM: String(c.priceOutputPerM ?? 0),
        priceCacheReadPerM: String(c.priceCacheReadPerM ?? 0),
      }
      if (savedCurrency && savedCurrency !== savedFields.currency) {
        // A remote switch invalidates numeric drafts expressed in the old unit.
        let discarded = false
        for (const id of drafts.keys()) {
          if (moneyField(id) || id.startsWith('["rate')) discarded = drafts.delete(id) || discarded
        }
        if (discarded) patchConfigUi({ error: 'currencyChanged' })
      }
      savedCurrency = savedFields.currency
      const view = savedView(drafts.get('currency')?.value ?? savedCurrency)
      for (const key of Object.keys(view)) {
        const id = draftKey(key, c)
        const draft = drafts.get(id)
        if (!draft) continue
        if (!j.readError && sameNumber(draft.value, view[key])) drafts.delete(id)
        else view[key] = draft.value
      }
      const reasoningEfforts = Array.isArray(j.reasoningEfforts) && j.reasoningEfforts.length
        ? j.reasoningEfforts : configUi.reasoningEfforts
      patchConfigUi({
        ...(!j.readError ? { confirmReset: null } : {}),
        ...view, readError: Boolean(j.readError), loaded: !j.readError,
        provider: c.provider || 'auto', model: c.model || 'auto', fallback: c.fallback || 'strict',
        strategy: ['fast', 'deep'].includes(c.strategy) ? c.strategy : 'balanced',
        reasoningEfforts,
        reasoningEffort: reasoningEfforts.includes(c.reasoningEffort) ? c.reasoningEffort : 'auto',
        redactSecrets: c.redactSecrets !== false,
        personalization: c.personalization === true, preferences: j.preferences ?? null,
      })
    }
    // Older hosts return full snapshots without ETags. Only validate a
    // successful view still held in this renderer; retry errors in full.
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
        if (configUi.error !== 'currencyChanged' && (!background || configUi.error === 'configLoadError')) {
          patchConfigUi({ error: j.lastSaveError ? 'CONFIG_WRITE_FAILED' : '' })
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
    const FX_PRICE_KEYS = ['priceInputPerM', 'priceOutputPerM', 'priceCacheReadPerM', 'rateInput', 'rateOutput', 'rateCache', 'dailyBudget']
    let fxRequest = 0
    let fxPromise = null
    function loadFxRate(refresh = false) {
      if (fxPromise) return fxPromise
      const request = ++fxRequest
      patchConfigUi({ fxLoading: true })
      const run = (async () => {
        try {
          const res = await fetch(API + '/fx' + (refresh ? '?refresh=1' : ''), { cache: 'no-store' })
          const j = await res.json().catch(() => null)
          if (request !== fxRequest) return 0
          const rate = Number(j?.rate)
          if (!res.ok || !j?.ok || !(rate > 0)) {
            patchConfigUi({ fxLoading: false, fxError: 'fxLoadError', ...(configUi.fxRate > 0 ? { fxStale: true } : {}) })
            return 0
          }
          patchConfigUi({
            fxRate: rate, fxSource: String(j.source || ''), fxFetchedAt: Number(j.fetchedAt) || 0,
            fxStale: Boolean(j.stale || j.error), fxError: '', fxLoading: false,
          })
          return rate
        } catch {
          if (request === fxRequest) {
            patchConfigUi({ fxLoading: false, fxError: 'fxLoadError', ...(configUi.fxRate > 0 ? { fxStale: true } : {}) })
          }
          return 0
        }
      })()
      fxPromise = run
      run.finally(() => { if (fxPromise === run) fxPromise = null })
      return run
    }
    function formatConvertedPrice(value) {
      return String(Number(value.toPrecision(8)))
    }
    function selectCurrency(symbol) {
      const from = configUi.currency === '¥' ? '¥' : '$'
      if (symbol === from || (symbol !== '$' && symbol !== '¥')) return
      if ([...drafts.keys()].some(blocksConversion)) {
        patchConfigUi({ error: 'saveCurrencyFirst' })
        return
      }
      const rate = (drafts.has('currency') && draftRate) || configUi.fxRate
      if (!(rate > 0)) { void loadFxRate(false); return }
      draftRate = rate
      const preview = { ...configUi }
      convertPreview(preview, symbol, rate)
      const baseline = savedView(symbol)
      for (const key of FX_PRICE_KEYS) {
        if (key.startsWith('price') && drafts.has(key)) editField(key, preview[key], symbol)
        else preview[key] = baseline[key]
      }
      editField('currency', symbol)
      patchConfigUi({ ...Object.fromEntries(FX_PRICE_KEYS.map(key => [key, preview[key]])), error: '' })
    }
    const REF_SEARCH_DEBOUNCE_MS = 180
    let refRequest = 0
    let refSearchRequest = 0
    let refSearchTimer = null
    let refInflight = null
    function cancelReferenceSearchTimer() {
      if (refSearchTimer) { clearTimeout(refSearchTimer); refSearchTimer = null }
    }
    function scheduleReferenceSearch(query, provider) {
      cancelReferenceSearchTimer()
      const q = String(query ?? '').trim()
      if (!q) { void searchReferencePrices('', provider); return }
      refSearchTimer = setTimeout(() => {
        refSearchTimer = null
        void searchReferencePrices(query, provider)
      }, REF_SEARCH_DEBOUNCE_MS)
    }
    async function loadReferencePrices(refresh = false) {
      const request = ++refRequest
      patchConfigUi({ refLoading: true })
      try {
        const res = await fetch(API + '/prices' + (refresh ? '?refresh=1' : ''), { cache: 'no-store' })
        const j = await res.json().catch(() => null)
        if (request !== refRequest) return
        if (!res.ok || !j?.ok) {
          patchConfigUi({ refError: 'refPriceLoadError', refLoading: false })
          return
        }
        patchConfigUi({
          refFetchedAt: Number(j.fetchedAt) || 0,
          refStale: Boolean(j.stale || j.error), refError: '', refLoading: false,
        })
      } catch {
        if (request === refRequest) patchConfigUi({ refError: 'refPriceLoadError', refLoading: false })
      }
    }
    async function searchReferencePrices(query, provider, options = {}) {
      const q = String(query ?? '').trim()
      if (!q) {
        refSearchRequest += 1
        refInflight = null
        patchConfigUi({ refCandidates: [], refSelectedId: '', refKeywords: [], refSearching: false, refError: '' })
        return
      }
      const key = String(provider || 'auto') + '\u0000' + q
      if (!options.force && refInflight && refInflight.key === key && refInflight.request === refSearchRequest) return
      const request = ++refSearchRequest
      refInflight = { key, request }
      patchConfigUi({ refSearching: true })
      try {
        const url = API + '/prices/match?q=' + encodeURIComponent(q) + '&provider=' + encodeURIComponent(provider || 'auto')
        const res = await fetch(url, { cache: 'no-store' })
        const j = await res.json().catch(() => null)
        if (request !== refSearchRequest) return
        if (!res.ok || !j?.ok || !Array.isArray(j.candidates)) {
          patchConfigUi({ refSearching: false, refCandidates: [], refSelectedId: '', refKeywords: [], refError: 'refPriceLoadError' })
          return
        }
        const candidates = j.candidates
        const selected = candidates.some(c => c && c.id === configUi.refSelectedId) ? configUi.refSelectedId : (candidates[0]?.id || '')
        patchConfigUi({
          refSearching: false, refCandidates: candidates, refSelectedId: selected,
          refKeywords: Array.isArray(j.keywords) ? j.keywords : [],
          refFetchedAt: Number(j.fetchedAt) || configUi.refFetchedAt,
          refStale: Boolean(j.stale || j.error), refError: '',
        })
      } catch {
        if (request === refSearchRequest) {
          patchConfigUi({ refSearching: false, refCandidates: [], refSelectedId: '', refKeywords: [], refError: 'refPriceLoadError' })
        }
      } finally {
        if (refInflight && refInflight.request === request) refInflight = null
      }
    }
    async function refreshReferencePrices() {
      cancelReferenceSearchTimer()
      await loadReferencePrices(true)
      if (configUi.refQuery.trim()) await searchReferencePrices(configUi.refQuery, configUi.provider, { force: true })
    }
    // Follow the configured prediction route with a fuzzy search until the
    // user types their own keyword; then leave their query alone.
    function syncReferenceSearch() {
      const provider = configUi.provider, model = configUi.model
      const explicit = provider && model && provider !== 'auto' && model !== 'auto'
      if (!explicit) {
        if (configUi.refQueryCustom) return
        if (configUi.refQuery || configUi.refAutoRoute) {
          cancelReferenceSearchTimer()
          refSearchRequest += 1
          refInflight = null
          patchConfigUi({ refQuery: '', refAutoRoute: '', refCandidates: [], refSelectedId: '', refKeywords: [], refSearching: false })
        }
        return
      }
      const route = provider + '/' + model
      if (configUi.refQueryCustom || route === configUi.refAutoRoute) return
      cancelReferenceSearchTimer()
      patchConfigUi({ refQuery: route, refAutoRoute: route, refSelectedId: '' })
      void searchReferencePrices(route, provider)
    }
    async function saveRuntimeConfig(fields) {
      if (!configUi.loaded || configUi.saving || configUi.recovering) return
      const submitted = new Map()
      const patch = {}
      let base = configBase
      for (const [key, value] of Object.entries(fields)) {
        if (['provider', 'model', 'fallback', 'redactSecrets', 'personalization', 'strategy', 'reasoningEffort'].includes(key)) { patch[key] = value; continue }
        const keys = key === 'modelRate' ? ['rateInput', 'rateOutput', 'rateCache'] : [key]
        for (const field of keys) {
          const id = draftKey(field, configUi)
          const draft = drafts.get(id)
          if (!draft) continue
          submitted.set(id, draft)
          patch[key] = value
          if (draft.base.baseEpoch !== configBase.baseEpoch || draft.base.baseRevision < base.baseRevision) base = draft.base
        }
      }
      if (patch.currency && patch.currency !== savedCurrency) patch.usdCny = draftRate
      if (!Object.keys(patch).length) return
      clearConfigSavedTimer()
      configRequest++ // a read begun before the save cannot roll back this response
      patchConfigUi({ saving: true, savedMessage: '', error: '', editingPreferences: patch.personalization !== undefined })
      try {
        const res = await fetch(API + '/config', {
          method: 'POST', headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ ...patch, ...base }),
        })
        const j = await res.json().catch(() => null)
        if (res.status === 409 && j?.error === 'CONFIG_CONFLICT' && j.config) {
          const changedUnit = savedCurrency !== j.config.currency
          syncConfig(j)
          if (changedUnit && configUi.error === 'currencyChanged') {
            patchConfigUi({ saving: false })
            return
          }
          // A second, explicit save confirms the overwrite of this group only.
          for (const id of submitted.keys()) {
            const draft = drafts.get(id)
            if (draft) draft.base = configBase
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
        if (patch.provider !== undefined || patch.model !== undefined) syncReferenceSearch()
        for (const id of submitted.keys()) {
          const newer = drafts.get(id)
          if (newer) newer.base = configBase
        }
        const tr = runtime.t
        patchConfigUi({
          saving: false,
          savedMessage: tr ? tr(j.persisted === false ? 'configTemporary' : 'configSaved') : 'Saved',
          error: '',
        })
        if (patch.personalization !== undefined || patch.strategy !== undefined || patch.provider !== undefined || patch.model !== undefined || patch.fallback !== undefined || patch.reasoningEffort !== undefined) {
          receiveSettings(j)
          refreshStreams()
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

    let preferenceResetTimer
    async function resetPreferences() {
      if (configUi.saving || configUi.recovering) return
      clearTimeout(preferenceResetTimer)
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
        refreshStreams()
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
    function setGenerating(sid, busy) {
      if (!sid) return
      const had = generatingSessions.has(sid)
      if (Boolean(busy) === had) return
      if (busy) generatingSessions.add(sid)
      else generatingSessions.delete(sid)
      notifySug()
    }

    // Local changes are immediate. Only explicit clicks issue a state patch.
    // Replicated storage events and Host snapshots never echo a change back.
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
      if (invalidate) clearLocalSuggestions()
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

    function warn(message) { try { console.warn('[composer-autocomplete]', message) } catch { /* ignore */ } }

    function receiveSettings(data) {
      if (!data?.ok || !data.settingsReady || !Number.isInteger(data.settingsRevision) ||
          typeof data.settingsEpoch !== 'string' || typeof data.enabled !== 'boolean') return false
      if (data.settingsEpoch !== settingsEpoch) {
        // A restarted Host may reuse both revision numbers and suggestion ids.
        settingsGeneration += 1
        pausedSessions.clear()
        privacy.clear()
        privacyErrors.clear()
        settingsEpoch = data.settingsEpoch
        settingsRevision = -1
        clearLocalSuggestions()
      }
      if (data.settingsRevision < settingsRevision) return false
      // A global disable clears per-session pauses on the Host.
      if (!data.enabled) pausedSessions.clear()
      const matches = () => enabled === data.enabled && prefs.openSession === data.predictOnOpen &&
        prefs.contextTurns === normalizeTurns(data.contextTurns) && prefs.memory === data.memory
      if (data.settingsRevision === settingsRevision) {
        // A storage event may already have announced a change whose PATCH
        // has not made it to the Host yet. Never roll the UI back on a tie.
        return matches()
      }
      settingsRevision = data.settingsRevision
      // A new revision can acknowledge a different field. Keep unconfirmed
      // choices and never offer a suggestion generated with stale preferences.
      const value = key => pendingSettings.get(key)?.body[key] ?? data[key]
      installSettings(value('enabled'), {
        ...prefs, openSession: value('predictOnOpen'), contextTurns: normalizeTurns(value('contextTurns')), memory: value('memory'),
      })
      return matches()
    }

    // Serialize clicks so even rapid off/on/off edits reach the Host in order.
    // The generation also fences late responses after a cross-window change.
    const refreshStreams = () => {
      for (const owner of pollOwners.values()) owner.refresh?.()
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
      // Explicit choices are single-field patches. A newer choice for the
      // same field cancels both queued work and timers for the old one.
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
    // is alive (ghostActive, managed via ctx.slots.inject below); when the
    // declaration collapses and returns, still-needed sessions are registered
    // again instead of keeping stale no-op disposers.
    function syncGhosts() {
      const wanted = new Set([...suggestions.keys(), ...issues.keys()])
      for (const sid of [...ghostRegistrations.keys()]) {
        if (!wanted.has(sid)) disposeGhost(sid)
      }
      const ctx = runtime.ctx
      if (!ctx || !ghostActive) return
      for (const sid of wanted) {
        if (ghostRegistrations.has(sid)) continue
        // A pure selector bound to this exact session: other sessions keep the
        // built-in placeholder. The entry is registered only while needed.
        const select = (owner) => (owner && owner.sessionId === sid ? { sessionId: sid } : null)
        try {
          const dispose = ctx.slots.register({ name: 'conversation.input.placeholder', priority: -10, select }, GhostText)
          ghostRegistrations.set(sid, { epoch: ghostEpoch, dispose })
        } catch {
          warn('placeholder registration failed')
        }
      }
    }

    // Routing prefixes are valid; never show absolute paths, URLs or traversal segments.
    function modelLabel(route) {
      const valid = id => typeof id === 'string' && id.length <= 120 && !/^[A-Za-z]:\//.test(id) &&
        id.split('/').every(part => /^[\p{L}\p{N}_@][\p{L}\p{N}._@:+-]*$/u.test(part))
      return valid(route?.provider) && valid(route?.model) ? route.provider + '/' + route.model : ''
    }

    function updateSuggestion(sid, next) {
      if (!sid || !enabled) return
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
        suggestions.set(sid, { actual, id: next.id, epoch: settingsEpoch, text: next.text, expiresAt })
      } else {
        if (!prev) return
        suggestions.delete(sid)
      }
      notifySug()
      syncGhosts()
    }

    // Older hosts may include the original provider response, even in an error code.
    const predictionErrors = new Set([
      'DAILY_BUDGET', 'DAILY_CALL_LIMIT', 'PRICE_REQUIRED', 'TIMEOUT', 'NO_MODEL', 'NO_SESSION_MODEL',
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
    function updateIssue(sid, message, errorId) {
      if (!sid || !enabled) return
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
      issues.set(sid, { id, epoch: settingsEpoch, message: text })
      notifySug()
      syncGhosts()
    }

    function clearLocalSuggestions() {
      dismissed.clear()
      suggestions.clear()
      generatingSessions.clear()
      issues.clear()
      mutedIssues.clear()
      ghostDom.clear()
      syncGhosts()
      notifySug()
    }

    function setEnabled(next) {
      const value = Boolean(next)
      if (value === enabled) return
      installSettings(value, prefs)
      sendSettings({ enabled: value })
    }

    function dismissSuggestion(sid) {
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

    // Remember only identifiers for the editor that actually accepted Tab.
    // A submit also empties the editor, so an empty draft alone is not an undo.
    const insertions = new WeakMap()
    function retractIfEmpty(editor, target) {
      if (!target || insertions.get(editor) !== target || !isComposerEmpty(editor)) return
      insertions.delete(editor)
      if (target.epoch !== settingsEpoch || privacy.get(target.sessionId)?.active) return
      fetch(API + '/provenance', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...target, kind: 'undo' }), keepalive: true,
      }).catch(() => {})
    }

    function acceptSuggestion(sid, editor) {
      const current = suggestions.get(sid)
      const dom = ghostDom.get(sid)
      if (!current || !dom || !dom.actions) return false
      if (Date.now() >= current.expiresAt) {
        updateSuggestion(sid, null)
        return false
      }
      try {
        const actions = dom.actions
        if (actions.captureInsertion && actions.insertText) {
          const span = actions.captureInsertion()
          if (!actions.insertText(current.text, span)) return false
        } else {
          actions.setDraft(current.text)
        }
      } catch {
        warn('insert failed')
        return false
      }
      // Tell the Host this text came from accepting the prediction, so the next
      // real user message can be labelled 采纳未改 / 采纳后修改 instead of 手打.
      const receipt = globalThis.crypto?.randomUUID?.() ?? Date.now() + '-' + Math.random().toString(36).slice(2)
      const target = { sessionId: sid, suggestionId: current.id, epoch: current.epoch, receipt }
      insertions.set(editor, target)
      try {
        fetch(API + '/provenance', {
          method: 'POST', headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ ...target, kind: 'accept', text: current.text }),
          keepalive: true,
        }).catch(() => {})
      } catch { /* ignore */ }
      // Keep the suggestion alive for the rest of this round: typing only
      // hides the ghost placeholder, and clearing the draft brings it back.
      // It is destroyed by Esc, by the next turn/start, or by turning the
      // toggle off — never by accepting it with Tab.
      return true
    }

    function isComposerEmpty(el) {
      if (!el) return true
      if (typeof el.value === 'string') return el.value === ''
      // contenteditable editors often keep a trailing <br> newline or zero-width
      // placeholder after Ctrl/Cmd+Z or delete; keep real spaces non-empty.
      if (typeof el.textContent === 'string') return el.textContent.replace(/[\r\n\u200B]/g, '') === ''
      return true
    }

    function shorten(text, max = 96) {
      const chars = Array.from(String(text || '').replace(/\s+/g, ' ').trim())
      return chars.length > max ? chars.slice(0, max - 1).join('') + '…' : chars.join('')
    }

    // ---- ghost placeholder component ---------------------------------------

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
        // The placeholder lives inside the editor's own wrapper. Find the
        // nearest ancestor that also contains the editable surface; Tab only
        // accepts while focus is inside that same composer.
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
        return h('span', { ref, className: 'dsh-ca-ghost' },
          entry.text,
          h('kbd', { key: 'tab-hint', className: 'dsh-ca-tab-hint', 'aria-hidden': true }, 'Tab'),
        )
      }
      if (!issue) return null
      const tr = runtime.t
      const prefix = tr ? tr('errorPrefix') : '⚠ 自动补全暂不可用：'
      return h('span', {
        ref, className: 'dsh-ca-ghost dsh-ca-issue', title: issue.message,
        style: { color: 'var(--dsw-alias-state-error-primary, #c0392b)', opacity: 1 },
      }, prefix + shorten(issue.message))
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
        const issue = sid ? issues.get(sid) : null
        const { syncFailed, disablePending } = useConfigUi()
        const busy = Boolean(on && sid && generatingSessions.has(sid))
        const actual = suggestions.get(sid)?.actual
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

        // Prefer same-origin SSE (/events) for instant push; automatically fall
        // back to visibility-aware adaptive polling when EventSource is absent
        // or the stream drops. No local preference is ever sent in the URL.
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
            updateSuggestion(sid, null)
            updateIssue(sid, null)
            setGenerating(sid, false)
          }
          const applyPayload = (j) => {
            if (!eligible) {
              // No history, suggestions or presence updates while drafting.
              if (j?.settingsReady === false) sendSettings()
              else if (receiveSettings(j) && typeof j.paused === 'boolean') reflectPause(sid, j)
              return POLL_IDLE_MS
            }
            if (j?.ok && j.settingsReady === false) {
              clearLocalSuggestions()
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
            setGenerating(sid, j.status === 'generating')
            if (j.suggestion && typeof j.suggestion.text === 'string') {
              mutedIssues.delete(sid)
              updateSuggestion(sid, j.suggestion)
              updateIssue(sid, null)
              return POLL_IDLE_MS
            }
            updateSuggestion(sid, null)
            if (j.status === 'error' && j.error) {
              updateIssue(sid, predictionMessage(t, j), j.errorId)
              return POLL_IDLE_MS
            }
            mutedIssues.delete(sid)
            updateIssue(sid, null)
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
            if (document.hidden) { forgetPrivacy(sid, true); return }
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

    // ---- settings page (Settings → 自动补全) --------------------------------

    function makeSettings(t) {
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
            void loadConfigView(initialized).then(() => {
              if (!stopped && !document.hidden) syncReferenceSearch()
            })
            if (!initialized) {
              initialized = true
              void loadModelsView(false)
              void loadFxRate(false)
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
            cancelReferenceSearchTimer()
            clearTimeout(preferenceResetTimer)
            patchConfigUi({ confirmPreferences: false, resetNotice: '' })
          }
        }, [])
        // A real, visible pill switch: track + thumb + state word, all as
        // elements with inline styles so nothing depends on CSS pseudo-elements.
        const switchButton = (checked, label, onClick, disabled = false) => h('button', {
          type: 'button', role: 'switch', 'aria-checked': checked, 'aria-label': label + '：' + (checked ? t('switchOn') : t('switchOff')),
          className: 'dsh-ca-switch', onClick, disabled, style: SETTINGS_STYLE.switch,
        },
          h('span', {
            key: 'track', className: 'dsh-ca-switch-track', 'aria-hidden': true,
            style: {
              ...SETTINGS_STYLE.track,
              background: checked ? 'var(--dsw-alias-brand-primary, #4d6bfe)' : 'rgba(128,128,128,.42)',
              boxShadow: checked ? 'none' : 'inset 0 0 0 1px rgba(128,128,128,.38)',
            },
          },
            h('span', {
              key: 'thumb', className: 'dsh-ca-switch-thumb', 'aria-hidden': true,
              style: {
                ...SETTINGS_STYLE.thumb,
                background: checked ? 'var(--dsw-alias-bg-layer-1, #ffffff)' : 'var(--dsw-alias-switch-thumb, #ffffff)',
                transform: checked ? 'translateX(18px)' : 'translateX(0px)',
              },
            }),
          ),
          h('span', { key: 'state', className: 'dsh-ca-switch-state', 'aria-hidden': true, style: SETTINGS_STYLE.state }, checked ? t('switchOn') : t('switchOff')),
        )
        const row = (title, desc, control, first) => h('div', {
          className: 'dsh-ca-row', style: first ? SETTINGS_STYLE.row : { ...SETTINGS_STYLE.row, borderTop: '0.5px solid var(--dsw-alias-border-l2, rgba(128,128,128,.25))' },
        },
          h('div', { className: 'dsh-ca-row-text', style: SETTINGS_STYLE.rowText },
            h('span', { className: 'dsh-ca-row-title', style: SETTINGS_STYLE.rowTitle }, title),
            h('span', { className: 'dsh-ca-row-desc', style: SETTINGS_STYLE.rowDesc }, desc),
          ),
          control,
        )
        const turns = normalizeTurns(current.contextTurns)
        const turnLabel = t('turnUnit')
        const turnsControl = h('div', {
          role: 'radiogroup', 'aria-label': t('settingsTurnsLabel'), className: 'dsh-ca-seg', style: SETTINGS_STYLE.segments,
        }, Array.from({ length: CONTEXT_TURNS_MAX - CONTEXT_TURNS_MIN + 1 }, (_, i) => CONTEXT_TURNS_MIN + i).map((n) => {
          const active = turns === n
          return h('button', {
            key: String(n), type: 'button', role: 'radio', 'aria-checked': active,
            'aria-label': t('settingsTurnsLabel') + ' ' + n, title: t('settingsTurnsLabel') + ' ' + n,
            className: 'dsh-ca-seg-btn' + (active ? ' dsh-ca-seg-active' : ''),
            onClick: () => setContextTurns(n),
            style: { ...SETTINGS_STYLE.segment, ...(active ? SETTINGS_STYLE.segmentActive : null) },
          }, String(n) + turnLabel)
        }))
        const statsSection = renderStats({
          React, t, ui, liveStats, statsError, SETTINGS_STYLE, VARIANT_KEY_RE, setStatsScope,
          onReset() {
            if (!statsUi.resetArmed) { armStatsReset(); return }
            disarmStatsReset()
            void requestStatsReset()
          },
        })
        const inputStyle = {
          height: '28px', padding: '0 8px',
          border: '0.5px solid var(--dsw-alias-border-l2, rgba(128,128,128,.35))',
          borderRadius: '8px',
          background: 'var(--dsw-alias-bg-layer-2, transparent)',
          color: 'var(--dsw-alias-label-primary, inherit)',
          font: 'inherit', fontSize: '12px', lineHeight: '28px',
        }
        const btnStyle = {
          flex: 'none', height: '28px', padding: '0 10px',
          border: '0.5px solid var(--dsw-alias-border-l2, rgba(128,128,128,.35))',
          borderRadius: '8px', background: 'transparent',
          color: 'var(--dsw-alias-label-primary, inherit)',
          font: 'inherit', fontSize: '12px', lineHeight: '26px', cursor: 'pointer',
        }
        const profile = cfgUi.preferences
        const percent = value => Number.isFinite(value) ? (value * 100).toFixed(1) + '%' : '—'
        const profileDetails = profile && h('details', {
          className: 'dsh-ca-preferences', style: { ...SETTINGS_STYLE.rowDesc, padding: '0 0 12px' },
        },
          h('summary', { style: { cursor: 'pointer' } }, t('preferencesSummary') + ' · ' + profile.samples + ' ' + t('preferencesSamples')),
          profile.readError ? null : h(React.Fragment, null,
            cfgUi.personalization && !profile.lastSaveError && h('p', { className: 'dsh-ca-style-preview' },
              profile.hints?.[t('profileLanguage')] || t('styleThreshold')),
            h('p', null, [
              t('meanLength') + ' ' + (Number.isFinite(profile.meanLength) ? profile.meanLength.toFixed(1) : '—'),
              ...['shortRate', 'questionRate', 'punctuationRate'].map(key => t(key) + ' ' + percent(profile[key])),
            ].join(' · ')),
            h('p', null, t('lengthFeedback')),
            ...['short', 'medium', 'long'].map(size => {
              const counts = profile.byLength?.[size]
              return counts && h('div', { key: size }, t('length_' + size) + ' · ' +
                [counts.resolved, counts.effective, counts.rewritten].join(' / '))
            })),
          h('p', null, t('preferencesClearHint')),
          h('button', {
            type: 'button', className: 'dsh-ca-reset-preferences', style: btnStyle,
            disabled: cfgUi.saving || cfgUi.recovering, onClick: resetPreferences,
          }, t(cfgUi.confirmPreferences ? 'preferencesConfirm' : 'preferencesClear')),
          cfgUi.resetNotice && h('span', { role: 'status', style: { marginLeft: 8 } }, t(cfgUi.resetNotice)))
        const selectedModelValue = (cfgUi.provider === 'auto' && cfgUi.model === 'auto')
          ? 'auto'
          : (cfgUi.provider + '\u0000' + cfgUi.model)
        const modelOptions = [
          { value: 'auto', label: t('modelAutoOption') },
          ...cfgUi.models.map((m) => ({
            value: m.provider + '\u0000' + m.id,
            label: (m.name && m.name !== m.id ? m.name + ' (' + m.provider + '/' + m.id + ')' : m.provider + '/' + m.id),
          })),
        ]
        if (selectedModelValue !== 'auto' && !modelOptions.some((o) => o.value === selectedModelValue)) {
          modelOptions.push({ value: selectedModelValue, label: cfgUi.provider + '/' + cfgUi.model })
        }
        const modelControl = h('div', { style: { display: 'inline-flex', alignItems: 'center', gap: '6px', flex: 'none', maxWidth: '320px' } },
          h('select', {
            className: 'dsh-ca-select dsh-ca-model-select',
            'aria-label': t('modelSelectLabel'),
            value: selectedModelValue,
            disabled: !cfgUi.loaded || cfgUi.saving,
            onChange: (ev) => {
              const val = String(ev?.target?.value ?? 'auto')
              if (val === 'auto') { void saveRuntimeConfig({ provider: 'auto', model: 'auto' }); return }
              const sep = val.indexOf('\u0000')
              if (sep > 0) void saveRuntimeConfig({ provider: val.slice(0, sep), model: val.slice(sep + 1) })
            },
            style: { ...inputStyle, minWidth: '180px', maxWidth: '240px', cursor: 'pointer' },
          }, modelOptions.map((opt) => h('option', { key: opt.value, value: opt.value }, opt.label))),
          h('button', {
            type: 'button', className: 'dsh-ca-btn dsh-ca-models-refresh',
            onClick: () => { void loadModelsView(true) },
            style: btnStyle,
          }, t('modelRefresh')),
        )
        const currencyPending = Boolean(savedCurrency && cfgUi.currency !== savedCurrency)
        const priceField = (key, label, value, width, onChange) => h('label', {
          key, style: { display: 'inline-flex', alignItems: 'center', gap: '4px', fontSize: '12px', color: 'var(--dsw-alias-label-secondary, inherit)' },
        },
          h('span', null, label),
          h('input', {
            type: 'number', step: 'any', min: '0',
            className: 'dsh-ca-input dsh-ca-price-' + key,
            disabled: !cfgUi.loaded || cfgUi.saving || (currencyPending && (key.startsWith('rate') || key === 'dailyBudget')),
            'aria-label': label,
            value,
            onChange: (ev) => onChange(String(ev?.target?.value ?? '')),
            style: { ...inputStyle, width, textAlign: 'right' },
          }),
        )
        const currencyOptions = [
          { symbol: '$', label: t('pricingCurrencyUsd') },
          { symbol: '¥', label: t('pricingCurrencyCny') },
        ]
        const currencySymbol = cfgUi.currency === '¥' ? '¥' : '$'
        const currencyToggle = h('div', {
          role: 'radiogroup', 'aria-label': t('pricingCurrency'), className: 'dsh-ca-seg dsh-ca-currency-toggle',
          style: SETTINGS_STYLE.segments,
        }, currencyOptions.map(({ symbol, label }) => {
          const active = currencySymbol === symbol
          return h('button', {
            key: symbol, type: 'button', role: 'radio', 'aria-checked': active,
            'aria-label': label, title: label + ' ' + symbol,
            className: 'dsh-ca-currency-btn' + (active ? ' dsh-ca-currency-active' : ''),
            disabled: !cfgUi.loaded || cfgUi.saving || (cfgUi.fxLoading && !(cfgUi.fxRate > 0)),
            onClick: () => { void selectCurrency(symbol) },
            style: { ...SETTINGS_STYLE.segment, ...(active ? SETTINGS_STYLE.segmentActive : null), fontSize: '14px', fontWeight: 600 },
          }, symbol)
        }))
        const pricingTitle = t('pricingLabel') + ' · ' + currencySymbol + '/' + t('pricingUnit')
        const fxTime = cfgUi.fxFetchedAt
          ? new Date(cfgUi.fxFetchedAt).toLocaleString([], { month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit' })
          : ''
        const fxInfo = cfgUi.fxRate > 0
          ? t('fxRateLabel') + ': 1 USD = ' + String(Number(cfgUi.fxRate.toFixed(6))) + ' CNY' +
            (fxTime ? ' · ' + fxTime + ' ' + t('fxUpdated') : '') + (cfgUi.fxStale ? ' · ' + t('fxStale') : '')
          : cfgUi.fxError ? t('fxLoadError') : cfgUi.fxLoading ? t('fxLoading') : ''
        const pricingDescNode = h(React.Fragment, null,
          t('pricingDesc'),
          h('span', { style: { display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 6, marginTop: 4 } },
            h('span', { className: 'dsh-ca-fx-info', role: 'status', title: cfgUi.fxSource || undefined }, fxInfo),
            h('button', {
              type: 'button', className: 'dsh-ca-btn dsh-ca-fx-refresh',
              style: { ...btnStyle, padding: '3px 8px' }, disabled: cfgUi.fxLoading,
              onClick: () => { void loadFxRate(true) },
            }, t(cfgUi.fxLoading ? 'fxLoading' : 'fxRefresh'))),
          currencyPending && h('span', { style: { display: 'block' } },
            t('fxPreview'), ' 1 USD = ', draftRate, ' CNY · ', t('saveCurrencyFirst')))
        const validPrice = value => validNumber(value) && Number(value) <= 1e6
        const canSavePricing = cfgUi.loaded && !cfgUi.saving &&
          [cfgUi.priceInputPerM, cfgUi.priceOutputPerM, cfgUi.priceCacheReadPerM].every(validPrice)
        const pricingControl = h('div', { style: { display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap', justifyContent: 'flex-end' } },
          currencyToggle,
          priceField('input', t('pricingInput'), cfgUi.priceInputPerM, '64px', (v) => editField('priceInputPerM', v)),
          priceField('output', t('pricingOutput'), cfgUi.priceOutputPerM, '64px', (v) => editField('priceOutputPerM', v)),
          priceField('cache', t('pricingCacheRead'), cfgUi.priceCacheReadPerM, '64px', (v) => editField('priceCacheReadPerM', v)),
          h('button', {
            type: 'button', className: 'dsh-ca-btn dsh-ca-pricing-save',
            disabled: !canSavePricing,
            onClick: () => {
              if (!canSavePricing) return
              void saveRuntimeConfig({
                currency: currencySymbol,
                priceInputPerM: Number(cfgUi.priceInputPerM),
                priceOutputPerM: Number(cfgUi.priceOutputPerM),
                priceCacheReadPerM: Number(cfgUi.priceCacheReadPerM),
              })
            },
            style: { ...btnStyle, background: 'var(--dsw-alias-brand-primary, #111827)', color: 'var(--dsw-alias-bg-layer-1, #ffffff)', border: 0, fontWeight: 500 },
          }, t('pricingSave')),
        )
        const controls = (fields, saveLabel, submit) => h('div', {
          style: { display: 'flex', flexWrap: 'wrap', gap: '8px', justifyContent: 'flex-end' },
        }, ...fields.map(([key, label]) => priceField(key, t(label), cfgUi[key] ?? '', '80px',
          value => editField(key, value))),
        h('button', { type: 'button', style: btnStyle, disabled: !cfgUi.loaded || cfgUi.saving ||
          fields.some(([key]) => key.startsWith('rate') ? currencyPending || !validPrice(cfgUi[key]) : !validNumber(cfgUi[key])),
          onClick: submit }, t(saveLabel)))
        const limitFields = [['timeoutMs', 'timeout'], ['maxCandidates', 'candidates'], ['dailyCalls', 'dailyCalls'], ['dailyBudget', 'dailyBudget']]
        const limitControls = controls(limitFields, 'saveLimits', () => saveRuntimeConfig(
          Object.fromEntries(limitFields.map(([key]) => [key, Number(cfgUi[key])]))))
        const rateFields = [['rateInput', 'pricingInput'], ['rateOutput', 'pricingOutput'], ['rateCache', 'pricingCacheRead']]
        const rateControls = controls(rateFields, 'pricingSave', () => saveRuntimeConfig({ modelRate: {
          provider: cfgUi.provider, model: cfgUi.model, prices: rateFields.map(([key]) => Number(cfgUi[key])),
        } }))
        const refCandidates = Array.isArray(cfgUi.refCandidates) ? cfgUi.refCandidates : []
        const refSelected = refCandidates.find(c => c && c.id === cfgUi.refSelectedId) || null
        const refQuery = cfgUi.refQuery || ''
        const fmtPrice = n => '$' + (Number.isInteger(n) ? String(n) : String(Number(n.toFixed(4))))
        const refTime = cfgUi.refFetchedAt ? new Date(cfgUi.refFetchedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : ''
        const refValueText = refSelected
          ? `${refSelected.name && refSelected.name !== refSelected.id ? refSelected.name + ' · ' : ''}${refSelected.id} · ${t('pricingInput')} ${fmtPrice(refSelected.prompt)} · ${t('pricingOutput')} ${fmtPrice(refSelected.completion)}${refSelected.cacheRead != null ? ' · ' + t('pricingCacheRead') + ' ' + fmtPrice(refSelected.cacheRead) : ''} / 1M`
          : cfgUi.refSearching ? t('refPriceLoading')
            : refQuery.trim() ? t('refPriceNoMatch') : t('refPriceEmpty')
        const refKeywordsText = Array.isArray(cfgUi.refKeywords) && cfgUi.refKeywords.length
          ? t('refPriceMatchedKeywords') + ': ' + cfgUi.refKeywords.join(' · ') : ''
        const refNote = [
          t('refPriceSource') + (refTime ? ' · ' + refTime : '') + (cfgUi.refStale ? ' · ' + t('refPriceStale') : ''),
          t('refPriceHint'),
          refKeywordsText,
          cfgUi.refError ? t(cfgUi.refError) : '',
        ].filter(Boolean).join(' ')
        const fillReference = (target) => {
          if (!refSelected || cfgUi.saving) return
          const factor = currencySymbol === '$' ? 1 : cfgUi.fxRate
          if (!(factor > 0)) return
          const conv = value => currencySymbol === '$' ? String(value) : formatConvertedPrice(Number(value) * factor)
          const input = conv(refSelected.prompt)
          const output = conv(refSelected.completion)
          const cache = conv(refSelected.cacheRead != null ? refSelected.cacheRead : refSelected.prompt)
          if (target === 'general') {
            editField('priceInputPerM', input)
            editField('priceOutputPerM', output)
            editField('priceCacheReadPerM', cache)
          } else {
            if (currencyPending) return
            editField('rateInput', input)
            editField('rateOutput', output)
            editField('rateCache', cache)
          }
        }
        const refControls = h('div', { style: { display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '6px', justifyContent: 'flex-end', maxWidth: '100%', flex: '1 1 260px' } },
          h('input', {
            type: 'search', className: 'dsh-ca-input dsh-ca-ref-query', 'aria-label': t('refPriceSearchLabel'),
            placeholder: t('refPriceSearchPlaceholder'), value: refQuery, disabled: !cfgUi.loaded,
            onChange: ev => {
              const value = String(ev?.target?.value ?? '')
              patchConfigUi({ refQuery: value, refQueryCustom: true, refSelectedId: '' })
              scheduleReferenceSearch(value, cfgUi.provider)
            },
            onKeyDown: ev => {
              if (ev?.key === 'Enter') {
                ev.preventDefault?.()
                cancelReferenceSearchTimer()
                void searchReferencePrices(cfgUi.refQuery, cfgUi.provider)
              }
            },
            style: { ...inputStyle, flex: '1 1 160px', minWidth: '150px', maxWidth: '280px', cursor: 'text' },
          }),
          h('button', {
            type: 'button', className: 'dsh-ca-btn dsh-ca-ref-search', style: btnStyle,
            disabled: !cfgUi.loaded || cfgUi.refSearching || !refQuery.trim(),
            onClick: () => { cancelReferenceSearchTimer(); void searchReferencePrices(cfgUi.refQuery, cfgUi.provider) },
          }, t('refPriceSearch')),
          h('button', {
            type: 'button', className: 'dsh-ca-btn dsh-ca-ref-refresh', style: btnStyle,
            disabled: cfgUi.refLoading || cfgUi.refSearching, onClick: () => { void refreshReferencePrices() },
          }, t('refPriceRefresh')),
          h('button', {
            type: 'button', className: 'dsh-ca-btn dsh-ca-ref-apply', style: btnStyle,
            disabled: !refSelected || !cfgUi.loaded || cfgUi.saving || (currencySymbol === '¥' && !cfgUi.fxRate), onClick: () => fillReference('general'),
          }, t('refPriceApply')),
          cfgUi.provider !== 'auto' && cfgUi.model !== 'auto'
            ? h('button', {
              type: 'button', className: 'dsh-ca-btn dsh-ca-ref-apply-model', style: btnStyle,
              disabled: !refSelected || !cfgUi.loaded || cfgUi.saving || currencyPending || (currencySymbol === '¥' && !cfgUi.fxRate), onClick: () => fillReference('model'),
            }, t('refPriceApplyModel'))
            : null,
        )
        const refCandidateList = !cfgUi.refSearching && refCandidates.length
          ? h('div', {
            className: 'dsh-ca-ref-candidates', role: 'radiogroup', 'aria-label': t('refPriceCandidates'),
            style: { display: 'flex', flexDirection: 'column', gap: '4px', width: '100%' },
          }, refCandidates.map(c => {
            const active = c.id === cfgUi.refSelectedId
            return h('button', {
              key: c.id, type: 'button', role: 'radio', 'aria-checked': active,
              className: 'dsh-ca-ref-candidate' + (active ? ' dsh-ca-ref-candidate-active' : ''),
              onClick: () => patchConfigUi({ refSelectedId: c.id }),
              style: {
                display: 'block', width: '100%', textAlign: 'left', padding: '6px 8px', borderRadius: '8px',
                border: '0.5px solid var(--dsw-alias-border-l2, rgba(128,128,128,.35))',
                background: active ? 'var(--dsw-alias-bg-layer-2, rgba(128,128,128,.14))' : 'transparent',
                color: 'var(--dsw-alias-label-primary, inherit)', font: 'inherit', fontSize: '12px', lineHeight: '18px', cursor: 'pointer',
              },
            },
              h('span', { style: { display: 'block', fontWeight: 500 } }, c.name && c.name !== c.id ? c.name : c.id),
              h('span', { style: { display: 'block', color: 'var(--dsw-alias-label-secondary, inherit)' } },
                c.id + ' · ' + t('pricingInput') + ' ' + fmtPrice(c.prompt) + ' · ' + t('pricingOutput') + ' ' + fmtPrice(c.completion) +
                (c.cacheRead != null ? ' · ' + t('pricingCacheRead') + ' ' + fmtPrice(c.cacheRead) : '') + ' / 1M'),
            )
          }))
          : null
        const refRow = h('div', {
          className: 'dsh-ca-row dsh-ca-ref-row',
          style: { display: 'flex', flexDirection: 'column', gap: '10px', padding: '14px 0', borderTop: '0.5px solid var(--dsw-alias-border-l2, rgba(128,128,128,.25))' },
        },
          h('div', { style: { display: 'flex', alignItems: 'flex-start', flexWrap: 'wrap', justifyContent: 'space-between', gap: '12px' } },
            h('div', { style: { ...SETTINGS_STYLE.rowText, flex: '1 1 220px' } },
              h('span', { className: 'dsh-ca-row-title', style: SETTINGS_STYLE.rowTitle }, t('refPriceTitle')),
              h('span', { className: 'dsh-ca-ref-value dsh-ca-row-desc', style: { ...SETTINGS_STYLE.rowDesc, color: 'var(--dsw-alias-label-primary, inherit)' } }, refValueText),
              h('span', { className: 'dsh-ca-row-desc', style: SETTINGS_STYLE.rowDesc }, refNote),
            ),
            refControls,
          ),
          refCandidateList,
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
            ),
        )
        const billingSection = h('section', { tabIndex: -1, className: 'dsh-ca-group dsh-ca-billing-group', style: SETTINGS_STYLE.group },
          h('h3', { style: SETTINGS_STYLE.groupTitle }, t('billingGroup')),
          h('div', { className: 'dsh-ca-card', style: SETTINGS_STYLE.card },
            refRow,
            row(pricingTitle, pricingDescNode, pricingControl, false),
            cfgUi.provider !== 'auto' && cfgUi.model !== 'auto'
              ? row(t('modelRate'), t('rateHint'), rateControls, false) : null,
            row(t('limits') + ' · ' + currencySymbol,
              (cfgUi.strategy === 'fast' ? t('fastLimit') + ' ' : '') + t('limitHint'), limitControls, false),
            renderDailyUsage(h, t, liveStats, statsError, SETTINGS_STYLE.note),
          ),
          ...(cfgUi.savedMessage ? [h('p', { key: 'cfg-saved', className: 'dsh-ca-note dsh-ca-cfg-saved', style: { ...SETTINGS_STYLE.note, color: 'var(--dsw-alias-brand-primary, #4d6bfe)' } }, cfgUi.savedMessage)] : []),
          ...(cfgUi.error ? [h('p', { key: 'cfg-err', className: 'dsh-ca-note dsh-ca-cfg-error', style: { ...SETTINGS_STYLE.note, color: 'var(--dsw-alias-state-error-primary, #c0392b)' } }, t(cfgUi.error))] : []),
          cfgUi.error === 'configLoadError' ? h('button', {
            type: 'button', style: btnStyle, onClick: () => loadConfigView(),
          }, t('retryConfig')) : null,
        )
        return h('div', { className: 'dsh-ca-page', style: SETTINGS_STYLE.page },
          cfgUi.disablePending ? h('p', { role: 'status' }, t('disablePending')) : null,
          cfgUi.syncFailed ? h('button', { type: 'button', onClick: retrySettings }, t('syncError')) : null,
          cfgUi.readError ? h('p', { role: 'alert' }, t('CONFIG_READ_FAILED')) : null,
          cfgUi.recoveryError ? h('p', { role: 'alert' }, t(cfgUi.recoveryError)) : null,
          cfgUi.readError || liveStats?.storage?.readError ? h('div', { style: { display: 'flex', gap: '8px', flexWrap: 'wrap' } },
            h('button', { type: 'button', style: btnStyle, disabled: cfgUi.recovering, onClick: () => recoverStorage() }, t('retryStorage')),
            cfgUi.readError ? h('button', {
              type: 'button', style: btnStyle, disabled: cfgUi.recovering,
              onClick: () => cfgUi.confirmReset === 'config' ? recoverStorage('config') : patchConfigUi({ confirmReset: 'config' }),
            }, t(cfgUi.confirmReset === 'config' ? 'confirmBackupReset' : 'backupReset')) : null,
          ) : null,
          h('h2', { className: 'dsh-ca-title', style: SETTINGS_STYLE.title }, t('settingsTitle')),
          h('nav', { 'aria-label': t('jumpNav'), style: { display: 'flex', flexWrap: 'wrap', gap: 6 } },
            ...[['general', 'settingsGroup'], ['model', 'modelGroup'], ['billing', 'billingGroup'], ['stats', 'qualityNav']].map(([group, label]) =>
              h('button', {
                key: group, type: 'button', className: 'dsh-ca-btn', style: btnStyle,
                onClick: ev => {
                  const target = ev.currentTarget.closest('.dsh-ca-page').querySelector('.dsh-ca-' + group + '-group')
                  target.focus({ preventScroll: true })
                  target.scrollIntoView({ block: 'start' })
                },
              }, t(label)))),
          h('section', { tabIndex: -1, className: 'dsh-ca-group dsh-ca-general-group', style: SETTINGS_STYLE.group },
            h('h3', { className: 'dsh-ca-group-title', style: SETTINGS_STYLE.groupTitle }, t('settingsGroup')),
            h('div', { className: 'dsh-ca-card', style: SETTINGS_STYLE.card },
              row(t('settingsEnableLabel'), t('settingsEnableDesc'), switchButton(on, t('settingsEnableLabel'), () => setEnabled(!enabled)), true),
              row(t('settingsEscLabel'), t('settingsEscDesc'), switchButton(current.escDismiss, t('settingsEscLabel'), () => setPref('escDismiss', !prefs.escDismiss)), false),
              row(t('settingsOpenLabel'), t('settingsOpenDesc'), switchButton(current.openSession !== false, t('settingsOpenLabel'), () => setPref('openSession', !(prefs.openSession !== false))), false),
              row(t('settingsTurnsLabel'), t('settingsTurnsDesc'), turnsControl, false),
              row(t('settingsMemoryLabel'), t('settingsMemoryDesc'), switchButton(current.memory === true, t('settingsMemoryLabel'), () => setPref('memory', prefs.memory !== true)), false),
              row(t('redactSecretsLabel'), t('redactSecretsDesc'), !cfgUi.loaded ? h('button', { role: 'switch', disabled: true, 'aria-label': t('redactionUnknown') }, t('redactionUnknown')) : switchButton(cfgUi.redactSecrets !== false, t('redactSecretsLabel'), () => saveRuntimeConfig({ redactSecrets: cfgUi.redactSecrets === false })), false),
              row(t('personalization'), t('personalizationHint'),
                switchButton(Boolean(cfgUi.personalization), t('personalization'),
                  () => saveRuntimeConfig({ personalization: !configUi.personalization }),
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
          billingSection,
          statsSection,
          h('p', { className: 'dsh-ca-note', style: SETTINGS_STYLE.note }, t('settingsNote')),
        )
      }
    }

    function SettingsIcon(props) {
      const size = props && Number.isFinite(props.size) ? props.size : 16
      return h('svg', {
        viewBox: '0 0 24 24', width: size, height: size, 'aria-hidden': true,
        fill: 'none', stroke: 'currentColor', strokeWidth: 1.7,
        strokeLinecap: 'round', strokeLinejoin: 'round', style: { display: 'block' },
      },
        h('path', { d: 'M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z' }),
        h('path', { d: 'M13 8H7' }),
        h('path', { d: 'M17 12H7' }),
      )
    }

    return {
      inject: ['slots', 'locale'],
      apply(ctx) {
        const locale = ctx.locale
        const t = locale.bind(NS)

        ctx.effect(() => locale.register(NS, 'zh', ZH))
        ctx.effect(() => locale.register(NS, 'en', EN))

        ctx.effect(() => {
          const unmountStyle = mountSharedStyle()
          runtime.ctx = ctx
          runtime.t = t
          const onStorage = (event) => {
            if (event.key === PRIVACY_SIGNAL && event.newValue === '1') {
              for (const refresh of privacyReaders) refresh()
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
          sendSettings()
          return () => {
            unmountStyle()
            disarmStatsReset()
            cancelReferenceSearchTimer()
            clearTimeout(preferenceResetTimer)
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
            unconfirmedPrivacy.clear()
            privacyReaders.clear()
            privacyErrors.clear()
            drafts.clear()
            statsTag = ''
            configTag = ''
            savedCurrency = null
            savedFields = {}
            configBase = {}
            draftRate = 0
            configRequest++
            pollOwners.clear()
            dismissed.clear()
            runtime.ctx = null
            runtime.t = null
            disposeAllGhosts()
            ghostRegistrations.clear()
            ghostDom.clear()
            ghostActive = false
            suggestions.clear()
            generatingSessions.clear()
            issues.clear()
            mutedIssues.clear()
            notifySug()
          }
        })

        // Dynamic per-session placeholder entries follow the declaration
        // lifetime of conversation.input.placeholder: registered when needed
        // while the slot exists, disposed on collapse, and re-registered for
        // any still-needed session when the declaration comes back.
        ctx.slots.inject('conversation.input.placeholder', () => {
          ghostEpoch += 1
          const epoch = ghostEpoch
          ghostActive = true
          syncGhosts()
          return () => {
            disposeAllGhosts(epoch)
            if (ghostEpoch === epoch) ghostActive = false
          }
        })

        // Global Tab / Esc handling, active only over a composer that is
        // currently showing one of our ghost suggestions.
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
              if (!prefs.escDismiss) return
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

        const ToggleEntry = makeToggle(t)
        ctx.slots.inject('conversation.input.left', () => ctx.slots.register({
          name: 'conversation.input.left', id: 'composer-autocomplete-toggle', order: 21,
        }, ToggleEntry))

        const SettingsPage = makeSettings(t)
        ctx.slots.inject('settings.section', () => ctx.slots.register({
          name: 'settings.section', id: 'composer-autocomplete', order: 5,
          label: () => t('settingsNav'), locale: NS,
        }, SettingsPage))
        ctx.slots.inject('settings.section.icon', () => ctx.slots.register({
          name: 'settings.section.icon', id: 'composer-autocomplete', order: 5,
          label: () => t('settingsNav'), locale: NS,
        }, SettingsIcon))
        // Bundle detail page (the Plugins page the user lands on after picking
        // the bundle): render the same switches directly there, between the
        // short bundle detail and the component rows — no drill-down into the
        // row page and no scrolling past the README to find them.
        const BundleConfig = (props) => (props && props.view === 'page' ? h(SettingsPage, null) : null)
        ctx.slots.inject('plugins.bundle.config', () => ctx.slots.register({
          name: 'plugins.bundle.config', key: 'dsh-autocomplete-desktop', locale: NS,
        }, BundleConfig))
      },
    }
  },
})

})()
