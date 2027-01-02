<div align="center">

# Autocomplete

`dsh-autocomplete-desktop` is a ghost-text next-message autocomplete plugin for DeepSeek Harness (DSH) Desktop and Web. After a completed reply, the plugin shows a one-line gray suggestion in an empty composer. Pressing <kbd>Tab</kbd> inserts an editable draft and never sends automatically.

[简体中文](./README.md) · **English**

[![License: MITNC-1.0](https://img.shields.io/badge/License-MITNC--1.0-2563eb.svg?style=flat-square)](./LICENSE)
[![Icons: Lucide ISC](https://img.shields.io/badge/Icons-Lucide%20ISC-0ea5e9.svg?style=flat-square)](./docs/THIRD-PARTY.md)
[![npm version](https://img.shields.io/npm/v/dsh-autocomplete-desktop?style=flat-square&logo=npm&color=cb3837)](https://www.npmjs.com/package/dsh-autocomplete-desktop)
[![CI](https://github.com/wphhyan/dsh-autocomplete-desktop/actions/workflows/ci.yml/badge.svg)](https://github.com/wphhyan/dsh-autocomplete-desktop/actions/workflows/ci.yml)
[![DSH Engine](https://img.shields.io/badge/DSH-0.3.x%20%7C%200.4.0--rc.1%20%7C%200.4.0--rc.2-6366f1.svg?style=flat-square)](https://github.com/awesome-dsh-plugin/awesome-dsh-plugin)
[![Node.js](https://img.shields.io/badge/Node.js-%3E%3D18-339933.svg?style=flat-square&logo=node.js&logoColor=white)](https://nodejs.org/)
[![Zero Dependencies](https://img.shields.io/badge/Dependencies-0-10b981.svg?style=flat-square)](./package.json)
[![Platform](https://img.shields.io/badge/Platform-macOS%20%7C%20Windows%20%7C%20Linux-475569.svg?style=flat-square)](./docs/INSTALL.md)

[npm package](https://www.npmjs.com/package/dsh-autocomplete-desktop) · [Install guide (zh)](./docs/INSTALL.md) · [Changelog](./CHANGELOG.md) · [Architecture (zh)](./docs/ARCHITECTURE.md) · [Experiments (zh)](./docs/EXPERIMENT.md) · [Report issue](https://github.com/wphhyan/dsh-autocomplete-desktop/issues)

</div>

## Live screenshots

<p align="center">
  <img src="./assets/screenshot-composer.png" alt="Live ghost-text autocomplete in DSH Desktop" width="100%" />
</p>

<p align="center">
  After pressing <kbd>Tab</kbd>, the gray suggestion becomes an editable draft and the Send button turns active.
</p>
<p align="center">
  <img src="./assets/screenshot-tab-accepted.png" alt="Composer closeup after pressing Tab to accept ghost text" width="92%" />
</p>

### Settings and quality dashboard

<table>
  <tr>
    <th width="50%">Personalization and model strategy</th>
    <th width="50%">Prediction quality and expanded breakdowns</th>
  </tr>
  <tr>
    <td valign="top"><img src="./assets/screenshot-settings.png" alt="Settings: Personalization and Model & Strategy" width="100%" /></td>
    <td valign="top"><img src="./assets/screenshot-stats.png" alt="Settings: Prediction Quality and expanded stats breakdowns" width="100%" /></td>
  </tr>
</table>

## Origin

This project is forked from [@xKahnx](https://github.com/xKahnx)'s [xKahnx/dsh-codex-like-composer-autocomplete](https://github.com/xKahnx/dsh-codex-like-composer-autocomplete) `v0.8.3` under MITNC-1.0 and maintained independently on npm as `dsh-autocomplete-desktop`. The embedded `MessageSquareText` icon comes from [Lucide](https://lucide.dev/) under the [ISC license](./docs/THIRD-PARTY.md).

## Features

- Shows one-line gray suggestions only in an empty composer. Press <kbd>Tab</kbd> to insert, <kbd>Esc</kbd> to dismiss, or type to hide. Detects Chinese, English, Japanese, and Korean automatically.
- Sends the last 3 completed exchanges plus local excerpts of up to 6 earlier rounds from the current session with no extra summarization calls.
- Marks typed, accepted, and edited messages internally with `⟦…⟧` to reduce self-repetition. Optional local writing preferences start off and store numeric counts only.
- Returns `NO_PREDICTION` and stays blank when a thread ends or diverges, with no error banner.
- Tracks adoption rate, full rewrite rate, readiness rate, latency, token usage, filter rule counts, and secret redaction hits in Settings. Exports an aggregate JSON summary with no chat text.
- Uses Node.js built-in modules with zero runtime dependencies. Pushes suggestions over same-origin SSE, falls back to polling when needed, and runs on macOS, Windows, and Linux.

---

## Quick start

### Option 1: Install from npm

Open DSH Desktop once to initialize its profile. Go to Plugins, choose Add plugin, and enter `dsh-autocomplete-desktop`. If you already linked a local copy, check its source first to avoid duplicate installs.

To install from the command line, install the CLI bundled with DSH Desktop, quit Desktop completely, and run the command below. The standalone npm `dsh` CLI cannot modify the Desktop profile. Verify the active binary with `type -a dsh` on macOS or Linux, or `Get-Command dsh -All` in PowerShell. See the [Desktop guide](https://github.com/deepseek-ai/deepseek-harness/blob/master/apps/desktop/README.md).

```bash
dsh plugin --profile desktop add dsh-autocomplete-desktop
```

Reopen Desktop and confirm Autocomplete is active under My plugins. Append `@version` to install a [specific published version](https://www.npmjs.com/package/dsh-autocomplete-desktop?activeTab=versions).

### Option 2: Ask DSH to install it

<details>
<summary>Expand to copy the prompt for DSH</summary>

```text
Read docs/INSTALL.md first, then install this DSH Desktop plugin:
https://github.com/wphhyan/dsh-autocomplete-desktop
Check the version and existing links, then back up the profile. Verify the installed version and explain the settings and possible charges. Ask me before enabling predictions or changing preferences.
```

</details>

### Option 3: Manual local link install

<details>
<summary>Expand manual link instructions</summary>

1. Clone this repository into a permanent directory such as `~/plugins/dsh-autocomplete-desktop` or `D:\plugins\dsh-autocomplete-desktop` containing `package.json`, `index.js`, `client.js`, and `cordis.patch.yml`.
2. Back up `package.json`, `cordis.patch.yml`, and `pnpm-lock.yaml` in `~/.dsh/profiles/desktop` on macOS and Linux, or `%USERPROFILE%\.dsh\profiles\desktop` on Windows.
3. Add `"dsh-autocomplete-desktop": "link:<your-path-with-forward-slashes>"` to `dependencies`, and add `"dsh-autocomplete-desktop"` to `dsh.profile.bundles`.
4. Link it under the profile's `node_modules/dsh-autocomplete-desktop`:
   - macOS and Linux:
     ```bash
     mkdir -p ~/.dsh/profiles/desktop/node_modules
     ln -s ~/plugins/dsh-autocomplete-desktop ~/.dsh/profiles/desktop/node_modules/dsh-autocomplete-desktop
     ```
   - Windows PowerShell:
     ```powershell
     $Plugin = "D:\plugins\dsh-autocomplete-desktop"
     $Local = "$env:USERPROFILE\.dsh\profiles\desktop\node_modules"
     if (!(Test-Path -LiteralPath $Local)) { New-Item -ItemType Directory -Path $Local }
     New-Item -ItemType Junction -Path (Join-Path $Local "dsh-autocomplete-desktop") -Target $Plugin
     ```
5. Quit and reopen DSH Desktop. See [docs/INSTALL.md](./docs/INSTALL.md) for troubleshooting.

</details>

### Enable and use

1. Autocomplete starts off by default. Click the Enabled / Paused button in the composer toolbar or open Settings and choose Autocomplete to turn it on. The toolbar button pauses or resumes the current session across windows. Hover over it while a suggestion is visible to see the selected provider and model.
2. Leave the composer empty after an assistant reply completes to see a gray suggestion. Click the adjacent Private lock button to stop predictions and learning for that session and clear its plugin cache without reloading history after exit.
3. Press <kbd>Tab</kbd> to accept all, <kbd>Ctrl/Alt/⌘</kbd> + <kbd>→</kbd> to accept one phrase, <kbd>Esc</kbd> to dismiss, or type to hide. Undoing or clearing an unsent draft retracts the acceptance and restores a still-valid suggestion.

## Keyboard shortcuts

| Shortcut | Action | Notes |
| :--- | :--- | :--- |
| <kbd>Tab</kbd> | Accept full suggestion | Inserts an editable draft without sending |
| <kbd>Ctrl/Alt/⌘</kbd> + <kbd>→</kbd> | Accept step by step | Inserts the next phrase or clause. Keep pressing at the end of the draft to accept more, or move the caret mid-draft to restore native movement |
| <kbd>Esc</kbd> | Dismiss | Hides the current suggestion or warning, configurable in Settings |
| <kbd>Cmd/Ctrl</kbd> + <kbd>Z</kbd> | Undo acceptance | Clearing the draft retracts the acceptance record and keeps valid ghost text available |

---

## Context sent to the model

Predictions read completed turns from the current session only. After round 10, the next request uses:

| Rounds | Included content | Default limit |
| :--- | :--- | ---: |
| 8 to 10 | Last 3 full exchanges, keeping both ends of long messages | `3,600` chars |
| 2 to 7 | Local excerpts of up to 6 earlier rounds, favoring user text | `600` chars |
| Round 1 and other sessions | Excluded | None |

Short-term memory reserves about three quarters of each excerpt for your own words and runs locally with no extra model call. Both character budgets include speaker labels and line breaks.

Typed corrections carry higher weight than model proposals. If you told the assistant to hold off on an action, filter rules block premature approval suggestions and suppress repeats of long recently accepted completions. Always review drafts before sending.

<details>
<summary>How provenance tracking works across Tab and restarts</summary>

- On send, the plugin compares your message against the accepted draft and marks it internally as typed, accepted unchanged, or edited, wrapping retained spans in `⟦…⟧` when space permits. Your chat log is never modified.
- If a verified Tab acceptance is followed only by a parenthesized refusal, question mark, or hesitation, the plugin skips one prediction and keeps only your note in later excerpts.
- With Predict on open enabled, context rebuilds from the session log after a restart, with restored turns marked as unknown origin. Turn it off to build context only from new turns.

</details>

---

## Settings

Changes in Settings under Autocomplete or on the plugin detail page take effect live and sync across windows connected to the same host. Upgrades keep saved preferences. Windows viewing the same session share heartbeat checks. Visible settings pages poll every 5 seconds and skip unchanged payloads, while hidden pages pause checks.

| Setting | Default | Behavior |
| :--- | :---: | :--- |
| Enable autocomplete | Off | Synced with the toolbar button. Turning it off cancels active predictions and clears ghost text |
| Esc dismisses suggestions | On | Turn off to leave <kbd>Esc</kbd> to DSH |
| Predict on open | On | Triggers one prediction when opening a session with completed turns, including after restart |
| Context rounds | `3` | Choose 1 to 5 recent exchanges sharing `maxInputChars` |
| Short-term memory | On | Turn off to send only recent full exchanges |
| Prediction model and test | Auto | Follows the session model by default, or pin a catalog model. Click Test model to check connectivity and latency without changing stats |
| Reasoning effort | Auto | Choose `auto`, `none`, `low`, `medium`, or `high`, saved in `~/.dsh/composer-autocomplete-config.json`. Deep prefers medium and other strategies prefer the lowest supported tier |
| Runtime limits | `25000 ms` / `4` candidates | Set per-prediction timeout from `100` to `120000 ms` and max fallback candidates from `1` to `4` under Model and strategy |
| Redact secrets before sending | On | Replaces common API keys, tokens, and URI passwords with `[REDACTED]` locally and records numeric hit counts |
| Filter breakdown and JSON export | None | Inspect filter rule counts under Quality and export an aggregate JSON summary with model and group labels, excluding chat text |

---

## Privacy, billing, and troubleshooting

Multi-window saves submit only edited fields. If a field conflicts, review the latest value before saving again. If the config file cannot be read, predictions pause until you repair the file and reload in Settings.

- Only plain text from completed turns in the current session is read, excluding unsent drafts, reasoning blocks, tool payloads, and images. Common API keys and tokens are redacted locally by default before sending. In Auto mode, predictions pause when the provider is unknown unless you allow cross-provider fallback. Pinned models always take precedence.
- Each prediction may attempt up to 4 candidates. Every provider that receives a request may bill for it, including abstentions, timeouts, and canceled calls.
- Local stats in `~/.dsh/composer-autocomplete-stats.json` store numeric counters only and never record prompts, suggestions, chat messages, or session IDs.

<details>
<summary>Troubleshooting blank suggestions or red dots</summary>

- An existing draft, an interrupted previous turn, or a model `ABSTAIN` leaves the composer blank with no red dot, error, or retry.
- A red dot or an inline `⚠` indicates a prediction failure. Check your model, login state, and quota. Raw provider error bodies are omitted from the composer and tooltip. Press <kbd>Esc</kbd> to dismiss the warning.
- `GET /composer-autocomplete/status` reports model selection, state, latency, and error codes. Keep its output private because it includes session IDs.

</details>

<details>
<summary>Advanced configuration</summary>

Edit the existing `config` block in [cordis.patch.yml](./cordis.patch.yml) and restart DSH completely:

| Key | Default | Description |
| :--- | :--- | :--- |
| `provider`, `model` | `auto` | Follow the session model. Does not send context to unknown providers unless cross-provider fallback is allowed |
| `strategy` | `balanced` | Fast caps context at 1 to 2 turns and 1,600 chars, disables short memory, and limits attempts to 1 candidate and 6 seconds. Deep uses up to 2 turns or the configured limit and prefers medium effort |
| `reasoningEffort` | `auto` | `auto`, `none`, `low`, `medium`, or `high`. Saved UI preferences take priority |
| `maxOutputTokens` | `512` | Output token cap per candidate. Truncated replies are discarded |
| `maxSuggestionChars` | `120` | Maximum characters for one suggestion |
| `maxInputChars` | `3600` | Character budget for recent full exchanges |
| `contextTurns` | `3` | Last 1 to 5 rounds. Saved UI preferences take priority |
| `memory` | `true` | Enable earlier local excerpts. Saved UI preferences take priority |
| `memoryChars`, `memoryRounds` | `600`, `6` | Total character and round caps for earlier excerpts |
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

## FAQ

<details>
<summary><b>1. Why do I not see ghost text right after installing?</b></summary>

Autocomplete starts off to avoid unexpected model calls. Click the toolbar button or turn it on in Settings under Autocomplete, keep the composer empty, and wait for a completed assistant reply. Click Test model under Model and strategy to verify connectivity.

</details>

<details>
<summary><b>2. How do I switch to a faster or cheaper model?</b></summary>

Open Settings, select Autocomplete, and pick a lighter model under Model and strategy, or switch to Fast strategy and lower Reasoning effort. Changes apply immediately without restarting. Click Test model to measure latency without affecting stats or session state.

</details>

<details>
<summary><b>3. What is the difference between <code>Tab</code> and <code>Ctrl/Alt/⌘ + →</code>?</b></summary>

- <kbd>Tab</kbd> inserts the entire suggestion at once and never sends automatically.
- <kbd>Ctrl/Alt/⌘</kbd> + <kbd>→</kbd> accepts one clause or phrase at a time. Keep pressing while the caret stays at the end to accept the rest. Moving the caret mid-draft or editing text restores native cursor movement.

</details>

<details>
<summary><b>4. How do Pause, Private session, and Secret redaction differ?</b></summary>

- Pause keeps session context and stops new predictions until resumed.
- Private session uses the toolbar lock icon to stop predictions and learning, clear plugin cache for that session, and prevent reloading history even after restart.
- Secret redaction is on by default, masks common API keys, tokens, and URI passwords with `[REDACTED]` locally before sending, and counts hits as numbers only.

</details>

<details>
<summary><b>5. Will upgrading to <code>2.4.0+</code> lose old settings or stats?</b></summary>

No. Legacy pricing, FX, currency, and daily budget fields are ignored on load while saved model selection, preferences, and historical stats stay intact. Export an aggregate snapshot anytime with Export JSON.

</details>

---

## Development and testing

This project has zero runtime dependencies and requires Node.js 18 or newer for checks and unit tests. After editing files in `client/`, run `npm run build:client` and keep the generated `client.js`. End users installing a release need no build step.

```bash
npm run check
npm test
```

Package verification uses `tar` and two temporary test dependencies in a scratch directory without logging in or publishing:

```bash
npm install --no-save --package-lock=false --ignore-scripts semver@7.8.6 yaml@2.9.1
npm run test:package
```

Tests cover host events, client slots and shortcuts, stability and hard timeouts, multi-window sync, provenance diffing, and context budgeting.

### Automated publishing

This repository publishes through [.github/workflows/publish.yml](./.github/workflows/publish.yml) using npm OIDC Trusted Publishing and creates the GitHub Release automatically. Do not run `npm publish` locally:

1. Bump the version in `package.json`, update `CHANGELOG.md`, and push to `main`.
2. Push a matching Git tag such as `git tag vX.Y.Z && git push origin vX.Y.Z`. GitHub Actions verifies the tag, runs checks and tests, publishes to npm with provenance, and creates the GitHub Release.

Further reading: [Architecture (zh)](./docs/ARCHITECTURE.md) · [Experiments (zh)](./docs/EXPERIMENT.md) · [Install guide (zh)](./docs/INSTALL.md) · [Issues](https://github.com/wphhyan/dsh-autocomplete-desktop/issues)

---

## License

[![License: MITNC-1.0](https://img.shields.io/badge/License-MITNC--1.0-2563eb.svg?style=flat-square)](./LICENSE)
[![Icons: Lucide ISC](https://img.shields.io/badge/Icons-Lucide%20ISC-0ea5e9.svg?style=flat-square)](./docs/THIRD-PARTY.md)

Licensed under [MIT + NO CLAUDE License (MITNC-1.0)](./LICENSE) © 2026 xKahnx, wphhyan. Upstream project: [xKahnx/dsh-codex-like-composer-autocomplete](https://github.com/xKahnx/dsh-codex-like-composer-autocomplete) (MITNC-1.0).

- Section 2 excludes Anthropic, its affiliates, and other defined Excluded Parties. Independent users may still choose their own tools (including Claude) for personal non-Anthropic use, without granting Anthropic rights to retain, train on, or evaluate with the Work. Preserve copyright notices, license text, and Section 2 in all redistributions and derivatives.
- The embedded Lucide icon `MessageSquareText` remains under the upstream ISC license. See [docs/THIRD-PARTY.md](./docs/THIRD-PARTY.md).
