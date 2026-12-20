// Site notices as the app receives them: content/notices/*.md, rendered to HTML at build time
// (src/utils/markdown.ts, run by the Vite plugin).
import type { PostCover } from "./posts.ts";

export interface Notice {
    /** The file name: closing a notice hides that one only, so a new file shows again. */
    id: string;
    title: string;
    /** Last day it shows (New York), YYYY-MM-DD. */
    until: string;
    button: string;
    /** The site page the button opens. The notice never shows there. */
    href: string;
    /** Optional picture on top: one drawn by a component, or an image. */
    cover?: PostCover;
    image?: string;
    html: string;
}

const CLOSED_KEY = "kpopit-notice-closed";

/** The newest notice (file names start with the date) that hasn't ended. */
export const currentNotice = (notices: Notice[], today: string): Notice | null =>
    [...notices].sort((a, b) => b.id.localeCompare(a.id)).find((notice) => today <= notice.until) ?? null;

/** Today in New York, as YYYY-MM-DD. */
export const newYorkToday = (now = new Date()): string =>
    new Intl.DateTimeFormat("en-CA", { timeZone: "America/New_York", year: "numeric", month: "2-digit", day: "2-digit" }).format(now);

// Also kept in memory: with storage blocked, a closed notice still stays closed until a reload.
let closedId: string | null = null;

export function closeNotice(id: string): void {
    closedId = id;
    try {
        localStorage.setItem(CLOSED_KEY, id);
    } catch {
        // Private mode or blocked storage.
    }
}

export function isNoticeClosed(id: string): boolean {
    if (closedId === id) return true;
    try {
        return localStorage.getItem(CLOSED_KEY) === id;
    } catch {
        return false;
    }
}
