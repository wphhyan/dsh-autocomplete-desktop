**Ghost text suggests one message in an empty composer.** Press Tab to accept all or Ctrl/Alt/⌘ + → to accept the first phrase for review and editing. Esc dismisses it. The model should follow your stated intent, avoid new tasks or approvals, and leave the draft blank when unsure.

- **Private session**. Use the lock in the composer and wait for confirmation. Unlike pause, this stops plugin prediction and learning and clears plugin context. After exit only new turns are used. A temporary or unsaved lock may allow history to reload after restart. This does not affect DSH chat or retract existing requests.
- **Local writing preferences** are off by default. When enabled, the plugin aggregates message length, question marks, punctuation and feedback by suggestion length across sessions. After at least eight typed samples with 75% agreement on a trait, a fixed style hint may accompany the prediction request. You can inspect and clear aggregates in Personalization. Switching off retains them without learning or using them.

- **Enable autocomplete** starts off. Once enabled, the bubble pauses or resumes this session. Paused turns can be used after resuming. A completed turn in a recently active composer can trigger an extra prediction. Up to four candidates may be tried, with possible charges.
- **Esc dismisses the suggestion** starts on. Turn it off to leave Esc to DSH. Clearing your draft can restore a valid suggestion.
- **Predict when opening a session** starts on. Opening a conversation with completed history after a restart can trigger a prediction. Turn this off to wait for new turns.
- **Context rounds** defaults to three. Choose 1–5 recent rounds within 3,600 characters. **Short-term memory (earlier rounds in this session)** starts on. It adds up to six earlier rounds within 600 characters total. You can turn it off. Local extraction needs no extra model call, but more input can cost more.
- **Prediction quality (today)** shows acceptance, edits, ignored suggestions, abstention, filter rule breakdown, secret redaction hit count, latency and token usage, with one-click aggregate JSON export (includes model/group labels, no prompts or chat text). Reset clears every day and group while keeping drafts.

Upgrades keep saved preferences and apply new defaults only to missing fields. Only sent messages join the conversation. V2.8 favors your own wording, discourages repetition and distinguishes proposals in replies from decisions you made. Auto follows the session model. An unknown provider pauses predictions unless you explicitly allow other providers. Timeouts and failures show a warning and red dot. Statistics store aggregate data only. See `README.en.md` for details.

Some changes grew out of a ChatGPT text-prediction test and prompt review.
