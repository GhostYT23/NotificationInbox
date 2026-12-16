# NotificationInbox for Vencord

**[Download v1.0.0 (.zip)](https://github.com/GhostYT23/NotificationInbox/archive/refs/tags/v1.0.0.zip)** · [Italiano](../README.md) · [Development and testing](../CONTRIBUTING.md) · [MIT](../LICENSE)

Heard a ping but missed the banner? Open the bell below Home or press **Alt + Shift + N** while Discord has focus. The newest notification appears first. Click a row to jump to the message, or **#** to open its chat without targeting a message. The interface is in Italian.

![Inbox preview with fictional notifications in a test harness](preview.png)

## Install on desktop

Custom plugins require a Vencord source build. Client modifications may violate [Discord’s terms](https://discord.com/terms).

If you already build Vencord, run the last two commands from its root directory. Otherwise, install [Git](https://git-scm.com/downloads), [Node.js](https://nodejs.org/) 22 or newer and [pnpm](https://pnpm.io/installation) first.

```sh
git clone https://github.com/Vendicated/Vencord.git
cd Vencord
pnpm install --frozen-lockfile
git clone https://github.com/GhostYT23/NotificationInbox.git src/userplugins/notificationInbox
pnpm build --dev
```

For a ZIP installation, skip the plugin clone command. Extract the archive, rename `NotificationInbox-1.0.0` to `notificationInbox` and place that folder in `Vencord/src/userplugins/`. Check that the entry point is exactly `Vencord/src/userplugins/notificationInbox/index.tsx` before building.

If this is your first time using this source build, quit Discord completely, run `pnpm inject` from the Vencord directory and select your Discord installation. Keep that directory in place. Start Discord, enable **NotificationInbox** in **User Settings → Vencord → Plugins** and restart to apply the patches.

To verify, ask someone to send you a DM with notifications enabled while you view a different channel. Open the inbox and click the new entry.

## Using the inbox

- **Solo da leggere** shows unread items. Search matches the title, source or preview.
- **Segna tutte come lette** marks every inbox entry as read, including filtered items. Opening a channel can also change Discord’s own read state.
- **Svuota inbox → Elimina tutto** clears this account’s entire local inbox.
- For deleted messages, try **#**. It cannot restore revoked channel permissions. Clicking a call opens its chat without accepting it.

## Coverage and privacy

The plugin captures Discord message notification events, including sound-only paths, and supports incoming rings, notified reactions, reminders, new threads and scheduled events with a destination. Some friend alerts open Friends. Discord may still report eligible messages when sound is disabled. Prior notifications, mobile-only pushes, suppressed events and voice join/leave sounds are outside its scope. Discord updates can affect the internal hooks.

Vencord’s local IndexedDB stores up to 500 entries per account. Entries include timestamps, read state, destination IDs, source, title and optional previews of up to 180 characters. The plugin does not upload history. Previews are enabled by default and can survive message deletion. Anyone with access to the local profile may be able to read them. Disable previews in plugin settings for future items. Clear the inbox to remove stored entries before uninstalling.

## Update, remove or troubleshoot

From the Vencord root, run `git -C src/userplugins/notificationInbox pull --ff-only` or replace the extracted plugin directory. Run `pnpm build --dev` and restart. To remove, clear local history if desired, disable the plugin, move its folder outside `src/userplugins`, rebuild and restart.

If the plugin is missing, verify the entry point and confirm Discord uses the same checkout you built. If the bell is hidden, try the shortcut and disable custom server-list themes. For missing alerts, check channel notification settings and restart Discord. A storage warning means recent changes might only exist in memory.

The original plugin and documentation are MIT licensed. [Vencord](https://github.com/Vendicated/Vencord) retains its own GPL-3.0-or-later license. No Discord client code or Vencord builds are included.
