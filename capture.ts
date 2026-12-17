// SPDX-License-Identifier: MIT
// Copyright (c) 2026 GhostYT23

import { definePluginSettings } from "@api/Settings";
import { OptionType } from "@utils/types";
import type { Channel } from "@vencord/discord-types";
import { findStoreLazy } from "@webpack";
import { ChannelStore, GuildMemberStore, GuildStore, PermissionsBits, PermissionStore, RelationshipStore, SelfPresenceStore, UserGuildSettingsStore, UserStore } from "@webpack/common";

import { activate, add, type Entry } from "./history";
import { type Label, strings } from "./i18n";
import { describeMedia, type MediaKind, type MediaMessage } from "./media";

export function currentStrings(): ReturnType<typeof strings> {
    return strings(settings.pluginName ? settings.store.language : "en");
}

export const settings = definePluginSettings({
    language: {
        type: OptionType.SELECT,
        get displayName() { return currentStrings().language; },
        get description() { return currentStrings().languageHelp; },
        options: [
            { label: "English", value: "en", default: true },
            { label: "Italiano", value: "it" }
        ]
    },
    restrictedNotices: {
        type: OptionType.BOOLEAN,
        get displayName() { return currentStrings().restrictedNotices; },
        get description() { return currentStrings().restrictedHelp; },
        default: true
    },
    previews: {
        type: OptionType.BOOLEAN,
        get displayName() { return currentStrings().previews; },
        get description() { return currentStrings().previewHelp; },
        default: true
    }
});

interface Message extends MediaMessage {
    id: string;
    channel_id: string;
    guild_id?: string;
    author?: { id: string; username?: string; global_name?: string; };
    mentions?: { id: string; }[];
    mention_everyone?: boolean;
    mention_roles?: string[];
}

interface Notice {
    optimistic?: boolean;
    type?: string;
    channelId?: string;
    messageId?: string;
    message?: Message;
    body?: string;
    title?: string;
    route?: string;
    reactorUserId?: string;
    trackingType?: string;
    savedMessage?: { message?: Message; saveData?: { channelId?: string; }; };
    channel?: { id: string; guild_id?: string; name?: string; };
    instance?: { guild_id: string; channel_id: string; topic?: string; };
    guild_id?: string;
    channel_id?: string;
    entity_type?: number;
    name?: string;
    userId?: string;
    activity?: { name?: string; };
    voiceStates?: { userId: string; channelId?: string; guildId?: string; }[];
    trackingProps?: { notif_type?: string; channel_id?: string; guild_id?: string; message_id?: string; };
    options?: { fallbackDeepLink?: string; tag?: string; isUserAvatar?: boolean; };
    ongoingRings?: Record<string, unknown>;
}

function snowflake(value?: string) {
    return typeof value === "string" && /^\d{1,20}$/.test(value) ? value : undefined;
}

function clean(value?: string) {
    return typeof value === "string" ? value.replace(/\s+/g, " ").trim().slice(0, 180) : "";
}

function userName(id?: string) {
    const user = id && UserStore.getUser(id);
    return user ? user.globalName || user.username : "";
}

const Agreement = findStoreLazy("GuildNSFWAgreeStore") as { didAgree(guildId: string): boolean; };
const Family = findStoreLazy("FamilyCenterStore") as { isCurrentUserInRestrictedHours(): boolean; };
const RequiredAction = findStoreLazy("UserRequiredActionStore") as { hasAction(): boolean; };

function restrictedChannel(channel: Channel) {
    const guildId = channel.guild_id;
    if (!guildId) return false;
    const level = GuildStore.getGuild(guildId)?.nsfwLevel;
    return !!(channel.isNSFW?.() || channel.nsfw || level === 1 || level === 3 ||
        (channel.isThread?.() && ChannelStore.getChannel(channel.parent_id)?.isNSFW()));
}

function waitingForConfirmation(channel: Channel) {
    return restrictedChannel(channel) && (UserStore.getCurrentUser()?.nsfwAllowed !== true || !Agreement.didAgree(channel.guild_id));
}

// Older versions may have stored a reminder or a reaction preview while
// confirmation was pending. Mask it before localization, search and rendering.
export function forDisplay(entry: Entry): Entry {
    if (entry.guildId === "@me" || entry.titleKey === "restricted") return entry;
    try {
        const channel = entry.channelId ? ChannelStore.getChannel(entry.channelId) : undefined;
        if (!entry.nsfw && (!channel || !restrictedChannel(channel))) return entry;
        if (channel && UserStore.getCurrentUser()?.nsfwAllowed === true && Agreement.didAgree(entry.guildId)) return entry;
    } catch {
        // If a Discord store is unavailable, do not expose restricted content.
    }
    return {
        ...entry, nsfw: true, titleKey: "restricted", title: "", previewKey: undefined,
        preview: "", media: undefined
    };
}

