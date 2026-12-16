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
    store: { language: def.language.options.find(o => o.default).value, previews: def.previews.default }
});
export const ChannelStore = {
    getChannel: id => ({
        "10": { type: 0, guild_id: "55", name: "generale" },
        "11": { type: 1, getRecipientId: () => "42" },
        "12": { type: 3, name: "Squadra" }
    })[id],
    getDMFromUserId: id => id === "42" ? "11" : undefined
};
export const GuildStore = { getGuild: id => id === "55" ? { name: "Officina" } : undefined };
export const UserStore = {
    getCurrentUser: () => ({ id: session.id }),
    getUser: id => id === "42" ? { username: "Giulia" } : undefined
};
