// SPDX-License-Identifier: MIT
// Copyright (c) 2026 GhostYT23

export type MediaKind = "gif" | "photo" | "video" | "audio" | "voice" | "pdf" | "document" | "archive" | "attachment" | "sticker";

interface Attachment {
    content_type?: string;
    contentType?: string;
    filename?: string;
    waveform?: string;
}

export interface MediaMessage {
    attachments?: Attachment[];
    embeds?: { type?: string; }[];
    sticker_items?: unknown[];
    stickerItems?: unknown[];
    flags?: number;
    content?: string;
}

function classify(file: Attachment, voice: boolean): MediaKind {
    const mime = (file?.content_type || file?.contentType || "").split(";")[0].trim().toLowerCase();
    const ext = file?.filename?.match(/\.([a-z0-9]+)$/i)?.[1].toLowerCase() ?? "";
    if (voice || file?.waveform) return "voice";
    if (mime === "image/gif") return "gif";
    if (mime.startsWith("image/")) return "photo";
    if (mime.startsWith("video/")) return "video";
    if (mime.startsWith("audio/")) return "audio";
    if (mime === "application/pdf") return "pdf";
    if (/^application\/(?:zip|gzip|x-(?:7z-compressed|rar-compressed|tar|gzip)|vnd\.rar)$/.test(mime)) return "archive";
    if (mime.startsWith("text/") || /^application\/(?:msword|vnd\.(?:ms-|openxmlformats-|oasis\.))/.test(mime)) return "document";
    if (mime && mime !== "application/octet-stream") return "attachment";
    if (ext === "gif") return "gif";
    if (/^(?:jpe?g|jfif|png|webp|heic|heif|avif|bmp|tiff?|svg)$/.test(ext)) return "photo";
    if (/^(?:mp4|mov|webm|mkv|avi|m4v|mpg|mpeg)$/.test(ext)) return "video";
    if (/^(?:mp3|wav|flac|ogg|opus|m4a|aac)$/.test(ext)) return "audio";
    if (ext === "pdf") return "pdf";
    if (/^(?:zip|7z|rar|tar|gz|bz2|xz)$/.test(ext)) return "archive";
    if (/^(?:docx?|pptx?|xlsx?|od[tsp]|txt|csv|rtf|md)$/.test(ext)) return "document";
    return "attachment";
}

// Discord's GIF picker often sends a single link, sometimes with a gifv embed.
// No request is made to inspect a file or resolve a link.
export function describeMedia(message: MediaMessage) {
    const kinds = (message.attachments ?? []).map(file => classify(file, !!((message.flags ?? 0) & (1 << 13))));
    const stickers = message.sticker_items ?? message.stickerItems;
    if (stickers?.length) kinds.push(...stickers.map(() => "sticker" as const));
    const content = message.content?.trim() ?? "";
    const singleLink = /^https?:\/\/[^\s]+$/i.test(content);
    const gifLink = singleLink && (/^https?:\/\/(?:(?:www\.)?tenor\.com\/(?:[a-z-]+\/)?view\/|(?:www\.)?giphy\.com\/gifs\/|media\d*\.(?:tenor|giphy)\.com\/)/i.test(content) ||
        /\.gif(?:[?#].*)?$/i.test(content));
    if (gifLink || message.embeds?.some(embed => embed.type === "gifv")) {
        if (!kinds.includes("gif")) kinds.push("gif");
        if (singleLink) return { kinds, caption: "" };
    }
    return { kinds, caption: content };
}

export function mediaSummary(kinds: MediaKind[] | undefined, labels: Record<MediaKind, string>) {
    if (!kinds?.length) return "";
    const counts = new Map<MediaKind, number>();
    for (const kind of kinds) counts.set(kind, (counts.get(kind) ?? 0) + 1);
    return Array.from(counts, ([kind, count]) => labels[kind] + (count > 1 ? " ×" + count : "")).join(" · ");
}