function mentionsAccount(message: Message, guildId: string, account: string) {
    if (message.mentions?.some(user => user.id === account)) return true;
    if (message.mention_everyone && !UserGuildSettingsStore.isSuppressEveryoneEnabled(guildId)) return true;
    if (!message.mention_roles?.length || UserGuildSettingsStore.isSuppressRolesEnabled(guildId)) return false;
    const member = GuildMemberStore.getMember(guildId, account);
    return message.mention_roles.some(role => member?.roles.includes(role));
}

// Secondary alerts may refer to a message without being that message.
// Keep a single ID for repeat delivery of the very same anonymous event.
const eventKeys = new WeakMap<Notice, string>();

function eventKey(event: Notice) {
    let key = eventKeys.get(event);
    if (!key) {
        key = crypto.randomUUID();
        eventKeys.set(event, key);
    }
    return key;
}

// Discord can omit the notification event until the user opens a gated channel.
// Only read routing and notification metadata from live events already delivered.
export function captureRestricted(event: Notice) {
    try {
        const { message } = event;
        if (!message || event.optimistic || !settings.store.restrictedNotices) return;
        const channel = ChannelStore.getChannel(message.channel_id);
        if (!channel?.guild_id || !waitingForConfirmation(channel)) return;
        const channelId = snowflake(message.channel_id);
        const messageId = snowflake(message.id);
        if (!channelId || !messageId || !message.author?.id || message.author.id === UserStore.getCurrentUser()?.id) return;
        recordRestricted(event, channel, channelId, messageId, "message:" + messageId);
    } catch {
        // Missing stores or uncertain permissions must never produce an entry.
    }
}

function recordRestricted(event: Notice, channel: Channel, channelId: string, messageId: string, key: string) {
    const user = UserStore.getCurrentUser();
    const guildId = snowflake(channel.guild_id);
    const message = event.savedMessage?.message ?? event.message;
    const author = message?.author?.id;
    if (!user?.nsfwAllowed || !guildId || event.optimistic || !settings.store.restrictedNotices) return;
    if (event.channelId && event.channelId !== channelId || message?.guild_id && message.guild_id !== guildId) return;
    if (((message?.flags ?? 0) & (1 << 12)) !== 0 || channel.isManaged() ||
        !PermissionStore.can(PermissionsBits.VIEW_CHANNEL, channel) ||
        (author && RelationshipStore.isBlockedOrIgnored(author)) ||
        (event.reactorUserId && RelationshipStore.isBlockedOrIgnored(event.reactorUserId)) ||
        SelfPresenceStore.getStatus() === "dnd" || Family.isCurrentUserInRestrictedHours() || RequiredAction.hasAction()) return;
    const prefs = UserGuildSettingsStore;
    if (prefs.isGuildOrCategoryOrChannelMuted(guildId, channelId) || prefs.allowNoMessages(channel)) return;
    if (!prefs.allowAllMessages(channel) && (!message || !mentionsAccount(message, guildId, user.id))) return;
    const guild = GuildStore.getGuild(guildId);
    if (!guild) return;
    void activate(user.id);
    add({
        key, time: Date.now(), read: false,
        guildId, channelId, messageId, source: clean(guild.name + " › #" + (channel.name || channelId)),
        nsfw: true, titleKey: "restricted", title: currentStrings().labels.restricted, preview: ""
    });
}

