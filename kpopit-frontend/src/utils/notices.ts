// Site notices as the app receives them: content/notices/*.md, rendered to HTML at build time
// (src/utils/markdown.ts, run by the Vite plugin).
import type { PostCover } from "./posts.ts";

/** How a notice looks (src/components/GlobalNotices draws each): a pop-up in the middle of the
 *  screen for big news, or one line under the navbar. */
export const NOTICE_FORMATS = ["popup", "bar"] as const;
export type NoticeFormat = (typeof NOTICE_FORMATS)[number];

export interface Notice {
    /** The file name: closing a notice hides that one only, so a new file shows again. */
    id: string;
    format: NoticeFormat;
    title: string;
    /** Last day it shows (New York), YYYY-MM-DD. */
    until: string;
    button: string;
    /** The site page the button opens. The notice never shows there. */
    href: string;
    /** Pop-up only, both optional: a picture drawn by a component, or an image. */
    cover?: PostCover;
    image?: string;
    /** Pop-up only: the text. */
    html: string;
}

/** localStorage: the ids of every notice this visitor closed, separated by commas. */
export const CLOSED_NOTICES_KEY = "kpopit-notices-closed";

/** The newest notice of a format (file names start with the date), ended ones included. */
export const latestNotice = (notices: Notice[], format: NoticeFormat): Notice | null =>
    notices.filter((notice) => notice.format === format).sort((a, b) => b.id.localeCompare(a.id))[0] ?? null;

/** The newest one that hasn't ended. Each format has its own, so a bar doesn't replace a pop-up. */
export const currentNotice = (notices: Notice[], format: NoticeFormat, today: string): Notice | null =>
    latestNotice(notices.filter((notice) => today <= notice.until), format);

/** Today in New York, as YYYY-MM-DD. */
export const newYorkToday = (now = new Date()): string =>
    new Intl.DateTimeFormat("en-CA", { timeZone: "America/New_York", year: "numeric", month: "2-digit", day: "2-digit" }).format(now);

// Also kept in memory: with storage blocked, a closed notice still stays closed until a reload.
const closedNow = new Set<string>();

function storedIds(): string[] {
    try {
        return (localStorage.getItem(CLOSED_NOTICES_KEY) ?? "").split(",").filter(Boolean);
    } catch {
        return [];
    }
}

export function closeNotice(id: string): void {
    closedNow.add(id);
    try {
        localStorage.setItem(CLOSED_NOTICES_KEY, [...new Set([...storedIds(), id])].join(","));
    } catch {
        // Private mode or blocked storage.
    }
}

export const isNoticeClosed = (id: string): boolean => closedNow.has(id) || storedIds().includes(id);

/** The head scripts' check, as source text: is today in New York past this day? */
const isPastScript = (until: string): string =>
    `new Intl.DateTimeFormat("en-CA",{timeZone:"America/New_York",year:"numeric",month:"2-digit",day:"2-digit"}).format(new Date())>"${until}"`;

/** Inline in the head: the bar is already in the prerendered HTML, so whoever closed it, or comes
 *  after its last day, gets it hidden before the first paint and the page never moves. */
export const noticeInitScript = ({ id, until }: Pick<Notice, "id" | "until">): string =>
    `try{if((localStorage.getItem("${CLOSED_NOTICES_KEY}")||"").split(",").includes(${JSON.stringify(id)})`
    + `||${isPastScript(until)})`
    + `document.documentElement.dataset.noticeBar="off"}catch(e){}`;

/** Inline in the head: InkIt's NEW tag on the home page and the patch's row in the About menu end with
 *  the patch's notice, hidden before the first paint like the bar. Without that notice neither shows. */
export const newTagInitScript = (notice: Pick<Notice, "until"> | undefined): string =>
    `try{if(${isPastScript(notice?.until ?? "")})document.documentElement.dataset.inkitNew="off"}catch(e){}`;
