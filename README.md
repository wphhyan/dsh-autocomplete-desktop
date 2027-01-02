<div align="center">

# 自动补全

`dsh-autocomplete-desktop` 是 DeepSeek Harness（DSH）桌面与网页客户端的输入框灰字补全插件。助手回复结束后，插件会在空输入框显示一行灰色建议。按 <kbd>Tab</kbd> 只填入可编辑草稿，不会自动发送。

**简体中文** · [English](./README.en.md)

[![License: MITNC-1.0](https://img.shields.io/badge/License-MITNC--1.0-2563eb.svg?style=flat-square)](./LICENSE)
[![Icons: Lucide ISC](https://img.shields.io/badge/Icons-Lucide%20ISC-0ea5e9.svg?style=flat-square)](./docs/THIRD-PARTY.md)
[![npm version](https://img.shields.io/npm/v/dsh-autocomplete-desktop?style=flat-square&logo=npm&color=cb3837)](https://www.npmjs.com/package/dsh-autocomplete-desktop)
[![CI](https://github.com/wphhyan/dsh-autocomplete-desktop/actions/workflows/ci.yml/badge.svg)](https://github.com/wphhyan/dsh-autocomplete-desktop/actions/workflows/ci.yml)
[![DSH Engine](https://img.shields.io/badge/DSH-0.3.x%20%7C%200.4.0--rc.1%20%7C%200.4.0--rc.2-6366f1.svg?style=flat-square)](https://github.com/awesome-dsh-plugin/awesome-dsh-plugin)
[![Node.js](https://img.shields.io/badge/Node.js-%3E%3D18-339933.svg?style=flat-square&logo=node.js&logoColor=white)](https://nodejs.org/)
[![Zero Dependencies](https://img.shields.io/badge/Dependencies-0-10b981.svg?style=flat-square)](./package.json)
[![Platform](https://img.shields.io/badge/Platform-macOS%20%7C%20Windows%20%7C%20Linux-475569.svg?style=flat-square)](./docs/INSTALL.md)

[npm 包](https://www.npmjs.com/package/dsh-autocomplete-desktop) · [安装指南](./docs/INSTALL.md) · [更新日志](./CHANGELOG.md) · [架构与接口](./docs/ARCHITECTURE.md) · [对照实验](./docs/EXPERIMENT.md) · [反馈问题](https://github.com/wphhyan/dsh-autocomplete-desktop/issues)

</div>

## 实机截图

<p align="center">
  <img src="./assets/screenshot-composer.png" alt="灰字自动补全实机效果" width="100%" />
</p>

<p align="center">
  按 <kbd>Tab</kbd> 采纳后，灰字变为可编辑草稿，发送按钮亮起。
</p>
<p align="center">
  <img src="./assets/screenshot-tab-accepted.png" alt="按 Tab 采纳后的输入框特写" width="92%" />
</p>

### 设置与预测质量面板

<table>
  <tr>
    <th width="50%">个性化与模型策略</th>
    <th width="50%">预测质量与展开明细</th>
  </tr>
  <tr>
    <td valign="top"><img src="./assets/screenshot-settings.png" alt="设置界面：个性化与模型策略" width="100%" /></td>
    <td valign="top"><img src="./assets/screenshot-stats.png" alt="设置界面：预测质量与展开统计明细" width="100%" /></td>
  </tr>
</table>

## 项目来源

本项目基于 [@xKahnx](https://github.com/xKahnx) 的 [xKahnx/dsh-codex-like-composer-autocomplete](https://github.com/xKahnx/dsh-codex-like-composer-autocomplete) `v0.8.3` 创建，遵循 MITNC-1.0 协议，作为 `dsh-autocomplete-desktop` 在 npm 独立发布。图标取自 [Lucide](https://lucide.dev/) 的 `MessageSquareText`，遵循 [ISC 许可](./docs/THIRD-PARTY.md)。

## 主要功能

- 仅在空输入框显示一行灰字。<kbd>Tab</kbd> 填入草稿，<kbd>Esc</kbd> 忽略，直接输入自动隐藏。支持自动识别中、英、日、韩语。
- 默认发送当前会话最近 3 轮完整问答，以及此前最多 6 轮的本地截断摘录，不额外调用模型压缩。
- 发送后通过内部标记 `⟦…⟧` 区分手打、原样采纳和改写内容，减少模型复读。本地表达偏好默认关闭，开启后只保存汇总计数。
- 对话结束或意图不明确时返回 `NO_PREDICTION` 并保持空白，不输出报错。
- 设置页统计采纳率、重写率、赶上率、延迟、Token 用量、过滤规则和密钥脱敏拦截次数，支持导出不含原文的 JSON 摘要。
- 零第三方运行时依赖，仅使用 Node.js 内置模块。服务端通过同源 SSE 推送建议，连接不可用时回退轮询，支持 macOS、Windows 和 Linux。

---

## 快速开始

### 方式一：通过 npm 安装

先打开一次 DSH Desktop 初始化桌面配置，然后在界面依次进入「插件」和「添加插件」，输入包名 `dsh-autocomplete-desktop` 安装。如果此前用本地链接安装过，请先核对来源，避免重复安装。

如果改用命令行，需先在 Desktop 内安装自带的 `dsh` 命令，完全退出 Desktop 后再执行下面的命令。通过 npm 单独安装的 `dsh` 无法修改 Desktop 配置。机器上有多个同名命令时，在 macOS 或 Linux 上运行 `type -a dsh`，或在 PowerShell 中运行 `Get-Command dsh -All` 核对路径，详见 [DSH Desktop 官方说明](https://github.com/deepseek-ai/deepseek-harness/blob/master/apps/desktop/README.md)。

```bash
dsh plugin --profile desktop add dsh-autocomplete-desktop
```

重新打开 Desktop，在「插件」的「我的」列表中确认「自动补全」已处于运行状态。需要指定版本时，在包名后追加 `@版本号`，可用版本见 [npm 版本列表](https://www.npmjs.com/package/dsh-autocomplete-desktop?activeTab=versions)。

### 方式二：让 DSH 自动安装

<details>
<summary>展开复制安装指令</summary>

```text
请先读 docs/INSTALL.md，帮我安装这个 DSH Desktop 插件：
https://github.com/wphhyan/dsh-autocomplete-desktop
请核对版本和现有配置，备份 profile 后再安装。安装完成后确认版本，说明设置入口和额外模型用量。
首次启用或更改偏好前，请先问我。
```

</details>

### 方式三：本地源码安装

二次开发或离线部署支持 `plugin_manager`、符号链接和 Windows Junction，完整步骤见 [安装指南](./docs/INSTALL.md)。

### 启用与使用

1. 插件新装默认关闭。点击输入框左侧的「已开启 / 已暂停」气泡按钮，或在设置页的「自动补全」中打开总开关。该按钮按会话暂停或恢复预测，并跨窗口同步。灰字出现时，悬停在气泡按钮上可查看本次命中的服务商和模型。
2. 助手回复结束后保持输入框为空，有合适建议时会出现灰字。点击旁边的「隐私」按钮可锁定隐私会话，停止本插件预测与学习并清空该会话缓存，退出后也不会回填历史。
3. 按 <kbd>Tab</kbd> 填入整句，按 <kbd>Ctrl/Alt/⌘</kbd> + <kbd>→</kbd> 逐段填入，按 <kbd>Esc</kbd> 忽略，直接输入会自动隐藏。撤销回空框或删空草稿会撤回本次采纳记录，仍有效的建议会重新显示。

## 快捷键

| 快捷键 | 作用 | 说明 |
| :--- | :--- | :--- |
| <kbd>Tab</kbd> | 全部采纳 | 将完整灰字填入可编辑草稿，不会自动发送 |
| <kbd>Ctrl/Alt/⌘</kbd> + <kbd>→</kbd> | 逐段采纳 | 按短语或分句填入前半句，光标停在末尾时可连续按多次填完，移到中间后恢复系统原生光标移动 |
| <kbd>Esc</kbd> | 忽略建议 | 立即收起本轮灰字或错误提示，可在设置中关闭 |
| <kbd>Cmd/Ctrl</kbd> + <kbd>Z</kbd> | 撤销采纳 | 撤销回空输入框后自动撤回采纳记录，灰字仍可再次采纳 |

---

## 预测上下文范围

插件默认只读取当前会话，不跨会话读取。以刚聊完第 10 轮为例，下一次预测取材如下：

| 对话范围 | 用途 | 默认上限 |
| :--- | :--- | ---: |
| 第 8 至 10 轮 | 最近 3 轮完整问答，长消息保留首尾 | `3600` 字符 |
| 第 2 至 7 轮 | 再往前最多 6 轮本地摘录，优先保留用户原话 | `600` 字符 |
| 第 1 轮与其他会话 | 不参与本次预测 | 无 |

短记忆会把每轮约四分之三的篇幅留给用户原话，全部在本地截取，不额外调用模型。两段字符上限均包含角色标签和换行。

插件对用户手打的纠正赋予更高权重。例如你刚说过「先别发」，即使助手建议发送，过滤规则也会拦截「好，发吧」这类建议，并抑制复读近期采纳过的长句。规则仍有局限，发送前请确认草稿。

<details>
<summary>按过 Tab 或重启 DSH 后如何区分内容来源</summary>

- 发送后，插件会将实际发出的消息与曾采纳的建议比对，在内部标记为手打、采纳未改或采纳后修改，篇幅允许时用 `⟦…⟧` 标出沿用的片段。标记只用于下一次预测，不修改聊天记录。
- 如果确认原文来自 `Tab`，且末尾只追加了括号内的拒绝、疑问或犹豫，插件会跳过本轮预测，后续只摘录手打批注。
- 开启「打开会话时自动补全」后，重启 DSH 或切换历史会话会从会话日志重建上下文，历史消息来源记为未知。关闭该选项后，只从新完成的问答开始积累。

</details>

---

## 设置项

在设置页的「自动补全」或插件详情页中修改设置均立即生效，连接同一宿主的多个窗口会自动同步，升级版本会保留已有偏好。同一会话的多个窗口共享心跳，设置页隐藏时暂停轮询，可见时每 5 秒检查一次，配置和统计未变化时不重复下载。

| 设置项 | 默认值 | 说明 |
| :--- | :---: | :--- |
| 启用自动补全 | 关 | 关闭后本窗口立即撤下灰字。停用未确认时请重试，避免其他窗口继续请求 |
| 按 Esc 忽略建议 | 开 | 关闭后由 DSH 自行处理 <kbd>Esc</kbd> |
| 打开会话时自动补全 | 开 | 首次打开已有已完成问答的会话时自动预测一次，包括重启 DSH 后 |
| 上下文轮数 | `3` 轮 | 可选 1 至 5 轮，共用 `maxInputChars` 字符上限 |
| 短记忆 | 开 | 关闭后只发送选定的近期问答，减少输入 token |
| 预测模型与测试 | 自动 | 默认跟随当前会话模型，也可在下拉框中固定模型。点击「测试连接」可验证可用性与延迟，不计入统计 |
| 思考强度 | 自动 | 可选 `auto`、`none`、`low`、`medium`、`high`，保存至 `~/.dsh/composer-autocomplete-config.json`。深度策略默认优先中档，其余优先最低开销，不支持时自动回退 |
| 运行参数 | `25000 ms` / `4` 候选 | 在「模型与策略」中调整单次超时上限，范围 `100` 至 `120000 ms`，以及失败回退候选数，范围 `1` 至 `4` |
| 发送前脱敏 | 开 | 在本地将常见密钥、令牌和数据库连接串密码替换为 `[REDACTED]`，在统计面板记录纯数字拦截次数 |
| 规则过滤与导出 | 无 | 在「预测质量」中查看规则过滤明细，点击「导出统计 JSON」下载汇总统计摘要，包含模型与分组标识，不含对话原文 |

---

## 隐私、费用与排错

多窗口保存时只提交改过的字段。遇到同一字段冲突，请核对最新值后再决定是否覆盖。配置文件读取失败时会暂停预测，修复文件后在设置页重新读取即可，详见 [恢复步骤](./docs/INSTALL.md#故障恢复)。

- 插件只读取当前会话已完成问答的纯文本，自动排除未发送草稿、推理块、工具参数和图片。发送前默认在本地脱敏常见 API key 和 Token。自动模式下无法确认服务商时会暂停预测，只有选择「允许跨服务商」才会从目录另选服务商，固定模型始终优先。
- 单次预测最多尝试 4 个候选模型。每个收到请求的服务商都可能计费，包括主动留空、取消或超时的请求，开启前请确认允许接收对话的服务商。
- 统计文件默认保存在 `~/.dsh/composer-autocomplete-stats.json`，只记录数字计数，不保存提示词、建议正文、聊天内容或会话 ID。口径说明见 [对照实验与统计口径](./docs/EXPERIMENT.md)。

<details>
<summary>没有灰字或出现红点如何排查</summary>

- 输入框已有文字、上一轮回复未正常完成，或模型返回 `ABSTAIN` 主动留空时，输入框会保持空白且不显示红点，也不会报错或重试。
- 工具栏气泡出现红点或输入框出现 `⚠` 时，请按提示核对模型、登录状态和额度。输入框和悬浮提示不展示服务商报错原文，按 <kbd>Esc</kbd> 可收起提示，详见 [排错指南](./docs/INSTALL.md)。
- 访问同源接口 `GET /composer-autocomplete/status` 可查看当前会话的模型来源、状态、耗时和错误码。返回内容含会话标识，请勿公开。

</details>

<details>
<summary>高级配置</summary>

编辑插件目录下 [cordis.patch.yml](./cordis.patch.yml) 中已有的 `config` 段，完全退出并重启 DSH 后生效：

| 配置键 | 默认值 | 说明 |
| :--- | :--- | :--- |
| `provider`、`model` | `auto` | 跟随会话模型，默认不向未知服务商发送对话 |
| `strategy` | `balanced` | 设置页可选极速 `fast`、均衡 `balanced`、深度 `deep`，详见 [策略细节](./docs/EXPERIMENT.md) |
| `reasoningEffort` | `auto` | 思考强度 `auto`、`none`、`low`、`medium`、`high`，界面保存的偏好优先 |
| `maxOutputTokens` | `512` | 单次候选输出上限，触发截断的结果会被丢弃 |
| `maxSuggestionChars` | `120` | 单条灰字建议的最大字符数 |
| `maxInputChars` | `3600` | 近期完整问答的总字符上限 |
| `contextTurns` | `3` | 最近 1 至 5 轮，界面保存的偏好优先 |
| `memory` | `true` | 是否开启短记忆，界面保存的偏好优先 |
| `memoryChars`、`memoryRounds` | `600`、`6` | 早期短记忆的总字符上限与轮数上限 |
| `timeoutMs` | `25000` | 整次预测的总超时毫秒数，含目录查询与回退 |
| `statsFile` | `~/.dsh/composer-autocomplete-stats.json` | 设为 `false` 或空字符串时仅在内存中统计 |

```yaml
config:
  provider: <provider id>
  model: <model id>
  maxOutputTokens: 512
```

<sub>指定模型需使用已在 DSH 登记的真实 ID。失败回退范围默认仅首选模型，在设置页改为「允许跨服务商」可能会把上下文发给其他服务商。关闭总开关会清除内存中的问答，重新启用且允许打开会话预测时会重新读取历史。</sub>

</details>

---

## 常见问题

<details>
<summary><b>1. 刚装完为什么没有看到灰字？</b></summary>

插件默认关闭，避免安装后立刻产生模型调用。点击输入框左侧的气泡按钮，或在设置页的「自动补全」中打开总开关，等上一轮助手回复正常完成且输入框为空即可。可在「模型与策略」中点击「测试连接」验证连通性。

</details>

<details>
<summary><b>2. 怎么切换成更快、更便宜的模型？</b></summary>

打开设置页的「自动补全」，在「模型与策略」中下拉选择轻量模型，或将策略切为「极速」、思考强度切为「关闭思考」或「低」。修改后立即生效，无需重启。点击「测试连接」可实测延迟，不写入统计或会话状态。

</details>

<details>
<summary><b>3. <code>Tab</code> 和 <code>Ctrl/Alt/⌘ + →</code> 有什么区别？</b></summary>

- <kbd>Tab</kbd> 一次性填入整句建议，不会自动发送。
- <kbd>Ctrl/Alt/⌘</kbd> + <kbd>→</kbd> 按分句或短语逐段采纳。光标停留在草稿末尾时可连续按多次填完整句，把光标移到草稿中间或手动改写后，快捷键会自动交回系统原生移动。

</details>

<details>
<summary><b>4. 「暂停」「隐私会话」「密钥脱敏」有什么区别？</b></summary>

- 暂停会保留当前会话上下文，只停止发起预测，恢复后继续使用之前的问答。
- 隐私会话通过输入栏锁图标开启，停止本插件的预测与学习并清空该会话缓存，退出后只从新一轮开始，重启也不回填历史。
- 密钥脱敏默认开启，发给预测模型前在本地将常见 API key、Token 和数据库连接串密码替换为 `[REDACTED]`，只记录拦截次数，不保存原文。

</details>

<details>
<summary><b>5. 升级到 <code>2.4.0+</code> 后旧配置和统计会丢失吗？</b></summary>

不会。旧版配置文件与统计文件中遗留的价格、汇率、币种和每日预算字段在读取时会被忽略，已有的模型选择、偏好和历史统计全部保留。可在「预测质量」面板点击「导出统计 JSON」随时备份摘要。

</details>

---

## 开发与测试

本项目零外部运行时依赖，使用 Node.js 18 及以上版本即可在仓库根目录运行检查和单元测试。修改 `client/` 源码后，运行 `npm run build:client` 并提交生成的 `client.js`。直接安装发布版无需构建。

```bash
npm run check
npm test
```

打包验收需要安装两个临时测试依赖和系统自带的 `tar`，命令会在临时目录解包验证，不会登录或发布：

```bash
npm install --no-save --package-lock=false --ignore-scripts semver@7.8.6 yaml@2.9.1
npm run test:package
```

测试覆盖宿主事件、客户端槽位与快捷键、稳定性与超时边界、多窗口偏好同步、来源比对与上下文预算控制。

### 自动发布

本仓库通过 [.github/workflows/publish.yml](./.github/workflows/publish.yml) 使用 npm OIDC Trusted Publishing 自动发包并创建 GitHub Release，不要在本地运行 `npm publish`：

1. 更新 `package.json` 版本号与 `CHANGELOG.md`，提交并推送到 `main`。
2. 推送与版本号一致的标签，例如 `git tag vX.Y.Z && git push origin vX.Y.Z`，GitHub Actions 会自动校验版本、运行测试并发布到 npm。

延伸阅读：[架构与接口](./docs/ARCHITECTURE.md) · [对照实验](./docs/EXPERIMENT.md) · [安装指南](./docs/INSTALL.md) · [提交 Issue](https://github.com/wphhyan/dsh-autocomplete-desktop/issues)

---

## 许可证

[![License: MITNC-1.0](https://img.shields.io/badge/License-MITNC--1.0-2563eb.svg?style=flat-square)](./LICENSE)
[![Icons: Lucide ISC](https://img.shields.io/badge/Icons-Lucide%20ISC-0ea5e9.svg?style=flat-square)](./docs/THIRD-PARTY.md)

本项目采用 [MIT + NO CLAUDE（MITNC-1.0）](./LICENSE) 协议，版权归 2026 xKahnx, wphhyan 所有。上游项目为 [xKahnx/dsh-codex-like-composer-autocomplete](https://github.com/xKahnx/dsh-codex-like-composer-autocomplete)（MITNC-1.0）。

- 第 2 条不向 Anthropic、其关联方及条款列明的其他主体授予许可。独立用户为自己使用项目时，仍可自行选择工具（包括 Claude），但这不授予 Anthropic 保留代码、训练模型或进行评测的权利。再分发与衍生作品请保留版权、许可声明及第 2 条。
- 内嵌的 Lucide 图标 `MessageSquareText` 沿用上游 ISC 许可，详见 [docs/THIRD-PARTY.md](./docs/THIRD-PARTY.md)。