export function capture(event: Notice) {
    try {
        const account = UserStore.getCurrentUser()?.id;
        if (!account || !event) return;
        const message = event.savedMessage?.message ?? event.message;
        let channelId = message?.channel_id ?? event.channelId;
        let guildId = message?.guild_id;
        let messageId = message?.id;
        let title: string | undefined;
        let titleKey: Label | undefined;
        let previewKey: Label | undefined;
        let media: MediaKind[] | undefined;
        let key: string | undefined;
        let friends = false;
        let generic = false;
        // Resolve only routing data until we know whether the channel can show content.
        switch (event.type) {
            case "MESSAGE_CREATE":
            case "RPC_NOTIFICATION_CREATE":
                if (!message || message.author?.id === account || !snowflake(message.id)) return;
                key = "message:" + message.id;
                break;
            case "CALL_CREATE":
            case "CALL_UPDATE":
                if (event.ongoingRings?.[account] == null || !event.messageId) return;
                key = "call:" + event.messageId;
                titleKey = "call";
                break;
            case "REACTION_NOTIFICATION_SENT":
                break;
            case "MESSAGE_REMINDER_DUE":
                channelId ??= event.savedMessage?.saveData?.channelId;
                titleKey = "reminder";
                break;
            case "THREAD_CREATE":
                channelId = event.channel?.id;
                guildId = event.channel?.guild_id;
                titleKey = "thread";
                break;
            case "STAGE_INSTANCE_UPDATE":
                channelId = event.instance?.channel_id;
                guildId = event.instance?.guild_id;
                titleKey = "stage";
                break;
            case "VOICE_STATE_UPDATES": {
                const state = event.voiceStates?.find(v => v.userId === account);
                channelId = state?.channelId;
                guildId = state?.guildId;
                titleKey = "invite";
                break;
            }
            case "ACTIVITY_START":
                if (!event.userId) return;
                channelId = ChannelStore.getDMFromUserId(event.userId);
                friends = !channelId;
                break;
            case "GENERIC_PUSH_NOTIFICATION_SENT":
            case "NOTIFICATION_CREATE": {
                const route = event.route ?? event.options?.fallbackDeepLink ?? "";
                const match = route.match(/^(?:(?:https|discord):\/\/(?:canary\.|ptb\.)?discord\.com)?\/channels\/(\d+|@me)(?:\/(\d+))?(?:\/(\d+))?(?:[?#/]|$)/);
                const tracked = event.trackingProps?.channel_id;
                if (tracked && match?.[2] && tracked !== match[2]) return;
                guildId = event.trackingProps?.guild_id ?? match?.[1] ?? guildId;
                channelId = event.trackingProps?.channel_id ?? match?.[2] ?? channelId;
                messageId = event.trackingProps?.message_id ?? match?.[3] ?? messageId;
                friends = !channelId && event.options?.isUserAvatar === true && !!snowflake(event.options.tag);
                const kind = event.trackingProps?.notif_type ?? event.trackingType ?? "";
                if (snowflake(messageId) && snowflake(channelId) && !/reaction|remind|call/i.test(kind)) {
                    key = "message:" + messageId;
                    generic = true;
                }
                break;
            }
            default:
                if (event.entity_type == null || !event.guild_id) return;
                guildId = event.guild_id;
                channelId = event.channel_id;
                titleKey = "event";
        }

        channelId = snowflake(channelId);
        messageId = snowflake(messageId);
        const channel = channelId ? ChannelStore.getChannel(channelId) : undefined;
        guildId = snowflake(channel?.guild_id) ?? snowflake(guildId);
        if (!channelId && !guildId && !friends) return;
        // Unresolved message destinations cannot be checked for age restrictions.
        if (messageId && !channel) return;
        if (channel && channelId && waitingForConfirmation(channel)) {
            if (event.type === "MESSAGE_CREATE" || event.type === "RPC_NOTIFICATION_CREATE") return captureRestricted(event);
            if (messageId) recordRestricted(event, channel, channelId, messageId, key ?? eventKey(event));
            return;
        }

        const { previews } = settings.store;
        let preview = previews ? event.body : undefined;
        switch (event.type) {
            case "MESSAGE_CREATE":
            case "RPC_NOTIFICATION_CREATE": {
                if (!message) return;
                title = message.author?.global_name || userName(message.author?.id) || message.author?.username || event.title;
                if (!title) titleKey = "message";
                if (previews) {
                    const { kinds, caption } = describeMedia(message);
                    if (kinds.length) {
                        preview = caption;
                        if (!caption && kinds.length === 1 && (kinds[0] === "attachment" || kinds[0] === "sticker")) {
                            previewKey = kinds[0];
                        } else {
                            media = kinds;
                        }
                    } else {
                        preview = preview || caption;
                    }
                }
                break;
            }
            case "REACTION_NOTIFICATION_SENT":
                title = event.title;
                if (!title) titleKey = "reaction";
                break;
            case "MESSAGE_REMINDER_DUE": if (previews) preview = message?.content; break;
            case "THREAD_CREATE": preview = event.channel?.name; break;
            case "STAGE_INSTANCE_UPDATE": preview = event.instance?.topic; break;
            case "ACTIVITY_START":
                title = userName(event.userId);
                preview = event.activity?.name;
                break;
            case "GENERIC_PUSH_NOTIFICATION_SENT":
            case "NOTIFICATION_CREATE":
                title = event.title;
                if (!title) titleKey = "notification";
                break;
            default:
                if (titleKey === "event") preview = event.name;
        }
        const guild = guildId && GuildStore.getGuild(guildId);
        const group = channel?.type === 3;
        const name = channel?.name || event.channel?.name;
        const source = guildId
            ? [guild && guild.name || "Server " + guildId, channelId && "#" + (name || channelId)].filter(Boolean).join("  ›  ")
            : friends ? ""
                : group ? name || channel?.rawRecipients?.map(u => u.username).join(", ") || ""
                    : "DM · " + (userName(channel?.getRecipientId?.()) || message?.author?.username || channelId);

        const sourceKey = source ? undefined : friends ? "friends" : "group";
        const { labels } = currentStrings();
        void activate(account);
        add({
            key: key ?? eventKey(event), generic: generic || undefined,
            time: Date.now(), read: false,
            guildId: guildId ?? "@me", channelId, messageId: snowflake(messageId),
            nsfw: channel && restrictedChannel(channel) ? true : undefined, media,
            titleKey, sourceKey, previewKey: previews ? previewKey : undefined,
            source: sourceKey ? labels[sourceKey] : clean(source),
            title: titleKey ? labels[titleKey] : clean(title),
            preview: !previews ? "" : previewKey ? labels[previewKey] : clean(preview)
        });
    } catch (error) {
        console.warn("[NotificationInbox] Could not save notification", error);
    }
}
