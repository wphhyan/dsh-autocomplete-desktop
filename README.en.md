<div align="center">

# 💬 Next Message Autocomplete

**`dsh-autocomplete-desktop`** — Ghost-text next-message autocomplete plugin for DeepSeek Harness (DSH)  
After a completed reply, the empty composer suggests your next message in subtle gray text. **<kbd>Tab</kbd> fills an editable draft — you decide when to send.**

[🇨🇳 简体中文](./README.md) · 🇬🇧 **English**

[![License: MITNC-1.0](https://img.shields.io/badge/License-MITNC--1.0-2563eb.svg?style=flat-square)](./LICENSE)
[![Icons: Lucide ISC](https://img.shields.io/badge/Icons-Lucide%20ISC-0ea5e9.svg?style=flat-square)](./docs/THIRD-PARTY.md)
[![npm version](https://img.shields.io/npm/v/dsh-autocomplete-desktop?style=flat-square&logo=npm&color=cb3837)](https://www.npmjs.com/package/dsh-autocomplete-desktop)
[![CI](https://github.com/wphhyan/dsh-autocomplete-desktop/actions/workflows/ci.yml/badge.svg)](https://github.com/wphhyan/dsh-autocomplete-desktop/actions/workflows/ci.yml)
[![DSH Engine](https://img.shields.io/badge/DSH-0.3.x%20%7C%200.4.0--rc.1%20%7C%200.4.0--rc.2-6366f1.svg?style=flat-square)](https://github.com/awesome-dsh-plugin/awesome-dsh-plugin)
[![Node.js](https://img.shields.io/badge/Node.js-%3E%3D18-339933.svg?style=flat-square&logo=node.js&logoColor=white)](https://nodejs.org/)
[![Zero Dependencies](https://img.shields.io/badge/Dependencies-0-10b981.svg?style=flat-square)](./package.json)
[![Platform](https://img.shields.io/badge/Platform-macOS%20%7C%20Windows%20%7C%20Linux-475569.svg?style=flat-square)](./docs/INSTALL.md)

2.3.1 supports DSH 0.4.0-rc.2. Kana and Hangul guide Japanese and Korean predictions. Mixed text or kanji alone can be ambiguous. Results depend on the model. The UI remains Chinese/English.

Undoing a Tab insertion back to an empty composer or deleting the entire draft retracts that acceptance. You can still accept the suggestion again. Fast waits up to 6 seconds. Choose Balanced if you need a longer timeout.

[📦 npm Package](https://www.npmjs.com/package/dsh-autocomplete-desktop) · [📥 Install Guide (中文)](./docs/INSTALL.md) · [📋 Changelog](./CHANGELOG.md) · [🏗️ Architecture (中文)](./docs/ARCHITECTURE.md) · [🧪 Experiments (中文)](./docs/EXPERIMENT.md) · [🐛 Report Issue](https://github.com/wphhyan/dsh-autocomplete-desktop/issues)

</div>

Use the shortcuts in Settings to jump to Personalization, Model & Strategy, or Quality. Expand usage and comparison sections for details, or download a sanitized aggregate JSON stats snapshot.

Settings show effective adoption, full rewrites, whether predictions appeared before typing, filter rule breakdowns, and secret redaction hit counts. New metrics start with v1.7.

## Session controls and adoption

- **Private session**. Use the lock in the composer and wait for confirmation. Unlike pause, this stops plugin prediction and learning and clears plugin context. After exit only new turns are used. A temporary or unsaved lock may allow history to reload after restart. This does not affect DSH chat or retract existing requests.
- **Local writing preferences** are off by default. When enabled, the plugin aggregates message length, question marks, punctuation and feedback by suggestion length across sessions. After at least eight typed samples with 75% agreement on a trait, a fixed style hint may accompany the prediction request. You can inspect and clear aggregates in Personalization. Switching off retains them without learning or using them.

The composer toggle shows an icon with an adjacent status label ("Enabled" or "Paused"). Click it to pause or resume predictions for the current session across windows (or turn global predictions back on if globally off). Pausing preserves context and cannot reverse charges for dispatched calls. Hover the prediction toggle while a suggestion is visible to see the selected provider and model.

Adoption counts unchanged and edited sends among resolved suggestions (including ignored suggestions). It measures use, not correctness. Strategy groups use lifetime totals.

**Runtime parameters** in **Model & strategy** let you tune timeout (`100–120000 ms`) and max fallback candidates (`1–4`), and include a one-click **Test model** probe to verify connectivity and latency without touching stats, preferences, or session state.

---

## 🙏 Origin & Acknowledgements

> **🌟 Credit to the original author**: This project is forked from [@xKahnx](https://github.com/xKahnx)’s **[xKahnx/dsh-codex-like-composer-autocomplete](https://github.com/xKahnx/dsh-codex-like-composer-autocomplete)** (`v0.8.3`, MITNC-1.0) and is independently packaged and maintained as `dsh-autocomplete-desktop` on npm.
>
> Huge thanks to the original author for the careful design of context budgeting, input provenance tracking (`⟦…⟧`), anti-self-imitation safeguards, explicit abstention (`NO_PREDICTION`), and thorough test coverage!
>
> - 🎨 Icons: [Lucide](https://lucide.dev/) (`MessageSquareText`, [ISC License](./docs/THIRD-PARTY.md))
> - 🧩 Ecosystem: [DeepSeek Harness (DSH)](https://github.com/awesome-dsh-plugin/awesome-dsh-plugin) plugin platform and community
> - 💡 Design note: Handling uncertainty and separating typed text from accepted predictions drew from a ChatGPT text-prediction experiment and prompt review in the upstream project

---

## ✨ Highlights

> 🥾 The assistant just listed three hiking routes. A gray suggestion appears in the empty composer:
>
> *Sort them by difficulty.*
>
> Press <kbd>Tab</kbd>, change “difficulty” to “driving time”, and send. The next prediction automatically reflects what you actually sent.

- 💬 **Subtle Ghost Text**: Shows one-line suggestions only in an empty composer. <kbd>Tab</kbd> fills an editable draft, <kbd>Esc</kbd> dismisses it, typing hides it, and it **never** auto-sends.
- 🧠 **Recent Turns + Local Short-Term Memory**: Sends the last **3** full exchanges plus local excerpts of up to **6** earlier rounds (extracted locally with zero extra model calls).
- ✍️ **Prioritizes Your Own Words**: Tracks whether previous prompts were typed, accepted unchanged, or edited (`⟦…⟧`), discouraging repetition and avoiding inferred consent from assistant proposals.
- 🤫 **Abstains When Unsure**: Outputs `NO_PREDICTION` silently when a thread is finished, ambiguous, or multi-directional — no filler text, no error spam.
- 📊 **Built-In Quality & Privacy Stats**: View daily/all-time predictions, abstain rate, unchanged/edited acceptance rate, latency, token usage, filter rule breakdown, and secret redaction hit counts right in Settings — plus one-click aggregate JSON export (no prompts, suggestions, or chat text).
- 🪶 **Zero Dependencies, Cross-Platform & Real-Time SSE**: Modular ESM host built solely on Node.js built-ins with same-origin SSE push (automatic fallback to adaptive polling). Works on **macOS, Windows, and Linux** DSH Desktop.

---

## 🚀 Getting Started

### Option 1 · Install the npm package in DSH Desktop

Open DSH Desktop once to initialize its profile. Use **Plugins → Add plugin** and enter the npm package name `dsh-autocomplete-desktop`. If you already have a local link, check its source before installing another copy.

For command-line installation, use the **CLI installed by Desktop** and **fully quit Desktop before running the command**. The npm-installed DSH CLI cannot manage the Desktop profile. Check which command is active with `type -a dsh` on macOS/Linux or `Get-Command dsh -All` in PowerShell. See the [Desktop guide](https://github.com/deepseek-ai/deepseek-harness/blob/master/apps/desktop/README.md).

```bash
dsh plugin --profile desktop add dsh-autocomplete-desktop
```

Reopen Desktop and check the plugin name, blue speech bubble, version and running status under **Plugins → My plugins**. Append `@version` to the package name to install a [specific published version](https://www.npmjs.com/package/dsh-autocomplete-desktop?activeTab=versions).

### Option 2: Ask DSH to Install It

<details>
<summary>📋 Expand to copy the prompt for DSH</summary>

```text
Read docs/INSTALL.md first, then install this DSH Desktop plugin:
https://github.com/wphhyan/dsh-autocomplete-desktop
Check the version and existing links, then back up the profile. Verify the installed version and explain the settings and possible charges. Ask me before enabling predictions or changing preferences.
```

</details>

### Option 3: Manual Local Link Install (macOS / Windows / Linux)

<details>
<summary>🛠️ Expand manual link instructions</summary>

1. Clone this repository into a permanent directory (e.g. `~/plugins/dsh-autocomplete-desktop` or `D:\plugins\dsh-autocomplete-desktop`) containing `package.json`, `index.js`, `client.js`, and `cordis.patch.yml`.
2. Back up `package.json`, `cordis.patch.yml`, and `pnpm-lock.yaml` in your DSH desktop profile (`~/.dsh/profiles/desktop` on macOS/Linux, `%USERPROFILE%\.dsh\profiles\desktop` on Windows).
3. Add `"dsh-autocomplete-desktop": "link:<your-path-with-forward-slashes>"` to `dependencies`, and add `"dsh-autocomplete-desktop"` to `dsh.profile.bundles`.
4. Link it under the profile's `node_modules/dsh-autocomplete-desktop`:
   - **macOS / Linux**:
     ```bash
     mkdir -p ~/.dsh/profiles/desktop/node_modules
     ln -s ~/plugins/dsh-autocomplete-desktop ~/.dsh/profiles/desktop/node_modules/dsh-autocomplete-desktop
     ```
   - **Windows (PowerShell)**:
     ```powershell
     $Plugin = "D:\plugins\dsh-autocomplete-desktop"
     $Local = "$env:USERPROFILE\.dsh\profiles\desktop\node_modules"
     if (!(Test-Path -LiteralPath $Local)) { New-Item -ItemType Directory -Path $Local }
     New-Item -ItemType Junction -Path (Join-Path $Local "dsh-autocomplete-desktop") -Target $Plugin
     ```
5. Fully quit and reopen DSH Desktop. See [docs/INSTALL.md](./docs/INSTALL.md) for troubleshooting.

</details>

### 🎯 Enable & Use

1. **Turn It On**: Click the 💬 **speech-bubble button** in the composer toolbar or open **Settings → Autocomplete** (starts **Off** by default so no unexpected model calls occur).
2. **Wait for a Reply**: After an assistant turn completes, leave the composer empty to see a gray suggestion when available.
3. **Shortcuts**: <kbd>Tab</kbd> accept all · <kbd>Ctrl/Alt/⌘</kbd> + <kbd>→</kbd> accept phrase · <kbd>Esc</kbd> dismiss · type to hide (clearing an unsent draft restores a still-valid suggestion).

## ⌨️ Keyboard Shortcuts

| Shortcut | Action | Notes |
| :--- | :--- | :--- |
| <kbd>Tab</kbd> | Accept full suggestion | Fills the editable draft without sending |
| <kbd>Ctrl/Alt/⌘</kbd> + <kbd>→</kbd> | Accept step by step | Inserts the next phrase/clause; keep pressing while the caret is at the end to fill the whole suggestion, or move the caret mid-draft to restore native navigation |
| <kbd>Esc</kbd> | Dismiss | Hides the current suggestion or error hint (configurable) |
| <kbd>Cmd/Ctrl</kbd> + <kbd>Z</kbd> | Undo acceptance | Clearing the draft retracts the acceptance record; ghost text remains available |

---

## 🧠 What Does the Model See?

Predictions use completed exchanges from the **current session only**. After round 10, the next prediction draws from:

| Rounds | What Is Included | Default Limit |
| :--- | :--- | ---: |
| 🟢 **8–10** | Three recent full exchanges, keeping both ends of long messages | `3,600` chars |
| 🟡 **2–7** | Local excerpts of up to six earlier rounds, favoring your words | `600` chars |
| ⚪ **Round 1 & other sessions** | Excluded from this prediction | — |

- 📝 **Short-term memory** reserves roughly 3/4 of each excerpt for your own words and runs locally without an extra model call (both limits include labels and line breaks).
- 🛡️ **Intent & repetition safeguards**: If you asked to hold off on an action, the plugin tries to filter out premature approval suggestions and suppresses repeats of long recently accepted completions. Always review drafts before sending.

<details>
<summary>🔍 How does it distinguish typed text after Tab or a DSH restart?</summary>

- **Provenance tracking**: On send, the message is compared with the accepted draft and labelled internally as typed, accepted unchanged, or edited (wrapping retained spans in `⟦…⟧` when space permits). Your chat log itself is never altered.
- **Reaction handling**: If a verified Tab acceptance is followed only by a recognized parenthesized refusal, question mark, or hesitation, the plugin skips one prediction and keeps only your note in later excerpts.
- **Restart recovery**: With **Predict when opening a session** enabled, context can be rebuilt from the session log after restart (restored turns are marked as unknown origin). Turn it off to build context strictly from new turns.

</details>

---

## ⚙️ Settings

Windows viewing the same session share heartbeat computation. Each receives a full snapshot to recover missed dismissals and privacy changes. Visible settings pages check every five seconds and skip downloading unchanged configuration and statistics. Hidden pages pause these checks.

Adjust live in **Settings → Autocomplete** (streamlined into **Personalization**, **Model & strategy**, and **Quality**) or on the plugin detail page. Upgrades preserve saved preferences, and multiple windows connected to the same host stay in sync.

| Setting | Default | Effect |
| :--- | :---: | :--- |
| 🔘 **Enable autocomplete** | Off | Synced with the toolbar 💬 button; turning off cancels active predictions and clears ghost text |
| ⌨️ **Esc dismisses suggestions** | On | Turn off to leave <kbd>Esc</kbd> to DSH (closer to Codex behavior) |
| 📂 **Predict on open** | On | Opening a session with completed exchanges (including after restart) triggers one prediction |
| 🔢 **Context rounds** | `3` | Choose `1–5` recent exchanges sharing `maxInputChars` |
| 🗂️ **Short-term memory** | On | Turn off to send only the selected recent exchanges |
| 🤖 **Prediction model & test (live)** | Auto | Follows the current session model by default, or pin any catalog model in Settings; includes a one-click **Test model** button that probes connectivity without affecting stats |
| 🧠 **Reasoning effort (live)** | Auto (medium preferred in Deep, lowest cost otherwise) | Reasoning effort for predictions: `auto` / `none` / `low` / `medium` / `high`, saved to `~/.dsh/composer-autocomplete-config.json`; falls back to the lowest supported tier when unavailable |
| ⏱️ **Runtime limits (live)** | `25000 ms` / `4` candidates | Tune per-prediction timeout (`100–120000 ms`) and max fallback candidates (`1–4`) right inside **Model & strategy** |
| 🛡️ **Redact secrets before sending** | On | Replaces common API keys/tokens with `[REDACTED]` locally and records a numeric-only **Secrets redacted** hit count |
| 📤 **Filter breakdown & JSON export** | — | Inspect declarative filter rule counts (speaker prefix, intent conflict, echo repeat, etc.) and export an aggregate JSON stats snapshot (model/group labels included, no chat text) |

---

## 🔒 Privacy, Costs & Troubleshooting

- 🔐 **Data Sent**: Only plain text from completed turns in the current session, with common API keys and tokens redacted locally by default before sending — excluding unsent drafts, reasoning blocks, tool payloads, and images. Auto follows the current session model. If the provider is unknown, suggestions pause unless you have explicitly allowed other providers. Since 1.0.1 retries default to off. Choose same-provider or cross-provider fallback in Settings to opt in. Disabling clears cached exchanges. Re-enabling with prediction on open allows history to be read again.
- 💳 **Model Costs**: Up to **4** candidates may be attempted per prediction. Any provider that receives a request may charge for it, even if the call abstains, times out, or is canceled.
- 📊 **Statistics Privacy**: Local stats (`~/.dsh/composer-autocomplete-stats.json` by default) store **numeric counters only** — never prompts, suggestions, chat messages, or session IDs.

<details>
<summary>🩺 Why is the composer blank or showing a red dot?</summary>

- **Blank with no red dot**: Normal when you have an existing draft, the previous turn was interrupted, or the model abstained (`ABSTAIN`). Abstentions never trigger errors or retries.
- **A red dot or an inline warning** signals a problem with the prediction. Check your model, sign-in and quota as prompted. Starting with v1.1.1, the composer and tooltip omit raw provider errors. Press <kbd>Esc</kbd> to dismiss the current warning.
- **Diagnostics**: `GET /composer-autocomplete/status` reports model selection, latency, and error codes (contains session IDs — keep private).

</details>

<details>
<summary>🛠️ Advanced configuration (models, timeouts, stats file)</summary>

Edit the existing `config` block in [cordis.patch.yml](./cordis.patch.yml) and **fully restart DSH**:

| Key | Default | Description |
| :--- | :--- | :--- |
| `provider` · `model` | `auto` | Follow the session model. Allowing other providers enables catalog selection if the provider is unknown |
| `strategy` | `balanced` | Fast caps context at 1–2 turns and 1,600 characters, skips short memory and limits attempts to one candidate and six seconds. Deep uses up to two turns or the configured limit for follow-ups. Auto prefers medium effort in Deep. |
| `reasoningEffort` | `auto` | Reasoning effort for predictions: `auto` / `none` / `low` / `medium` / `high` (UI preference takes priority) |
| `maxOutputTokens` | `512` | Output token cap per candidate; truncated replies stay hidden |
| `maxSuggestionChars` | `120` | Maximum characters for a single suggestion |
| `maxInputChars` | `3600` | Character budget for recent full exchanges |
| `contextTurns` | `3` | Last `1–5` rounds (UI preference takes priority) |
| `memory` | `true` | Enable earlier excerpts (UI preference takes priority) |
| `memoryChars` · `memoryRounds` | `600` · `6` | Total character and round caps for earlier excerpts |
| `timeoutMs` | `25000` | Total millisecond budget shared across catalog lookup and fallbacks |
| `statsFile` | `~/.dsh/composer-autocomplete-stats.json` | Set to `false` or `""` for memory-only stats |

```yaml
config:
  provider: <provider id>
  model: <model id>
  maxOutputTokens: 512
```

</details>

---

### Recovering settings

Windows submit only edited fields. Review any conflicts before saving again. If settings cannot be read, predictions pause. Check permissions and file contents, then reload in Settings. Back up and reset a damaged configuration only if you want to restore defaults. If disabling is unconfirmed, retry in Settings. Other windows may still make predictions.

## ❓ FAQ

<details>
<summary><b>1. Why don't I see ghost text right after installing?</b></summary>

Autocomplete starts **Off** by default to avoid unexpected model calls. Click the 💬 speech-bubble button in the composer toolbar (or enable it under **Settings → Autocomplete**), keep the composer empty, and wait for a completed assistant reply. You can also click **Test model** under **Model & strategy** to verify connectivity.

</details>

<details>
<summary><b>2. How do I switch to a faster or cheaper helper model?</b></summary>

Open **Settings → Autocomplete → Model & strategy**, pick a lighter model (or choose **Fast** strategy and lower **Reasoning effort**). Changes apply **immediately with no restart**. Click **Test model** to probe latency and availability without affecting stats or session state.

</details>

<details>
<summary><b>3. What is the difference between <code>Tab</code> and <code>Ctrl/Alt/⌘ + →</code>?</b></summary>

- <kbd>Tab</kbd> inserts the entire suggestion at once (never auto-sends).
- <kbd>Ctrl/Alt/⌘</kbd> + <kbd>→</kbd> accepts **step by step** by clause or phrase. Press it repeatedly while the caret stays at the end to finish the whole suggestion; moving the caret mid-draft or editing the text immediately yields back to native cursor movement.

</details>

<details>
<summary><b>4. How do Pause, Private Session, and Secret Redaction differ?</b></summary>

- **Pause** keeps session context and temporarily stops predictions.
- **Private session** (lock icon) stops predictions and learning, clears plugin cache for the session, and never reloads history even after restart.
- **Secret redaction** (on by default) masks common API keys, tokens, and URI passwords with `[REDACTED]` locally before sending, counting hits as numbers only.

</details>

<details>
<summary><b>5. Will upgrading to <code>2.4.0+</code> lose my old settings or stats?</b></summary>

No. Legacy pricing, FX, currency, and daily budget fields in saved files are silently ignored on load while your model selection, preferences, and historical stats stay intact. You can also export an aggregate stats snapshot anytime with **Export JSON**.

</details>

---

## 🧪 Development & Testing

Zero runtime dependencies. Run checks and unit tests with **Node.js 18+**:

After editing sources in `client/`, run `npm run build:client` and keep the generated `client.js` with your changes. Installation requires no build step.

```bash
npm run check
npm test
```

To verify the packed archive, use the system `tar` and two test-only dependencies. This runs locally without publishing.

```bash
npm install --no-save --package-lock=false --ignore-scripts semver@7.8.6 yaml@2.9.1
npm run test:package
```

Synthetic tests cover host events, client slots & shortcuts, stability & hard timeouts, multi-window sync, provenance diffing, and context budgeting.

📚 Further Reading: [🏗️ Architecture (中文)](./docs/ARCHITECTURE.md) · [🧪 Experiments (中文)](./docs/EXPERIMENT.md) · [📥 Install Guide (中文)](./docs/INSTALL.md) · [🐛 Issues](https://github.com/wphhyan/dsh-autocomplete-desktop/issues)

---

## 📜 License

[![License: MITNC-1.0](https://img.shields.io/badge/License-MITNC--1.0-2563eb.svg?style=flat-square)](./LICENSE)
[![Icons: Lucide ISC](https://img.shields.io/badge/Icons-Lucide%20ISC-0ea5e9.svg?style=flat-square)](./docs/THIRD-PARTY.md)

This project is licensed under the **[MIT + NO CLAUDE License (MITNC-1.0)](./LICENSE)** © 2026 xKahnx, wphhyan.  
Upstream project: [xKahnx/dsh-codex-like-composer-autocomplete](https://github.com/xKahnx/dsh-codex-like-composer-autocomplete) (MITNC-1.0).

- Section 2 excludes Anthropic, its affiliates, and other defined Excluded Parties. Independent users may still choose their own tools (including Claude) for personal non-Anthropic use, without granting Anthropic rights to retain, train on, or evaluate with the Work. Preserve copyright notices, license text, and Section 2 in all redistributions and derivatives.
- Embedded Lucide icon (`MessageSquareText`) remains under the upstream **ISC** license; see [docs/THIRD-PARTY.md](./docs/THIRD-PARTY.md).
