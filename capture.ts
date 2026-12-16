// SPDX-License-Identifier: MIT
// Copyright (c) 2026 GhostYT23

import { definePluginSettings } from "@api/Settings";
import { OptionType } from "@utils/types";
import { ChannelStore, GuildStore, UserStore } from "@webpack/common";

import { activate, add } from "./history";
import { type Label, strings } from "./i18n";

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
    previews: {
        type: OptionType.BOOLEAN,
        get displayName() { return currentStrings().previews; },
        get description() { return currentStrings().previewHelp; },
        default: true
    }
});

interface Message {
    id: string;
    channel_id: string;
    guild_id?: string;
    author?: { id: string; username?: string; global_name?: string; };
    content?: string;
    attachments?: unknown[];
    sticker_items?: unknown[];
}

interface Notice {
    type?: string;
    channelId?: string;
    messageId?: string;
    message?: Message;
    body?: string;
    title?: string;
    route?: string;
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
    trackingProps?: { channel_id?: string; guild_id?: string; message_id?: string; };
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
        let preview = event.body;
        let key: string | undefined;
        let friends = false;
        switch (event.type) {
            case "MESSAGE_CREATE":
            case "RPC_NOTIFICATION_CREATE": {
                if (!message || message.author?.id === account) return;
                key = "message:" + message.id;
                title = message.author?.global_name || userName(message.author?.id) || message.author?.username || event.title;
                if (!title) titleKey = "message";
                preview = preview || message.content;
                if (!preview) previewKey = message.attachments?.length ? "attachment" : message.sticker_items?.length ? "sticker" : undefined;
                break;
            }
            case "CALL_CREATE":
            case "CALL_UPDATE":
                if (event.ongoingRings?.[account] == null || !event.messageId) return;
                key = "call:" + event.messageId;
                titleKey = "call";
                break;
            case "REACTION_NOTIFICATION_SENT":
                title = event.title;
                if (!title) titleKey = "reaction";
                break;
            case "MESSAGE_REMINDER_DUE":
                channelId ??= event.savedMessage?.saveData?.channelId;
                titleKey = "reminder";
                preview = message?.content;
                break;
            case "THREAD_CREATE":
                channelId = event.channel?.id;
                guildId = event.channel?.guild_id;
                titleKey = "thread";
                preview = event.channel?.name;
                break;
            case "STAGE_INSTANCE_UPDATE":
                channelId = event.instance?.channel_id;
                guildId = event.instance?.guild_id;
                titleKey = "stage";
                preview = event.instance?.topic;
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
                title = userName(event.userId);
                if (!title) titleKey = "activity";
                preview = event.activity?.name;
                break;
            case "GENERIC_PUSH_NOTIFICATION_SENT":
            case "NOTIFICATION_CREATE": {
                const route = event.route ?? event.options?.fallbackDeepLink ?? "";
                const match = route.match(/^(?:(?:https|discord):\/\/(?:canary\.|ptb\.)?discord\.com)?\/channels\/(\d+|@me)(?:\/(\d+))?(?:\/(\d+))?(?:[?#/]|$)/);
                guildId = event.trackingProps?.guild_id ?? match?.[1];
                channelId = event.trackingProps?.channel_id ?? match?.[2];
                messageId = event.trackingProps?.message_id ?? match?.[3];
                friends = !channelId && event.options?.isUserAvatar === true && !!snowflake(event.options.tag);
                title = event.title;
                if (!title) titleKey = "notification";
                break;
            }
            default:
                // Discord passes the scheduled event itself inside its two nested handlers.
                if (event.entity_type == null || !event.guild_id) return;
                guildId = event.guild_id;
                channelId = event.channel_id;
                titleKey = "event";
                preview = event.name;
        }

        channelId = snowflake(channelId);
        const channel = channelId ? ChannelStore.getChannel(channelId) : undefined;
        guildId = snowflake(channel?.guild_id) ?? snowflake(guildId);
        if (!channelId && !guildId && !friends) return;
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
        const { previews } = settings.store;
        void activate(account);
        add({
            key: key ?? crypto.randomUUID(),
            time: Date.now(), read: false,
            guildId: guildId ?? "@me", channelId, messageId: snowflake(messageId),
            titleKey, sourceKey, previewKey: previews ? previewKey : undefined,
            source: sourceKey ? labels[sourceKey] : clean(source),
            title: titleKey ? labels[titleKey] : clean(title),
            preview: !previews ? "" : previewKey ? labels[previewKey] : clean(preview)
        });
    } catch (error) {
        console.warn("[NotificationInbox] Could not save notification", error);
    }
}
