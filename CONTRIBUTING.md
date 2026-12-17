# Development and testing

[Italiano](docs/sviluppo.md) · [User guide](README.md)

NotificationInbox is a standalone Vencord userplugin. The plugin entry point sits at the repository root, so the repository can be cloned directly into `src/userplugins/notificationInbox`. Only the plugin sources and stylesheet are loaded at runtime.

## How an alert reaches the inbox

1. **Capture** — `index.tsx` listens for `RPC_NOTIFICATION_CREATE` and incoming call events. Two Vencord replacements observe Discord’s selected-channel sound and popup paths in `NotificationStore`. Both keep the original receiver, arguments and return value. For channels awaiting confirmation, a `MESSAGE_CREATE` handler filters incoming events by metadata. It checks account eligibility, visibility, notification preferences and mentions without reading the message text, fetching more messages or changing consent.
2. **Destination** — `capture.ts` converts supported payloads to a short title, source, preview and destination IDs. The generic push handler extracts channel routes and the UI builds its own internal path. It never navigates to a raw URL from an event. For message previews, `media.ts` classifies attachments by MIME type or extension and groups them using localized labels. Check that alerts awaiting confirmation keep no attachment details.
3. **Storage** — `history.ts` prepends entries in arrival order, deduplicates messages and calls by their IDs and caps each account at 500 rows. It queues writes and guards against a previous account’s asynchronous load replacing the current view. Storage keys use the form `NotificationInbox:v1:<accountId>`.
4. **Navigation** — The modal uses Discord’s router. The row opens the recorded message when available. The **#** button omits the message ID. The trash button removes one local entry by key without navigating.
5. **Read status** — Observe `ReadStateStore` and compare the channel’s `ackMessageId` to message IDs as big integers. Never acknowledge a channel on the user’s behalf. Only message entries participate. Save the bell preference under `NotificationInbox:bellHidden:<accountId>` and reset it on the next new event.

## Language support

English is the default. Keep the Italian dictionary in `i18n.ts` in sync with the English one. TypeScript checks the keys. Use the plugin’s language setting for labels, date formatting, tooltips, accessibility text and search. Store a label key only for text the plugin generated. Display names, messages and Discord-supplied notification titles must pass through unchanged.

Version 1.0.0 stored plain strings. An old call is identifiable by its key, but other old entries can contain arbitrary user text. Preserve these strings instead of trying to infer their meaning.

## Repeatable checks

Run the following command at the plugin root with Node.js 24. It uses Node’s built-in TypeScript support and test runner. No package installation, Discord credentials or network access are needed.

```sh
node --test tests/inbox.test.mjs tests/windows.test.mjs tests/triage.test.mjs
```

The test module maps Vencord imports to in-memory fixtures. It covers ordering, duplicate events, invalid routes, calls, reactions, threads, reminders, preview limits, account isolation, the history cap, clearing, storage failures, language switching and legacy entries. It does not exercise Discord’s live Webpack modules or desktop notification permissions.

