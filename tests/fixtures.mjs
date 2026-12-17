// SPDX-License-Identifier: MIT
// Minimal in-memory substitutes for the Vencord modules used by capture and history.
export const session = { id: "100", failWrites: false };
export const storage = new Map();
export const get = async key => storage.get(key);
export async function set(key, items) {
    if (session.failWrites) throw new Error("Write failed");
    storage.set(key, items);
}
export const update = async (key, fn) => set(key, fn(storage.get(key)));
export const React = { useSyncExternalStore: (_, snapshot) => snapshot() };
export const OptionType = { BOOLEAN: 1, SELECT: 2 };
export const definePluginSettings = def => ({
    pluginName: "NotificationInbox",
    def,
    store: { restrictedNotices: def.restrictedNotices.default, language: def.language.options.find(o => o.default).value, previews: def.previews.default }
});
export const ChannelStore = {
    getChannel: id => ({
        "13": { type: 0, guild_id: "55", name: "riservato", isNSFW: () => true, isManaged: () => false },
        "14": { type: 11, guild_id: "55", name: "thread", parent_id: "13", isThread: () => true, isManaged: () => false },
        "10": { type: 0, guild_id: "55", name: "generale", isManaged: () => false },
        "11": { type: 1, getRecipientId: () => "42" },
        "12": { type: 3, name: "Squadra" }
    })[id],
    getDMFromUserId: id => id === "42" ? "11" : undefined
};
export const GuildStore = { getGuild: id => id === "55" ? { name: "Officina", nsfwLevel: session.gate?.level ?? 0 } : undefined };
export const UserStore = {
    getCurrentUser: () => ({ id: session.id, nsfwAllowed: !session.gate?.ineligible }),
    getUser: id => id === "42" ? { username: "Giulia" } : undefined
};

export const findStoreLazy = name => ({
    GuildNSFWAgreeStore: { didAgree: () => !!session.gate.agreed },
    FamilyCenterStore: { isCurrentUserInRestrictedHours: () => !!session.gate.quiet },
    UserRequiredActionStore: { hasAction: () => !!session.gate.action }
})[name];
export const PermissionsBits = { VIEW_CHANNEL: 1024n };
export const PermissionStore = { can: () => !session.gate.hidden };
export const RelationshipStore = { isBlockedOrIgnored: () => !!session.gate.blocked };
export const SelfPresenceStore = { getStatus: () => session.gate.dnd ? "dnd" : "online" };
export const GuildMemberStore = { getMember: () => ({ roles: ["234"] }) };
export const UserGuildSettingsStore = {
    allowAllMessages: () => !!session.gate.all,
    allowNoMessages: () => !!session.gate.none,
    isGuildOrCategoryOrChannelMuted: () => !!session.gate.muted,
    isSuppressEveryoneEnabled: () => !!session.gate.suppressEveryone,
    isSuppressRolesEnabled: () => !!session.gate.suppressRoles
};

export const setMany = entries => Promise.all(entries.map(([key, value]) => set(key, value)));
export const ReadStateStore = { ackMessageId: id => session.cursors?.[id] ?? null };
