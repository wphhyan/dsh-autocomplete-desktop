# 安装说明（给 DSH / 其他 AI 宿主看的版本）

> 这份文档写给**被用户要求安装本插件的 DSH（或别的 AI 助手）**，也适合人类阅读。
> 如果你就是那位用户：把仓库地址或 Release 里的压缩包交给你的 DSH，让它先读完这份文档再动手。

## 给安装助手的任务清单

1. 确认环境并找到插件目录（解压 zip 或克隆仓库）。
2. 按下面的步骤安装到用户的 DSH Desktop。
3. 验证插件已加载。
4. **安装完成后，必须主动向用户交代默认值、费用与可选项**（见第 3 节），并询问是否现在调整。不要装完就沉默。

---

## 1. 前提与环境

- 目标：**DSH Desktop**（支持 **macOS / Windows / Linux**，Web UI 桌面端）。profile 目录通常是 `~/.dsh/profiles/desktop`（Windows 为 `%USERPROFILE%\.dsh\profiles\desktop`）。
- 正式版见 [npm 上的 dsh-autocomplete-desktop](https://www.npmjs.com/package/dsh-autocomplete-desktop)。要试用尚未发布的源码，请使用方式 B，以该目录 `package.json` 中的 `version` 为准。
- **零第三方依赖**：Host 只用 Node 内置模块，Client 只从浏览器模块表取 `react`。不需要 `npm install`，不需要构建步骤，不要修改 DSH 安装目录本身。
- 可通过 **DSH CLI** 从 npm 安装，或从 [仓库](https://github.com/wphhyan/dsh-autocomplete-desktop) 克隆源码本地链接。
- 运行测试需要 Node.js 18+（可选）。

## 2. 安装步骤

### 方式 A　从 npm 安装到 Desktop

打开一次 DSH Desktop，让应用初始化桌面配置。可以在「插件 → 添加插件」中按 npm 包名 `dsh-autocomplete-desktop` 安装。若已通过本地链接安装，请先核对代码来源，避免重复安装。

如用命令行，先在 Desktop 中安装其自带的 `dsh` 命令，**完全退出 Desktop 后**再运行以下命令。通过 npm 单独安装的 `dsh` 无权修改 Desktop 配置。若有多个同名命令，可用 macOS / Linux 的 `type -a dsh` 或 PowerShell 的 `Get-Command dsh -All` 检查实际路径。详见 [DSH Desktop 官方说明](https://github.com/deepseek-ai/deepseek-harness/blob/master/apps/desktop/README.md)。

```bash
dsh plugin --profile desktop add dsh-autocomplete-desktop
```

重新打开 Desktop，在「插件 → 我的」确认「对话预测」、蓝色气泡、版本和运行状态。若需要特定版本，请在包名后追加 `@版本号`，使用 [已发布的版本](https://www.npmjs.com/package/dsh-autocomplete-desktop?activeTab=versions)。

### 方式 B：本地源码链接安装（适合开发或离线环境）

1. **放置插件目录**：把仓库克隆或解压到一个**固定目录**，例如 `~/plugins/dsh-autocomplete-desktop`（Windows 如 `D:\plugins\dsh-autocomplete-desktop`，不要放临时目录，DSH 通过 `link:` 指向它）。目录内应直接看到 `package.json`、`index.js`、`client.js`、`cordis.patch.yml`。

2. 完全退出 Desktop，再**备份 profile 文件**（在 `~/.dsh/profiles/desktop` 或 `%USERPROFILE%\.dsh\profiles\desktop` 下）：`package.json`、`cordis.patch.yml`、`pnpm-lock.yaml`。

3. **登记 bundle**（路径按实际替换，JSON 中使用正斜杠）：
   - 在 profile 的 `package.json` → `dependencies` 中添加：
     ```json
     "dsh-autocomplete-desktop": "link:/path/to/dsh-autocomplete-desktop"
     ```
   - 在 profile 的 `package.json` → `dsh.profile.bundles` 数组末尾追加：
     ```json
     "dsh-autocomplete-desktop"
     ```
   - 如果该 DSH 提供 Creator 模式的 `plugin_manager`（`install_bundle`），可直接传入本地插件目录绝对路径，效果等价，可跳过手动编辑。

4. **建立目录链接**（先确认已有链接目标，已有同名目录时不要直接覆盖；缺少 `node_modules` 时先创建）：

   - **macOS / Linux**：
     ```bash
     mkdir -p ~/.dsh/profiles/desktop/node_modules
     ln -s ~/plugins/dsh-autocomplete-desktop ~/.dsh/profiles/desktop/node_modules/dsh-autocomplete-desktop
     ```
   - **Windows (PowerShell)**：
     ```powershell
     $Plugin = "D:\plugins\dsh-autocomplete-desktop"
     $Local = "$env:USERPROFILE\.dsh\profiles\desktop\node_modules"
     if (!(Test-Path -LiteralPath $Local)) { New-Item -ItemType Directory -Path $Local }
     $Link = Join-Path $Local "dsh-autocomplete-desktop"
     New-Item -ItemType Junction -Path $Link -Target $Plugin
     ```

5. **完全退出并重新打开 DSH Desktop**（不是只刷新页面）。插件作为 bundle 在启动时加载。

6. **如果用户以前装过旧名字**（例如 `@local/dsh-codex-like-composer-autocomplete` 等旧包名或旧目录联接），请先让用户确认，再把旧条目从 `dependencies`、`dsh.profile.bundles` 和 `node_modules` 中清理掉，避免重复或加载到旧代码。本地存储键没有改。

7. **验证**：
   - 左侧「插件」里出现 **对话预测**（Next Message Autocomplete）和蓝色气泡图标，版本与安装目标一致，状态运行中；
   - 插件详情页的简短说明下方、包含的组件上方，直接有 **启用自动补全 / 按 Esc 忽略建议 / 打开会话时自动补全 / 短记忆（本会话早期摘要） / 密钥脱敏 / 本地表达偏好** 六个开关、`1–5 轮` 上下文选择器，以及下方「预测质量（今日）」统计面板；
   - 输入框左侧工具行有对话气泡按钮。经用户同意开启后，用测试会话检查首轮灰字、Tab 填入可编辑草稿和 Esc 忽略。模型可能主动留空。
   - 可选自检：有测试目录的源码包可运行 `npm run check` 和 `npm test`。

## 3. 装好后说明默认值和费用

初次使用总开关默认关闭。升级保留已保存的偏好，只有缺失项才采用新默认值。请说明实际版本和已验证的范围，再询问是否需要改变设置。可以参考下面这段话。

> 打开对话气泡按钮后，每轮正常回复结束时，插件会额外请求模型猜下一句。最多尝试 4 个候选，失败回退、超时和留空也可能计费。只在空输入框显示灰字。Tab 只填草稿，发送前可以改。Esc 默认忽略。
>
> 首次打开有已完成问答的会话也会尝试预测，这项默认开启。关掉后只等新回复。默认使用本会话最近 3 轮，可选 1–5 轮，合计最多 3600 个字符。短记忆默认开，再往前最多取 6 轮，共 600 个字符以内，可以单独关掉。摘要由插件在本地摘录，更多预测输入可能增加费用。
>
> 需要现在启用或调整吗？之后也可以在插件详情页或「设置 → 自动补全」里修改。

预测使用当前会话已完成问答的文本。只要调用了远程候选，内容就可能发给对应服务商。插件的汇总统计保存在本机。关于窗口同步、候选选择、留空和费用，见 [使用说明](../README.md)。

## 4. 非 deepseek-account 用户：怎么改 provider / model

插件**不要求**用户登录 DeepSeek 账号。自 `0.9.0` 起，**推荐直接在「设置 → 自动补全 → 模型与策略」里选择预测模型，在「价格与限额」里填写单价**——保存后会持久化到 `~/.dsh/composer-autocomplete-config.json`，**立即生效、无需重启、升级不覆盖**。

如果需要通过配置文件设置团队默认值，也可以按下面修改 `cordis.patch.yml`：

1. **找到要改的文件**：插件目录（DSH 的 `link:` 指向的**实际文件夹**，不是 profile 的 `node_modules` 联接）里的 `cordis.patch.yml`。
2. 打开它，找到 `config:`，把 `provider` 和 `model` 改成**具体值**（两者都填；只填一个而另一个留 `auto` 虽然支持，但不推荐）：

   ```yaml
   - insert:
       - id: composer-autocomplete
         name: 'dsh-autocomplete-desktop'
         config:
           provider: <你的 provider id>   # 改成具体值
           model: <你的 model id>         # 改成具体值
           maxOutputTokens: 512           # 爱先思考的模型可适当调大
           maxSuggestionChars: 120
           maxInputChars: 3600
           contextTurns: 3
           memory: true
           memoryRounds: 6
           memoryChars: 600
           timeoutMs: 25000
   ```

3. **这两个值怎么填**：
   - `provider` 是用户 DSH 里模型路由的 **provider id**（在你的 DSH 模型设置 / 模型选择器里显示的提供商标识），填它本身，**不是**官网域名、也不是 API 地址。
   - `model` 是那个 provider 下**真实可调用的 model id**（就是平时聊天选用模型时的标识）。不要凭猜测写名字；照 DSH 模型设置里的原样抄。
   - 如果不知道自己 DSH 的 id，先**什么都别改，保持 `auto`**：插件会自动用当前会话正在用的模型，通常无需任何配置。
   - API key / 登录凭证仍然填在用户 DSH 自己的模型或提供商设置里，插件不读取、不保存，也不要写进 `cordis.patch.yml`。
   - 默认只使用首选模型，设置页可选择同服务商或跨服务商回退。请先确认可接收对话内容的服务范围。
4. **保存后完全重启 DSH Desktop**（改了 Host 配置只刷新页面不够）。
5. **验证**：打开「启用自动补全」，完成一轮对话看是否出现灰字。若仍不行：
   - 看空输入框的 `⚠` 提示，按 `Esc` 可收起。本版显示处理建议，隐藏服务商的错误原文。
   - 同源接口 `GET /composer-autocomplete/status` 的 `sessions[].error` 是错误码。`errorModel` 标识对应的候选，`resolved` 是实际成功的模型及来源（`config` / `session` / `catalog`），`sessionModel` 是当前会话记录的模型。
   - `NO_MODEL` 或 `MODEL_UNAVAILABLE` 时核对模型和服务商 ID，`AUTH_FAILED` 时检查登录状态与密钥，`ACCOUNT_QUOTA` 时检查服务商余额，`RATE_LIMITED` 时稍后重试。`DAILY_CALL_LIMIT` 和 `DAILY_BUDGET` 表示触发了插件本机限制。`ABSTAIN` 表示主动留空。
   - 对于第三方/本地模型：确保用户 DSH 本身能正常对话调用它；有些推理模型会先消耗很多 token 思考，如果总是没有文字建议，把 `maxOutputTokens` 调到 `1024` 左右再重启。
   - 想看预测质量：打开设置页或插件详情页下方的「预测质量（今日）」；接口 `GET /composer-autocomplete/stats`。要显示每千次预测成本，在 `cordis.patch.yml` 填 `priceInputPerM` / `priceOutputPerM` / `priceCacheReadPerM`（每百万 token 单价）。短记忆对照测试方法见 [EXPERIMENT.md](./EXPERIMENT.md)。

## 5. 常见问题

| 现象 | 处理 |
|---|---|
| 插件列表里看不到 / 还在显示旧名字 | 确认 profile 的 `dependencies`、`dsh.profile.bundles` 与 Junction 都指向新包名和新目录，然后**完全退出并重开** DSH |
| 开关在设置里但没在插件详情页 | 重启 DSH 并核对插件版本。插件详情页应注册 `plugins.bundle.config` |
| 开关打开但一直不出灰字 | 输入框必须是空草稿；助手上一轮要正常完成；看输入框是否有 `⚠` 提示，或查 `/composer-autocomplete/status` 的 `error`。默认 `auto` 会用当前会话模型；若手动指定了 `provider` / `model`，按第 4 节核对 id 并重启 |
| 空输入框出现 `⚠ 自动补全暂不可用：…` / 对话气泡按钮有红点 | 查看提示并按第 4 节检查模型、登录状态和额度。按 `Esc` 可收起 |
| 出现灰字但不是想要的风格 | 让用户到插件详情页或设置里调整开关即可，无需改代码 |
| 用户想彻底卸载 | 移除 profile `dependencies` 与 `dsh.profile.bundles` 里的 `dsh-autocomplete-desktop`，删除 `node_modules\dsh-autocomplete-desktop` 下对应 Junction，重启；可选删除插件目录 |

### 故障恢复

- 提示未确认停用时，本窗口会撤下灰字。请恢复连接并点击重试，直到宿主确认。其他窗口仍可能发起调用。
- `NO_SESSION_MODEL` 表示无法确认会话服务商。请等待下一轮或手动指定可信模型。除非允许对话内容发给其他服务商，否则保持「仅首选模型」或「同一服务商」。
- 配置读取失败时暂停预测并保护原文件。检查 `~/.dsh/composer-autocomplete-config.json` 的权限和内容，再点「重新读取配置和统计」。确认原件损坏且无法修复时，可两次确认备份并恢复默认配置。请重新核对模型和限额后再使用。
- 统计读取失败时暂停写盘，设有每日调用或预算限制时也暂停调用。修复或还原 `~/.dsh/composer-autocomplete-stats.json` 后再重读。未设置限额时本次运行仍可预测，恢复后合并这段时间的内存计数。文件仍不可读时不要清空统计。

## 6. 更新插件后

升级时请同时更新宿主（含 `src/*.js`）、客户端、语言文件和配置，保留自己的模型与价格设置。完全退出并重启 DSH，避免旧窗口继续使用旧脚本。请在插件页核对实际轮数和短记忆开关。

- 修改 `client/` 源码后，在仓库根目录运行 `npm run build:client`，将生成的 `client.js` 同步至安装目录再刷新页面。
- 改了 `index.js` / `cordis.patch.yml` / `locale`：重启 DSH Desktop。
- 偏好键 `dsh-composer-autocomplete:enabled` 和 `dsh-composer-autocomplete:prefs`、路由 `/composer-autocomplete/*` 保持稳定。