For the desktop build, follow the [installation instructions](README.md#installation). Run these commands from the **Vencord** root with dependencies installed.

```sh
pnpm test:ts
pnpm build --dev
```

### Windows scripts

After editing sources, CSS or `windows/bridge.template.txt`, run `node windows/build.mjs /path/to/Vencord` from the plugin root. This uses esbuild from Vencord’s installed dependencies. Commit both `windows/plugin.txt` and `windows/plugin.sha256`. The checksum detects accidental damage. It cannot authenticate the ZIP.

The batch file runs `windows/setup.js` with Windows JScript. It looks for a unique insertion point before the plugin manager starts. Uninstall strips the marked block. Keep the setup helper compatible with classic JScript.

We checked upgrades from v1.2.0 through v1.5.0 on three Vencord renderers, including a standard installation, one with the OrionQuests plugin and one built from source. Each restored file matched the original byte for byte. Additional tests cover multiple plugin registrations, large appended bundles and plugins added after NotificationInbox. The checksum on blocks written since v1.5.1 detects accidental edits inside the block. Legacy blocks have only structural checks. On Windows, the test suite uses real Windows Script Host, ADO and MSXML to read a binary ASAR fixture and verify a staged UTF-8 file. GitHub Actions runs this check on Windows. The process tests simulate Discord. Closing and reopening Discord on Windows still needs a native test.

### Manual smoke test

| Scenario | Expected result |
| --- | --- |
| Switch from English to Italiano and back | Labels and timestamps change. The same saved items and read states remain |
| Receive one eligible DM while another chat is selected | One new row and one badge increment, even if a banner and sound occur together |
| Disable desktop banners, keep message sounds on, receive a ping | The new row identifies the source |
| Click a server mention, then use **#** on a different row | The first action targets a message, the second opens the chat |
| Toggle unread filtering and type a search term | Both filters apply to the same list |
| Disable previews and receive a new message | Its text is absent. Existing previews remain until cleared |
| Restart, switch accounts and switch back | Each account shows its own saved history |
| Cancel clearing, then confirm clearing | Cancel preserves all rows. Confirm removes them for that account |

### Compatibility baseline

The initial build used [Vencord 1.15.22 at a272554](https://github.com/Vendicated/Vencord/commit/a27255465f7c22389c6347a666dce4d70153e520). During development, the notification replacements were checked against one Discord web Stable module with simulated dependencies across 256 combinations of settings and state. A separate Chromium harness exercised the React interface and IndexedDB with fictional users and simulated routing. The preview comes from that harness. These one-time checks are separate from the included Node tests. No signed-in Discord session was used.

Discord can change event names, payloads and internal sound paths. When updating a patch, verify that it still matches the intended call, preserves Discord’s normal behavior and produces one row per message. Do not commit Discord bundles, private messages, tokens or local storage dumps.

## Reporting problems

Include the operating system, Vencord revision, alert type, focus state, whether sound or a banner appeared, and a short reproduction. Redact personal content from screenshots and logs. For changes, add a focused regression test where possible and describe which manual checks you performed.

Use the [issue forms](https://github.com/GhostYT23/NotificationInbox/issues/new/choose) for new reports. See the [support guide](.github/SUPPORT.md) for examples.

### Reviewing issues

1. [Review new reports](https://github.com/GhostYT23/NotificationInbox/issues?q=is%3Aissue+is%3Aopen+label%3A%22needs+triage%22). Link duplicates to the original issue and close the duplicate.
2. Remove `needs triage` after the initial review. Use `needs info` for a specific follow-up question and remove it when answered. Add `confirmed` once a bug is verified.
3. Link the fix to its issue. Mention the first release containing the fix and explain how to check it.

### Triage and priorities

[All labels](https://github.com/GhostYT23/NotificationInbox/labels) · [High priority](https://github.com/GhostYT23/NotificationInbox/issues?q=is%3Aissue+is%3Aopen+label%3A%22priority%3A+high%22) · [Waiting for details](https://github.com/GhostYT23/NotificationInbox/issues?q=is%3Aissue+is%3Aopen+label%3A%22needs+info%22)

Forms label the report type and Italian submissions. The issue workflow runs once on opening and adds matching area, build and Windows labels from the first two dropdowns. The optional **Additional plugins** field accepts multiple names. A populated field adds the generic `additional plugins` label. It never sets priority or closes reports. Correct labels manually after edits. Keep the form wording and the [classifier](.github/scripts/triage.mjs) in sync.

Choose one priority after checking impact and reproducibility.

| Label | Use when |
| --- | --- |
| `priority: critical` | Confirmed data loss or Discord cannot start and there is no workaround |
| `priority: high` | A core function is broken for many users or a major regression is confirmed |
| `priority: normal` | The issue is reproducible with limited impact or a workaround |
| `priority: low` | Cosmetic polish or a non-blocking improvement |

Use `regression` when a previous version worked. Move from `in progress` to `needs testing` when a fix is available. Link any dependency tracked under `upstream`. Keep vulnerability details out of issues and follow the [security policy](.github/SECURITY.md#english).
