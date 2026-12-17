# NotificationInbox for Vencord

[![Inbox and issue forms](https://github.com/GhostYT23/NotificationInbox/actions/workflows/inbox.yml/badge.svg?branch=main)](https://github.com/GhostYT23/NotificationInbox/actions/workflows/inbox.yml) [![Windows setup tests](https://github.com/GhostYT23/NotificationInbox/actions/workflows/windows-reader.yml/badge.svg?branch=main)](https://github.com/GhostYT23/NotificationInbox/actions/workflows/windows-reader.yml)

**Find the Discord ping you missed.** NotificationInbox gives you a searchable local history, direct links to messages and synced read status. Available in English and Italian. *By [GhostYT23](https://github.com/GhostYT23)*

**[Download v1.5.2 (.zip)](https://github.com/GhostYT23/NotificationInbox/archive/refs/tags/v1.5.2.zip)** · [Italiano](docs/italiano.md) · [Installation](#installation) · [Development and testing](CONTRIBUTING.md) · [Report an issue](https://github.com/GhostYT23/NotificationInbox/issues/new/choose) · [MIT](LICENSE)

**Press Alt + Shift + N** or click the bell below Home. The newest alerts appear first, even when Discord only played a sound. History stays on your device, up to 500 entries per account.

![Inbox with an NSFW alert, two photos and a video with a caption, a GIF and a call.](docs/preview.png)

*Preview with fictional data in a test environment. Your Discord theme may look different.*

## Language

English is the default. To switch to Italian, open **Vencord → Plugins → NotificationInbox → ⚙ → Language**, choose **Italiano** and save. This changes only the plugin.

The setting updates the interface, date formats and built-in labels on notifications saved since v1.1.0. Names, messages and titles supplied by Discord keep their original text. Some alerts saved by v1.0.0 retain their original Italian labels.

## Installation

### Windows with Vencord already installed

1. [Download the ZIP](https://github.com/GhostYT23/NotificationInbox/archive/refs/tags/v1.5.2.zip), right-click it and choose **Extract All**. Open the extracted folder containing `INSTALL.cmd`. Keep the `windows` subfolder beside it.
2. **Finish calls and save your work.** Double-click **`INSTALL.cmd`**. It force-closes Discord and reopens it. No PowerShell, Git, Node.js or administrator privileges are required.
3. Press **Alt + Shift + N** in Discord. If you previously disabled the plugin, enable it in Vencord settings and restart Discord.

**Optional compatibility check.** Leave your preferred Discord client open and double-click `CHECK.cmd`. It verifies the same plugin SHA-256 checksum as `INSTALL.cmd` and checks compatibility without closing Discord or changing files. If it prints `Ready for INSTALL.cmd`, you can run the install script.

The script reads Discord’s link to Vencord. It recognizes the standard AppData build, source checkouts linked with `pnpm inject` and locations set through `VENCORD_USER_DATA_DIR` or `DISCORD_USER_DATA_DIR`. If it reports `source / pnpm inject`, it leaves any unused AppData copy alone. Building Vencord again can remove the plugin. Run `INSTALL.cmd` again or integrate the plugin into your source build as described below.

Before closing Discord the script checks the package, stages the change and verifies a backup. It edits only `dist\renderer.js` in the active build. It leaves other plugins’ backup folders, themes and settings alone. Backups are under the active Vencord folder in `dist.notificationInbox-backup` or, for source builds, `dist\notificationInbox-backup`.

**Using other plugins?** The script checks that removing the NotificationInbox block from the proposed file leaves the same surrounding code as before. It works by comparing the entire Vencord renderer, regardless of plugin names. If another plugin changes how Vencord starts, the script may stop before closing Discord. Use the source instructions in that case. A successful check confirms that setup preserves the other code. Plugins that change the same Discord feature can still conflict at runtime.

It supports recognized Discord Stable, PTB and Canary installations under `%LOCALAPPDATA%`. It reopens previously running clients. If all clients are closed and exactly one is compatible, it starts that one. If several are compatible, start the one you want first. Wait for any updates to finish before retrying. For unrecognized builds or systems with Windows Script Host disabled, use the source instructions.

### Build from source

This is an alternative for Windows, macOS and Linux. Choose one method. NotificationInbox is an independent [Vencord](https://github.com/Vendicated/Vencord) userplugin. Client modifications may violate [Discord’s terms](https://discord.com/terms).

#### If you already build Vencord

Run these commands from the Vencord root directory.

```sh
git clone https://github.com/GhostYT23/NotificationInbox.git src/userplugins/notificationInbox
pnpm build --dev
```

If Discord already uses this checkout, [enable the plugin](#enable-the-plugin). Otherwise, completely quit Discord, including the tray icon, and run `pnpm inject` first.

#### If this is your first source build

Install [Git](https://git-scm.com/downloads), [Node.js](https://nodejs.org/) 22 or later and [pnpm](https://pnpm.io/installation). Open a terminal where you want to keep Vencord.

```sh
git clone https://github.com/Vendicated/Vencord.git
cd Vencord
pnpm install --frozen-lockfile
git clone https://github.com/GhostYT23/NotificationInbox.git src/userplugins/notificationInbox
pnpm build --dev
```

Quit Discord completely, run `pnpm inject` from the same directory and select your Discord installation. Keep the Vencord directory in place because Discord now uses that local build.

#### Using the ZIP as plugin source

Replace the **plugin** clone command above with these steps before building.

1. Extract [NotificationInbox v1.5.2](https://github.com/GhostYT23/NotificationInbox/archive/refs/tags/v1.5.2.zip). Rename the folder containing `index.tsx` from `NotificationInbox-1.5.2` to `notificationInbox`.
2. Move it into `Vencord/src/userplugins/`. Create the parent folder if needed.
3. Check that the file is at `Vencord/src/userplugins/notificationInbox/index.tsx`. Resume with `pnpm build --dev` and follow the steps for your installation above.

#### Enable the plugin

1. Reopen Discord and go to **User Settings → Vencord → Plugins**.
2. Enable **NotificationInbox** and restart Discord to apply the patches.
3. To test it, ask someone to send you a DM with notifications enabled while you view another channel. Open the inbox and click the newest row.

## Controls

| Action | What happens |
| --- | --- |
| Bell or **Alt + Shift + N** | Opens the inbox while Discord has focus. The badge counts unread entries. |
| **Hide bell** | Hides the bell for this account until a new alert arrives, even after a restart. **Alt + Shift + N** still opens the inbox. Choose **Show bell** to restore it early. |
| Trash icon on a row | Removes only that notification from this device. The Discord message stays in the chat. |
| Click a row | Opens the message when an ID is available, or its chat or server. A call opens the chat without answering. |
| **#** | Opens just the chat. Useful if the original message was deleted. |
| Search / **Unread only** | Filters by title, server, channel, preview or read state. |
| **Mark all as read** | Marks every inbox entry as read, including hidden results. |
| **Clear inbox → Delete all** | Deletes the current account’s local history, including hidden results. |

**Read status follows Discord.** Read a DM or a channel message in the chat and the inbox updates its unread count. It marks message notifications through the last message Discord reports as read in that chat. Later messages, calls, reactions and reminders keep their status.

If Discord supplies no read position, you can still click the entry or use **Mark all as read**. This button only affects your inbox. Marking a chat unread in Discord does not reopen old inbox entries.

## Which notifications appear?

- Messages Discord selects for notifications, including DMs, group chats, mentions and channels set to **All Messages**. This includes sound-only alerts and the dedicated sound for the open chat.
- Incoming calls that ring for your account, notified reactions, reminders, new threads, events and other alerts with a supported destination. Some friend alerts open Friends.
- Capture starts when the plugin is active and Discord is open. It cannot retrieve earlier alerts, mobile-only pushes, events suppressed upstream or voice join and leave sounds.
- Discord can emit notification events with sound disabled. An inbox entry does not guarantee that a sound played.

### Attachments

With **Notification previews** enabled, new message entries can show attachment types and counts alongside the caption. For example, **Photo ×2 · Video** means two images and one video. The inbox also recognizes GIFs, audio, voice messages, PDFs, documents, archives and stickers. Try searching for **Photo**, **GIF** or **NSFW**.

The plugin uses metadata supplied by Discord and recognizes standalone Tenor and Giphy GIF links. Unknown file types appear as **Attachment**. No files are downloaded. Turning previews off stops the inbox from saving captions and attachment types for new messages.

### Age-restricted channels

**Age-restricted channel alerts** is on by default. When Discord marks your account as eligible and delivers a message event, the inbox can show the server, channel and time before you select **Continue**. This applies to allowed mentions and channels set to **All Messages**. These entries update the badge without adding a sound or desktop banner.

Look for the **NSFW** badge. **Click the notification** to open the message and select **Continue** if Discord prompts you. The **#** button opens just the chat. Before confirmation, the entry keeps navigation IDs without a sender, caption or attachment type. New notifications after confirmation use your usual preferences. Earlier metadata-only entries stay preview-free. The same confirmation check covers reminders, reactions and generic message alerts. When confirmation is pending, the inbox masks older restricted previews in the list and search. Clear the inbox to remove stored previews from older versions.

Hidden or muted channels, blocked senders, silent messages, Do Not Disturb and restricted hours are excluded. You can turn the feature off in NotificationInbox settings.

## Privacy and retention

The latest **500 entries per account** stay in Vencord’s local IndexedDB storage. Each entry includes a timestamp, read status, source, title and navigation IDs. Previews of up to 180 characters are enabled by default. The plugin does not upload history.

A message delivered through multiple Discord notification paths shares one inbox entry and read status. After removal or clearing, the plugin remembers up to 500 recently deleted event keys in memory for the active account session to ignore repeat deliveries. No deleted text is kept in this list.

A preview may survive deletion of the original message. Anyone with access to the local profile might be able to read it. Disable **Notification previews** in plugin settings to stop saving new previews. Use **Clear inbox** to remove existing entries. Signing out or disabling the plugin leaves the archive intact.

## Update or uninstall

**Windows scripts.** Run the new release’s `INSTALL.cmd` to update. Run it again if a Vencord update or another plugin replaces the renderer. An identical install leaves Discord running. Double-click `UNINSTALL.cmd` to remove only this plugin and restart Discord. History stays on your device. Use **Clear inbox** before uninstalling to delete it.

If final verification fails, the script attempts to restore the previous file. If Discord stops opening, quit it completely including the tray icon. Copy `renderer.js` from the backup printed by the script into the `dist` directory of the same Vencord build. Use only the backup made just before the change, for the same Vencord version.

For Git installations, run these commands from the Vencord root and restart Discord.

```sh
git -C src/userplugins/notificationInbox pull --ff-only
pnpm build --dev
```

For source builds from a ZIP, replace the plugin folder, rebuild and restart. To uninstall, clear the inbox first if you want to remove its history. Disable the plugin, move its folder outside `src/userplugins`, rebuild and restart.

## Troubleshooting

| Problem | What to check |
| --- | --- |
| No verified Vencord link | Restart Discord after updates, then run `CHECK.cmd`. If it fails, include the error in the [installation form](https://github.com/GhostYT23/NotificationInbox/issues/new?template=02-setup-en.yml) after removing personal paths. |
| “VBArray expected” or “Prevista VBArray” at step 1 | Extract v1.2.1 or later into a fresh folder and run its `INSTALL.cmd`. Replace the entire package, including `windows/setup.js`. No uninstall or backup restore is needed. |
| Git reports a SHA-256 error | Update Git or use the ZIP download. |
| Plugin missing | On Windows check whether an update replaced the file. Try `INSTALL.cmd` again. For source builds check the path to `index.tsx` and the build output. Confirm that Discord uses the same checkout you built. |
| Bell hidden | Press **Alt + Shift + N** with Discord focused and select **Show bell** if available. Temporarily disable themes that change the server list. |
| Missing notifications | Check channel notification settings and restart Discord. Updates to Discord can change internal events. |
| Message unavailable | Try **#**. The message may have been deleted or you may have lost access. |
| Storage warning | Check free disk space and profile storage permissions. If loading fails, keep Discord open. The plugin retries automatically and merges new arrivals with saved history. Pending entries are in memory until storage recovers. |

## Help and feedback

[Search existing issues](https://github.com/GhostYT23/NotificationInbox/issues?q=is%3Aissue) before opening a new one. If you find the same problem, add your version and any new steps to that thread.

[Report a bug](https://github.com/GhostYT23/NotificationInbox/issues/new?template=01-bug-en.yml) · [Installation problems](https://github.com/GhostYT23/NotificationInbox/issues/new?template=02-setup-en.yml) · [Request a feature](https://github.com/GhostYT23/NotificationInbox/issues/new?template=03-feature-en.yml) · [Ask a question](https://github.com/GhostYT23/NotificationInbox/issues/new?template=04-help-en.yml)

[Report a documentation or translation error](https://github.com/GhostYT23/NotificationInbox/issues/new?template=05-docs.md) · [Security](.github/SECURITY.md#english) · [Community guidelines](.github/CODE_OF_CONDUCT.md#english) · [Changelog](CHANGELOG.md#english)

**Issues are public.** Remove usernames, tokens, private messages and personal paths from screenshots and error messages. [Reporting tips](.github/SUPPORT.md)

## License

The original plugin code and documentation use the [MIT License](LICENSE). Vencord retains its [GPL-3.0-or-later license](https://github.com/Vendicated/Vencord/blob/main/LICENSE). This repository includes neither Vencord builds nor Discord client code.
