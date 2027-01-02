<div align="center">

# 💬 自动补全

**`dsh-autocomplete-desktop`** — DeepSeek Harness（DSH）桌面/网页客户端灰字自动补全插件  
助手回复完成后，在空输入框用一行灰字预测你可能想说的下一句。**<kbd>Tab</kbd> 只填入草稿，发送由你决定。**

🇨🇳 **简体中文** · [🇬🇧 English](./README.en.md)

[![License: MITNC-1.0](https://img.shields.io/badge/License-MITNC--1.0-2563eb.svg?style=flat-square)](./LICENSE)
[![Icons: Lucide ISC](https://img.shields.io/badge/Icons-Lucide%20ISC-0ea5e9.svg?style=flat-square)](./docs/THIRD-PARTY.md)
[![npm version](https://img.shields.io/npm/v/dsh-autocomplete-desktop?style=flat-square&logo=npm&color=cb3837)](https://www.npmjs.com/package/dsh-autocomplete-desktop)
[![CI](https://github.com/wphhyan/dsh-autocomplete-desktop/actions/workflows/ci.yml/badge.svg)](https://github.com/wphhyan/dsh-autocomplete-desktop/actions/workflows/ci.yml)
[![DSH Engine](https://img.shields.io/badge/DSH-0.3.x%20%7C%200.4.0--rc.1%20%7C%200.4.0--rc.2-6366f1.svg?style=flat-square)](https://github.com/awesome-dsh-plugin/awesome-dsh-plugin)
[![Node.js](https://img.shields.io/badge/Node.js-%3E%3D18-339933.svg?style=flat-square&logo=node.js&logoColor=white)](https://nodejs.org/)
[![Zero Dependencies](https://img.shields.io/badge/Dependencies-0-10b981.svg?style=flat-square)](./package.json)
[![Platform](https://img.shields.io/badge/Platform-macOS%20%7C%20Windows%20%7C%20Linux-475569.svg?style=flat-square)](./docs/INSTALL.md)

[📦 npm 包](https://www.npmjs.com/package/dsh-autocomplete-desktop) · [📥 安装指南](./docs/INSTALL.md) · [📋 更新日志](./CHANGELOG.md) · [🏗️ 架构与接口](./docs/ARCHITECTURE.md) · [🧪 对照实验](./docs/EXPERIMENT.md) · [🐛 反馈问题](https://github.com/wphhyan/dsh-autocomplete-desktop/issues)

</div>

## 🖼️ 实机效果一览

> 助手回复结束后，空输入框自动给出上下文追问灰字提示；按 <kbd>Tab</kbd> 填入可编辑草稿（绝不自动发送），点击工具栏可随时暂停或切入隐私会话。

<p align="center">
  <img src="./assets/screenshot-composer.png" alt="灰字自动补全实机效果" width="100%" />
</p>

<p align="center">
  <strong>按 <kbd>Tab</kbd> 采纳后特写</strong> — 灰字转为可编辑黑色草稿、发送按钮高亮，改完再发由你决定
</p>
<p align="center">
  <img src="./assets/screenshot-tab-accepted.png" alt="按 Tab 采纳后的输入框特写" width="92%" />
</p>

### ⚙️ 设置与预测质量面板（设置 → 自动补全）

<table>
  <tr>
    <th width="50%">个性化 + 模型与策略</th>
    <th width="50%">预测质量（含展开统计明细）</th>
  </tr>
  <tr>
    <td valign="top"><img src="./assets/screenshot-settings.png" alt="设置界面：个性化与模型策略" width="100%" /></td>
    <td valign="top"><img src="./assets/screenshot-stats.png" alt="设置界面：预测质量与展开统计明细" width="100%" /></td>
  </tr>
</table>

---

## 🙏 项目来源与致谢

> **🌟 致谢原作者**：本项目基于 [@xKahnx](https://github.com/xKahnx) 的开源项目 **[xKahnx/dsh-codex-like-composer-autocomplete](https://github.com/xKahnx/dsh-codex-like-composer-autocomplete)**（`v0.8.3`，MITNC-1.0 协议）创建，并作为 `dsh-autocomplete-desktop` 在 npm 独立发布和维护。
>
> 由衷感谢原作者在上下文预算分配、输入来源追踪（`⟦…⟧`）、防自模仿机制、主动留空（`NO_PREDICTION`）与高覆盖测试上的扎实工作！
>
> - 🎨 图标致谢：[Lucide](https://lucide.dev/)（`MessageSquareText`，遵循 [ISC 许可](./docs/THIRD-PARTY.md)）
> - 🧩 生态致谢：[DeepSeek Harness (DSH)](https://github.com/awesome-dsh-plugin/awesome-dsh-plugin) 插件体系与社区
> - 💡 灵感注记：关于何时留空、如何区分手打内容与采纳建议的设计，参考了原项目的一次 ChatGPT 文本预测对照实验与提示词评审

---

## ✨ 效果一览与核心亮点

> 🥾 助手刚列出三条徒步路线，空输入框里浮现出一句灰字：
>
> *按难度排一下。*
>
> 按下 <kbd>Tab</kbd> 填入草稿，把「难度」改成「车程」再发送；下一轮预测会自动参考你真正发出的内容。

- 💬 **轻量灰字提示**：仅在空输入框显示一行预测；<kbd>Tab</kbd> 填入可编辑草稿，<kbd>Esc</kbd> 一键忽略，直接打字自动隐藏，绝不自动发送；支持中/英/日/韩语言自动提示。
- 🧠 **近期问答 + 本地短记忆**：默认带入最近 **3 轮**完整问答与此前最多 **6 轮**的本地摘录（不额外调模型压缩），兼顾连贯性与成本。
- ✍️ **尊重你的手打意图**：用内部标记 `⟦…⟧` 区分「手打 / 原样采纳 / 改写后采纳」，降低复读倾向，也不会把助手的提议当成你的决定或授权；可选开启「本地表达偏好」（默认关闭，仅存汇总数字）。
- 🤫 **拿不准就留空**：对话结束、方向发散或不确定时主动沉默（`NO_PREDICTION`），不硬凑废话、不报错。
- 📊 **本地统计与隐私面板**：在设置页直观查看有效采纳率、完全重写率、预测赶上率、平均延迟、Token 用量、规则过滤明细与密钥脱敏拦截次数，支持一键导出汇总统计 JSON（不含提示词、建议原文或聊天内容）。
- 🪶 **零第三方依赖 & 跨平台 & SSE 实时推送**：Host 采用清晰模块化 ESM（纯 Node.js 内置模块），通过同源 SSE 即时推送建议（自动回退动态轮询），支持 **macOS / Windows / Linux** 的 DSH Desktop。

---

## 🚀 快速开始

### 方式一　从 npm 安装到 DSH Desktop

打开一次 DSH Desktop，让应用初始化桌面配置。可以在「插件 → 添加插件」中按 npm 包名 `dsh-autocomplete-desktop` 安装。若已通过本地链接安装，请先核对代码来源，避免重复安装。

如用命令行，先在 Desktop 中安装其自带的 `dsh` 命令，**完全退出 Desktop 后**再运行以下命令。通过 npm 单独安装的 `dsh` 无权修改 Desktop 配置。若有多个同名命令，可用 macOS / Linux 的 `type -a dsh` 或 PowerShell 的 `Get-Command dsh -All` 检查实际路径。详见 [DSH Desktop 官方说明](https://github.com/deepseek-ai/deepseek-harness/blob/master/apps/desktop/README.md)。

```bash
dsh plugin --profile desktop add dsh-autocomplete-desktop
```

重新打开 Desktop，在「插件 → 我的」确认「自动补全」、蓝色气泡、版本和运行状态。若需要特定版本，请在包名后追加 `@版本号`，使用 [已发布的版本](https://www.npmjs.com/package/dsh-autocomplete-desktop?activeTab=versions)。

### 方式二：让 DSH 帮你自动安装

<details>
<summary>📋 展开复制安装指令，直接发给 DSH</summary>

```text
请先读 docs/INSTALL.md，帮我安装这个 DSH Desktop 插件：
https://github.com/wphhyan/dsh-autocomplete-desktop
请核对版本和现有配置，备份 profile 后再安装。安装完成后确认版本，说明设置入口和额外模型用量。
首次启用或更改偏好前，请先问我。
```

</details>

### 方式三：本地源码安装（macOS / Windows / Linux）

适合二次开发或离线部署，完整步骤（含 `plugin_manager`、符号链接 / Windows Junction 方式）见 👉 **[安装指南](./docs/INSTALL.md)**。

### 🎯 启用与使用

1. **开启开关**：点击输入框左侧工具栏的 💬 **「已开启 / 已暂停」气泡按钮**（可按会话暂停/恢复，多窗口同步；灰字出现时悬停可查看本次命中的服务商与模型），或进入 **设置 → 自动补全**（新装默认关闭）。
2. **等待补全**：助手正常回复结束后，保持输入框为空，有合适建议时即出现灰字；点击旁边的 🔒 **「隐私」** 按钮可锁定隐私会话（停止本插件预测与学习并清空缓存，退出后亦不回填历史）。
3. **快捷操作**：<kbd>Tab</kbd> 全部采纳 · <kbd>Ctrl/Alt/⌘</kbd> + <kbd>→</kbd> 采纳前半句 · <kbd>Esc</kbd> 忽略本条 · 直接打字隐藏灰字（撤销回空框或删空草稿可撤回采纳记录并重新看到仍有效的建议）。

## ⌨️ 快捷键一览

| 快捷键 | 作用 | 说明 |
| :--- | :--- | :--- |
| <kbd>Tab</kbd> | 全部采纳 | 将完整灰字填入可编辑草稿，不会自动发送 |
| <kbd>Ctrl/Alt/⌘</kbd> + <kbd>→</kbd> | 逐段采纳 | 按短语/分句切入前半句，光标保持在末尾时可连续按多次逐段填完；移到中间后自动让回系统光标移动 |
| <kbd>Esc</kbd> | 忽略建议 | 立即收起本轮灰字或错误提示（可在设置中关闭） |
| <kbd>Cmd/Ctrl</kbd> + <kbd>Z</kbd> | 撤销采纳 | 撤销回空输入框后自动撤回本次采纳记录，灰字仍可再次采纳 |

---

## 🧠 预测会参考哪些内容？

默认**只看当前会话**，不跨会话读取。假设刚聊完第 10 轮，下一次预测会这样取材：

| 对话范围 | 用途 | 默认上限 |
| :--- | :--- | ---: |
| 🟢 **第 8–10 轮** | 最近 3 轮完整问答，长消息保留首尾 | `3600` 字符 |
| 🟡 **第 2–7 轮** | 再往前最多 6 轮本地摘录，优先保留你的原话 | `600` 字符 |
| ⚪ **第 1 轮与其他会话** | 不参与本次预测 | — |

- 📝 **短记忆**会把每轮约 3/4 篇幅留给用户原话，完全在本地截取，无需额外调用模型，仅随近期问答一起发送（两段上限均包含标签与换行）。
- 🛡️ **更重视手打纠正**：例如你刚说过「先别发」，即使助手提议发送，插件也会尽量拦截「好，发吧」这类建议，并抑制复读近期采纳过的长句。规则有局限，发送前请确认草稿。

<details>
<summary>🔍 按过 Tab 或重启 DSH 后，插件如何区分内容来源？</summary>

- **来源追踪**：发送后，插件会比对实际消息与曾采纳的建议，内部标记「手打」「采纳未改」「采纳后修改」，篇幅允许时用 `⟦…⟧` 标出沿用的建议片段。标记仅用于下一次预测，不会改动你的聊天记录。
- **批注保护**：若确认原文来自 `Tab`，且末尾仅追加括号内的拒绝、疑问或犹豫，插件会跳过本轮预测，后续仅摘录你的手打批注。
- **重启恢复**：开启「打开会话时自动补全」后，重启 DSH 或切换历史会话时可从该会话日志重建上下文（历史消息来源标为未知）；关闭该项则仅从新完成的问答开始积累。

</details>

---

## ⚙️ 设置项

同一会话的多个窗口共享心跳计算，每个窗口仍会收到完整状态，漏掉撤销或隐私切换时可在下一次心跳同步。设置页隐藏时暂停刷新，可见时每 5 秒检查一次，未变化的配置和统计无需重新下载。

可在 **设置 → 自动补全**（精简为「个性化 / 模型与策略 / 预测质量」三个板块）或 **插件详情页** 中实时调整。升级会保留已有偏好，仅缺失项使用默认值；连接同一宿主的多个窗口会自动同步预测设置。

| 设置项 | 默认值 | 说明 |
| :--- | :---: | :--- |
| 🔘 **启用自动补全** | 关 | 关闭后本窗口立即撤下灰字。停用未确认时请重试，其他窗口仍可能继续请求 |
| ⌨️ **按 Esc 忽略建议** | 开 | 关闭后由 DSH 自行处理 <kbd>Esc</kbd>（更接近 Codex 行为） |
| 📂 **打开会话时自动补全** | 开 | 首次打开已有已完成问答的会话（含重启后）时自动预测一次 |
| 🔢 **上下文轮数** | `3 轮` | 可选 `1–5` 轮，共用 `maxInputChars` 字符上限 |
| 🗂️ **短记忆（本会话早期摘要）** | 开 | 关闭后只发送选定的近期问答，减少输入 token |
| 🤖 **预测模型与测试（免重启）** | 自动 | 默认跟随当前会话模型，也可下拉固定更轻快的模型；旁附一键「测试连接」按钮验证可用性与延迟，不计入统计 |
| 🧠 **思考强度（免重启）** | 自动（深度优先中档，其他优先最低开销） | 预测时的思考强度：`auto` / `none` / `low` / `medium` / `high`，保存至 `~/.dsh/composer-autocomplete-config.json`；不支持时自动回退至最低可用档 |
| ⏱️ **运行参数（免重启）** | `25000 ms` / `4` 候选 | 在「模型与策略」内调整单次超时上限（`100–120000 ms`）与失败回退候选数（`1–4`） |
| 🛡️ **发送前脱敏** | 开 | 在本地把常见密钥/令牌替换为 `[REDACTED]`，并在统计面板记录纯数字「密钥脱敏拦截」次数 |
| 📤 **规则过滤与导出** | — | 展开「预测质量」可查看规则过滤明细（角色前缀、意图冲突、复读旧建议等），并一键「导出统计 JSON」下载汇总统计摘要（含模型/分组标识，不含对话原文） |

---

## 🔒 隐私、费用与排错

多窗口只提交编辑过的配置项。遇到同一项冲突，请核实新值后再决定是否重新保存。配置文件读取失败时预测暂停。请检查文件后在设置中重新读取。详见[恢复步骤](./docs/INSTALL.md#故障恢复)。

- 🔐 **发送内容与脱敏**：仅读取当前会话已完成问答的**纯文本**，发送前默认在本地将常见 API key/Token 替换为 `[REDACTED]`（可在设置中关闭）；自动排除未发送草稿、推理（Reasoning）块、工具参数和图片。自动模式优先读取当前会话的模型。无法确认服务商时默认暂停，只有明确选择「允许跨服务商」才会从目录另选服务商。固定模型仍然优先。
- 💳 **费用提示**：单次预测最多尝试 **4 个**候选模型。每个收到请求的服务商都可能产生费用（包含主动留空、取消或超时的请求），开启前请确认允许接收对话的模型服务商。
- 📊 **统计隐私**：统计文件（默认 `~/.dsh/composer-autocomplete-stats.json`）**只存数字计数**，绝不记录提示词、建议正文、聊天内容或会话 ID。口径说明见 [对照实验与统计口径](./docs/EXPERIMENT.md)。

<details>
<summary>🩺 没有灰字或出现红点怎么排查？</summary>

- **没有灰字（无红点）**：输入框已有文字、上一轮回答未正常完成，或模型拿不准主动留空（`ABSTAIN`）都会保持空白，属于正常行为，不会触发报错或重试。
- **工具栏气泡出现红点或输入框出现 `⚠` 时**，请按提示核对模型、登录状态和额度。v1.1.1 起，服务商的报错原文不会显示在输入框或悬浮提示中。按 <kbd>Esc</kbd> 可收起当前提示。详见[排错指南](./docs/INSTALL.md)。
- **实时诊断接口**：访问同源 `GET /composer-autocomplete/status` 可查看当前会话模型来源、状态、耗时与错误码（含会话标识，请勿直接公开）。

</details>

<details>
<summary>🛠️ 高级配置（模型指定、超时与统计文件）</summary>

编辑插件目录下的 [cordis.patch.yml](./cordis.patch.yml) 中已有的 `config` 段，**完全退出并重开 DSH** 后生效：

| 配置键 | 默认值 | 说明 |
| :--- | :--- | :--- |
| `provider` · `model` | `auto` | 跟随会话模型。默认不向未知服务商发送对话 |
| `strategy` | `balanced` | 设置页可选极速（`fast`）、均衡、深度（`deep`）。[策略细节](./docs/EXPERIMENT.md) |
| `reasoningEffort` | `auto` | 预测时的思考强度：`auto` / `none` / `low` / `medium` / `high`；界面保存的偏好优先 |
| `maxOutputTokens` | `512` | 单次候选输出上限；触发上限截断的内容会被丢弃 |
| `maxSuggestionChars` | `120` | 单条灰字建议的最大字符数 |
| `maxInputChars` | `3600` | 近期完整问答的总字符上限 |
| `contextTurns` | `3` | 最近 `1–5` 轮（界面保存的偏好优先） |
| `memory` | `true` | 是否开启短记忆（界面保存的偏好优先） |
| `memoryChars` · `memoryRounds` | `600` · `6` | 早期短记忆的总字符上限与轮数上限 |
| `timeoutMs` | `25000` | 整次预测的总超时毫秒数（含目录查询与回退） |
| `statsFile` | `~/.dsh/composer-autocomplete-stats.json` | 设为 `false` 或空串则仅在内存中统计 |

```yaml
config:
  provider: <provider id>
  model: <model id>
  maxOutputTokens: 512
```

<sub>指定模型请使用已在 DSH 登记的真实 ID。1.0.1 起，失败回退范围默认仅首选模型。设置页可改为同一服务商或允许跨服务商，后者可能将上下文发给其他服务商。关闭总开关会清除内存中的问答。重新启用且允许打开会话预测时会重新读取历史。</sub>

</details>

---

## ❓ 常见问题（FAQ）

<details>
<summary><b>1. 刚装完为什么没有看到灰字？</b></summary>

为避免安装后立刻产生额外模型调用，插件**默认关闭**。请先点击输入框左侧的 💬 对话气泡开启（或到 **设置 → 自动补全** 打开总开关），保持输入框为空并在上一轮助手回复正常完成后等待即可。如果仍不确定是否连通，可在 **模型与策略** 中点击 **「测试连接」**。

</details>

<details>
<summary><b>2. 怎么切换成更快、更便宜的模型？</b></summary>

打开 **设置 → 自动补全 → 模型与策略**，下拉选择任意轻量模型（或把策略切为「极速」、思考强度切为「关闭思考 / 低」），**保存即生效，无需重启**。修改后可点旁边的 **「测试连接」** 实测延迟与可用性（该探针不写入统计或会话状态）。

</details>

<details>
<summary><b>3. <code>Tab</code> 和 <code>Ctrl/Alt/⌘ + →</code> 有什么区别？</b></summary>

- <kbd>Tab</kbd>：一次性填入整句建议（不会自动发送）。
- <kbd>Ctrl/Alt/⌘</kbd> + <kbd>→</kbd>：按分句/短语**逐段采纳**。只要光标停留在草稿末尾，可以**连续按多次**直到填完整句；如果你把光标移到草稿中间或手动改写了内容，快捷键会自动让回系统原生移动，不抢键盘操作。

</details>

<details>
<summary><b>4. 「暂停」「隐私会话」「密钥脱敏」有什么区别？</b></summary>

- **暂停**：保留当前会话上下文，只是暂时不发起预测，恢复后可继续利用之前的问答。
- **隐私会话**（输入栏锁图标）：停止本插件的预测与学习，并清空该会话的插件缓存；退出后仅从新一轮开始，即使重启也不回填历史。
- **密钥脱敏**（默认开）：发给预测模型前在本地把常见 API key、Token、数据库连接串密码替换为 `[REDACTED]`，并在统计面板记录纯数字拦截次数，不保存任何原文。

</details>

<details>
<summary><b>5. 升级到 <code>2.4.0+</code> 后旧配置和统计会丢失吗？</b></summary>

不会。旧版配置文件与统计文件中遗留的价格、汇率、币种或每日预算字段在读取时会被静默忽略，已有模型选择、偏好和历史统计全部保留。你也可以随时在「预测质量」面板点击 **「导出统计 JSON」** 备份汇总统计摘要。

</details>

---

## 🧪 开发与测试

本项目零外部运行时依赖，在仓库根目录使用 **Node.js 18+** 即可运行基础检查和单元测试。

编辑 `client/` 下的源码后，运行 `npm run build:client` 并一同保留生成的 `client.js`。直接安装现成版本无需构建。

```bash
npm run check
npm test
```

打包验收另需两个测试依赖和系统的 `tar`。以下命令在临时目录解包验证，无需登录或发布。

```bash
npm install --no-save --package-lock=false --ignore-scripts semver@7.8.6 yaml@2.9.1
npm run test:package
```

测试套件覆盖宿主事件、客户端槽位与快捷键、稳定性与超时边界、多窗口偏好同步、来源比对与上下文预算控制。

### 自动发布（npm OIDC Trusted Publishing）

本仓库通过 [.github/workflows/publish.yml](./.github/workflows/publish.yml) 使用 **npm OIDC Trusted Publishing** 自动发包并创建 GitHub Release，**不要在本地直接运行 `npm publish`**。发版步骤：

1. 更新 `package.json` 版本号与 `CHANGELOG.md`，提交并推送到 `main`。
2. 推送与版本号一致的标签（如 `git tag v2.4.7 && git push origin v2.4.7`），GitHub Actions 会自动校验版本、运行检查与测试并发布到 npm。

📚 延伸阅读：[🏗️ 架构与接口](./docs/ARCHITECTURE.md) · [🧪 对照实验](./docs/EXPERIMENT.md) · [📥 安装指南](./docs/INSTALL.md) · [🐛 提交 Issue](https://github.com/wphhyan/dsh-autocomplete-desktop/issues)

---

## 📜 许可证

[![License: MITNC-1.0](https://img.shields.io/badge/License-MITNC--1.0-2563eb.svg?style=flat-square)](./LICENSE)
[![Icons: Lucide ISC](https://img.shields.io/badge/Icons-Lucide%20ISC-0ea5e9.svg?style=flat-square)](./docs/THIRD-PARTY.md)

本项目采用 **[MIT + NO CLAUDE（MITNC-1.0）](./LICENSE)** 协议 © 2026 xKahnx, wphhyan。  
上游项目：[xKahnx/dsh-codex-like-composer-autocomplete](https://github.com/xKahnx/dsh-codex-like-composer-autocomplete)（MITNC-1.0）。

- 第 2 条不向 Anthropic、其关联方及条款列明的其他主体授予许可。独立用户为自己使用项目时，仍可自行选择工具（包括 Claude），但这不授予 Anthropic 保留代码、训练模型或进行评测的权利。再分发与衍生作品请保留版权、许可声明及第 2 条。
- 内嵌的 Lucide 图标（`MessageSquareText`）沿用上游 **ISC** 许可，详见 [docs/THIRD-PARTY.md](./docs/THIRD-PARTY.md)。
