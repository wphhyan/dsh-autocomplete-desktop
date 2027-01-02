# 安装说明

这份文档写给受托安装本插件的 DSH 或其他 AI 助手，也供用户手动安装参考。用户可以将仓库地址或 Release 压缩包交给 DSH，让它先读完本文再操作。

## 给安装助手的任务清单

1. 确认环境并准备好插件目录，解压压缩包或克隆仓库。
2. 按下文步骤安装到用户的 DSH Desktop。
3. 验证插件已加载。
4. 安装完成后，按第 3 节向用户说明默认值、费用和可选项，并询问是否需要调整。

---

## 1. 前提与环境

- 目标宿主为 DSH Desktop，支持 macOS、Windows 和 Linux。profile 目录通常位于 `~/.dsh/profiles/desktop`，Windows 为 `%USERPROFILE%\.dsh\profiles\desktop`。
- 正式版发布在 [npm](https://www.npmjs.com/package/dsh-autocomplete-desktop)。试用未发布源码时使用方式 B，版本号以该目录 `package.json` 的 `version` 为准。
- 插件零第三方运行时依赖。宿主只使用 Node.js 内置模块，客户端从浏览器模块表加载 `react`，无需 `npm install` 或构建步骤，不要修改 DSH 安装目录本身。
- 可通过 DSH CLI 从 npm 安装，或从 [GitHub 仓库](https://github.com/wphhyan/dsh-autocomplete-desktop) 克隆源码本地链接。
- 运行测试需要 Node.js 18 及以上版本。

## 2. 安装步骤

### 方式 A：从 npm 安装到 Desktop

先打开一次 DSH Desktop 初始化桌面配置，然后在界面依次进入「插件」和「添加插件」，输入包名 `dsh-autocomplete-desktop` 安装。如果此前用本地链接安装过，先核对代码来源，避免重复安装。

使用命令行时，先在 Desktop 中安装自带的 `dsh` 命令，完全退出 Desktop 后再运行下面的命令。通过 npm 单独安装的 `dsh` 无权修改 Desktop 配置。机器上有多个同名命令时，在 macOS 或 Linux 中运行 `type -a dsh`，在 PowerShell 中运行 `Get-Command dsh -All` 核对路径，详见 [DSH Desktop 官方说明](https://github.com/deepseek-ai/deepseek-harness/blob/master/apps/desktop/README.md)。

```bash
dsh plugin --profile desktop add dsh-autocomplete-desktop
```

重新打开 Desktop，在「插件」的「我的」列表中确认「自动补全」、蓝色气泡图标、版本和运行状态。安装特定版本时在包名后追加 `@版本号`，可用版本见 [npm 版本列表](https://www.npmjs.com/package/dsh-autocomplete-desktop?activeTab=versions)。

### 方式 B：本地源码链接安装

适用于二次开发或离线环境：

1. 将仓库克隆或解压到固定目录，例如 `~/plugins/dsh-autocomplete-desktop` 或 `D:\plugins\dsh-autocomplete-desktop`。不要放在临时目录，DSH 会通过 `link:` 持续指向它。目录根部应包含 `package.json`、`index.js`、`client.js` 和 `cordis.patch.yml`。
2. 完全退出 Desktop，备份 profile 目录（`~/.dsh/profiles/desktop` 或 `%USERPROFILE%\.dsh\profiles\desktop`）下的 `package.json`、`cordis.patch.yml` 和 `pnpm-lock.yaml`。
3. 登记 bundle，JSON 路径统一使用正斜杠：
   - 在 profile 的 `package.json` 的 `dependencies` 中添加：
     ```json
     "dsh-autocomplete-desktop": "link:/path/to/dsh-autocomplete-desktop"
     ```
   - 在 `dsh.profile.bundles` 数组末尾追加：
     ```json
     "dsh-autocomplete-desktop"
     ```
   - 如果 DSH 提供 Creator 模式的 `plugin_manager`（`install_bundle`），直接传入本地插件目录绝对路径即可，无需手动编辑。
4. 建立目录链接。先检查是否已有同名目录或链接，不要盲目覆盖，缺少 `node_modules` 时先创建：
   - macOS 与 Linux：
     ```bash
     mkdir -p ~/.dsh/profiles/desktop/node_modules
     ln -s ~/plugins/dsh-autocomplete-desktop ~/.dsh/profiles/desktop/node_modules/dsh-autocomplete-desktop
     ```
   - Windows PowerShell：
     ```powershell
     $Plugin = "D:\plugins\dsh-autocomplete-desktop"
     $Local = "$env:USERPROFILE\.dsh\profiles\desktop\node_modules"
     if (!(Test-Path -LiteralPath $Local)) { New-Item -ItemType Directory -Path $Local }
     $Link = Join-Path $Local "dsh-autocomplete-desktop"
     New-Item -ItemType Junction -Path $Link -Target $Plugin
     ```
5. 完全退出并重新打开 DSH Desktop，不能只刷新页面，因为 bundle 在启动阶段加载。
6. 如果此前安装过旧包名（例如 `@local/dsh-codex-like-composer-autocomplete`）或旧目录链接，先请用户确认，再从 `dependencies`、`dsh.profile.bundles` 和 `node_modules` 中清理旧条目。本地存储键未变。
7. 按以下清单验证：
   - 左侧「插件」列表中出现「自动补全」和蓝色气泡图标，版本号与目标一致，状态为运行中。
   - 插件详情页显示六个开关（启用自动补全、按 Esc 忽略建议、打开会话时自动补全、短记忆、发送前脱敏密钥/令牌、本地表达偏好）、1 至 5 轮上下文选择器，以及下方的「预测质量（今日）」统计面板。
   - 输入框左侧工具栏出现对话气泡按钮。经用户同意开启后，在测试会话中检查首轮灰字、Tab 填入可编辑草稿和 Esc 忽略。模型拿不准时可能主动留空。
   - 含测试目录的源码包可选运行 `npm run check` 和 `npm test`。

## 3. 装好后说明默认值和费用

初次安装后总开关默认关闭。升级会保留已保存的偏好，只有缺失项使用默认值。说明实际版本和已验证范围后，询问用户是否调整设置，可参考以下话术：

> 打开对话气泡按钮后，每轮正常回复结束时，插件会额外请求模型预测下一句。默认仅使用首选模型，开启回退时最多尝试 4 个候选。失败回退、超时和留空都可能计费。灰字只在空输入框显示，按 Tab 只填入草稿，发送前可修改，按 Esc 默认忽略。
>
> 首次打开已有已完成问答的会话也会尝试预测，该项默认开启，关闭后只在收到新回复时预测。默认带入本会话最近 3 轮，可选 1 至 5 轮，合计最多 3600 字符。短记忆默认开启，再往前最多摘录 6 轮、600 字符以内，可单独关闭。摘录在本地完成，更多输入可能增加模型费用。
>
> 需要现在启用或调整吗？之后也可以在插件详情页或设置页的「自动补全」中修改。

预测只读取当前会话已完成问答的文本。只要调用远程候选，内容就会发给对应服务商。汇总统计保存在本机。关于窗口同步、候选选择、留空和费用，见 [README](../README.md)。

## 4. 非 DeepSeek 账号如何修改 provider 与 model

插件不要求登录 DeepSeek 账号。推荐直接在设置页的「自动补全」下进入「模型与策略」，下拉选择预测模型、点击「测试连接」验证可用性，并按需调整超时与候选上限。保存后写入 `~/.dsh/composer-autocomplete-config.json`，立即生效、无需重启，升级不覆盖。

如需通过配置文件设定默认值，可修改 `cordis.patch.yml`：

1. 打开插件实际目录中的 `cordis.patch.yml`，不要只改 profile 下的 `node_modules` 链接说明。
2. 在 `config:` 中填入具体的 `provider` 和 `model`。只填一项、另一项留 `auto` 虽可用，但不推荐：

   ```yaml
   - insert:
       - id: composer-autocomplete
         name: 'dsh-autocomplete-desktop'
         config:
           provider: <你的 provider id>
           model: <你的 model id>
           maxOutputTokens: 512
           maxSuggestionChars: 120
           maxInputChars: 3600
           contextTurns: 3
           memory: true
           memoryRounds: 6
           memoryChars: 600
           timeoutMs: 25000
   ```

3. 填写规则：
   - `provider` 填 DSH 模型设置中显示的提供商标识，不填官网域名或 API 地址。
   - `model` 填该提供商下真实可调用的模型 ID，按 DSH 模型设置原样复制。
   - 不确定 ID 时保持 `auto`，插件会自动复用当前会话模型。
   - API key 和登录凭证由 DSH 自身管理，不要写进 `cordis.patch.yml`。
   - 失败回退默认仅用首选模型，设置页可改为同服务商或跨服务商回退。
4. 保存后完全重启 DSH Desktop。
5. 开启「启用自动补全」并完成一轮对话验证。若未出灰字：
   - 查看空输入框的 `⚠` 提示，按 `Esc` 可收起。界面只展示处理建议，不回显服务商报错原文。
   - 访问同源接口 `GET /composer-autocomplete/status`，检查 `sessions[].error` 错误码、`errorModel` 失败候选、`resolved` 实际成功模型及来源（`config`、`session` 或 `catalog`）和 `sessionModel`。
   - `NO_MODEL` 或 `MODEL_UNAVAILABLE` 检查模型与服务商 ID，`AUTH_FAILED` 检查登录状态与密钥，`ACCOUNT_QUOTA` 检查余额，`RATE_LIMITED` 稍后重试，`ABSTAIN` 表示主动留空。
   - 使用第三方或本地推理模型时，先确认 DSH 本身能正常对话。部分推理模型思考阶段消耗大量 token，若持续无输出可将 `maxOutputTokens` 调至 `1024` 后重启。
   - 在设置页「预测质量（今日）」或接口 `GET /composer-autocomplete/stats` 查看规则过滤明细、密钥脱敏拦截次数并导出汇总统计 JSON。短记忆对照测试见 [EXPERIMENT.md](./EXPERIMENT.md)。

## 5. 常见问题

| 现象 | 处理 |
|---|---|
| 插件列表看不到或仍显示旧名 | 确认 profile 的 `dependencies`、`dsh.profile.bundles` 和目录链接都指向新包名与新目录，完全退出并重启 DSH |
| 开关在设置里但不在插件详情页 | 重启 DSH 并核对插件版本，确认详情页注册了 `plugins.bundle.config` |
| 开关已开但一直不出灰字 | 确认输入框为空且上一轮回复正常完成，查看输入框 `⚠` 提示或 `/composer-autocomplete/status` 的 `error`。手动指定了 `provider` 和 `model` 时按第 4 节核对并重启 |
| 出现 `⚠ 自动补全暂不可用` 或红点 | 按第 4 节检查模型、登录状态和额度，按 `Esc` 收起提示 |
| 建议风格不符合预期 | 在插件详情页或设置页调整轮数、策略或偏好，无需改代码 |
| 彻底卸载 | 从 profile 的 `dependencies` 和 `dsh.profile.bundles` 移除 `dsh-autocomplete-desktop`，删除 `node_modules` 下对应链接并重启，按需删除插件目录 |

### 故障恢复

- 提示未确认停用时，本窗口会立即撤下灰字。请恢复连接并点击重试直到宿主确认，确认前其他窗口仍可能发起调用。
- `NO_SESSION_MODEL` 表示无法确认会话服务商。等待下一轮或手动指定可信模型。除非允许将对话发给其他服务商，否则保持「仅首选模型」或「同一服务商」。
- 配置读取失败时暂停预测并保护原文件。检查 `~/.dsh/composer-autocomplete-config.json` 权限与内容后点击「重新读取配置和统计」。确认原件损坏无法修复时，可通过二次确认备份并恢复默认配置，恢复后请重新核对模型与运行参数。
- 统计读取失败时暂停写盘，但本次运行仍可预测。修复或还原 `~/.dsh/composer-autocomplete-stats.json` 后重读，宿主会合并期间的内存计数。文件仍不可读时不要清空统计。

## 6. 更新插件后

升级时同步更新宿主（含 `src/*.js`）、客户端、语言文件和配置，原有模型与偏好会自动保留。完全退出并重启 DSH，避免旧窗口继续运行旧脚本。

- 修改 `client/` 源码后，在仓库根目录运行 `npm run build:client`，将生成的 `client.js` 同步到安装目录再刷新页面。
- 修改 `index.js`、`cordis.patch.yml` 或 `locale` 后需重启 DSH Desktop。
- 偏好键 `dsh-composer-autocomplete:enabled`、`dsh-composer-autocomplete:prefs` 与路由 `/composer-autocomplete/*` 保持稳定。
