# Using Wispr Flow with HisabBol

HisabBol accepts system dictation through its editable command field. The installed dictation app inserts text the same way as other ordinary text input. HisabBol does not need a provider API, browser extension, or provider-specific shortcut.

## Manual check on Windows

1. Start a disposable fictional finale instance using the [local startup instructions](HISABSECURE.md#start-an-isolated-local-finale-instance). Open its `/sandbox/` page in Chrome or Edge. Verify the fictional demo label.
2. Open the installed Wispr Flow app and complete any sign-in or microphone setup using its own interface. Select the language or dictation settings you intend to test. Use the shortcut shown in the installed app.
3. In HisabBol, stop any active microphone session. Click **Type or dictate** or Tab to the **Type or dictate a command** field. The first button focuses the field and ends built-in listening.
4. Dictate “Ramesh credit thirty five rupees.” Stop dictation in Wispr Flow. Verify that the text appears in the field, stays editable, and has not produced a draft or receipt. Correct the transcript by typing if needed.
5. With text still in the field, click the HisabBol microphone. Verify that the text stays intact and the built-in microphone stays idle. Submit the edited text with Enter or Send. Verify the ₹35 review and the unchanged balance.
6. Dictate and send “Confirm credit” into the field. Verify that HisabBol directs you to the review card without saving. Click **Confirm** once and verify one ₹35 entry and one receipt. Check that rapid repeated Enter or clicks do not create another entry.
7. Repeat with one Hindi or Hinglish command and one Marathi command from the [benchmark](VOICE-BENCHMARK.md). Record the raw inserted text before editing, and record the observed review separately.

Enter submits the text and Shift+Enter inserts a line break. Submit normalizes whitespace and typographic apostrophes while preserving numbers, currency, dates, and negation. Built-in speech still uses its existing review and explicit approval rules. The editable field remains available if the browser microphone is denied.

Windows registered Wispr Flow as installed. Automated coverage used browser text insertion and simulated callbacks. A live Wispr Flow utterance, recognition accuracy and capture permissions remain pending until the manual check is run.
