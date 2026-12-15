// Major Patch 2.0 (Ink the Stage): every line of the page as typed data. `ship: "planned"` keeps an
// item in the data but off the page until it is true for every mode on release day.
import { BALANCE } from "../../features/inkit/config.ts";

export type Ship = "yes" | "planned";
export type NoteTag = "NEW" | "CHANGE" | "FIX";

export interface Stop {
    t: string;
    p: string;
    icon: string;
    img: string;
    ship: Ship;
}

export interface Chapter {
    id: string;
    nav: string;
    tag: string;
    ko: string;
    lead: string;
    title: string;
    icon: string;
    /** Index into BANDS. */
    band: number;
    ship: Ship;
    sum: string;
    stops: Stop[];
    callout?: { sticker: string; text: string; note: boolean };
    next?: string;
}

export interface MediumCard {
    t: string;
    p: string;
    img: string;
    ship: Ship;
}

export interface Medium {
    id: string;
    nav: string;
    lead: string;
    title: string;
    ko: string;
    ship: Ship;
    cards: MediumCard[];
}

export interface MoreGroup {
    t: string;
    ko: string;
    items: { t: string; p: string; ship: Ship }[];
}

export interface NoteGroup {
    t: string;
    ko: string;
    lines: { tag: NoteTag; txt: string; ship: Ship; bold?: boolean }[];
}

export interface RedesignRow {
    k: string;
    ko: string;
    p: string;
    before: string;
    after: string;
    /** The screenshot's own aspect ratio (width / height). */
    ar: string;
    /** The old screenshot's fit and backing colour when its ratio differs. */
    beforeFit?: "cover" | "contain";
    beforeBg?: string;
    wide?: boolean;
}

/** Lucide-style 24×24 stroke paths. */
export const ICONS = {
    brush: "M9.06 11.9l8.07-8.06a2.85 2.85 0 1 1 4.03 4.03l-8.06 8.08M7.07 14.94c-1.66 0-3 1.35-3 3.02 0 1.33-2.5 1.52-2 2.02 1.08 1.1 2.49 2.02 4 2.02 2.2 0 4-1.8 4-4.04a3.01 3.01 0 0 0-3-3.02z",
    users: "M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM22 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75",
    star: "M12 2.8l2.85 5.8 6.4.93-4.63 4.5 1.1 6.37L12 17.4l-5.72 3 1.1-6.37-4.63-4.5 6.4-.93z",
    up: "M22 7l-8.5 8.5-5-5L2 17M16 7h6v6",
    crown: "M2 18h20M3 7l5 4 4-7 4 7 5-4-2 11H5z",
    cal: "M3 5h18v16H3zM16 3v4M8 3v4M3 10h18",
    check: "M20 6 9 17l-5-5",
    scale: "M12 3v18M5 7h14M5 7l-3 7a4 4 0 0 0 6 0zM19 7l-3 7a4 4 0 0 0 6 0z",
    chart: "M3 3v18h18M7 16V10M12 16V6M17 16v-4",
    grid: "M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z",
    heart: "M19 14c1.5-1.5 3-3.2 3-5.5A5.5 5.5 0 0 0 12 5a5.5 5.5 0 0 0-10 3.5c0 2.3 1.5 4 3 5.5l7 7z",
    pen: "M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z",
    columns: "M12 3v18M3 6h6M3 12h6M3 18h6M15 6h6M15 12h6M15 18h6",
};

/** Idol photos on the image bucket (resolved with resolveCdnUrl). */
const idol = (name: string) => `/images/idols/${name}.webp`;
/** Art that exists only for this page (the before/after screenshots), in public/. */
const own = (name: string) => `/major-patch/${name}.webp`;
/** A layer of the How to play demo drawing (patchImage holds the files). */
const inkitDemo = (layer: "photo" | "pen" | "pencil") => `inkit-demo:${layer}`;

const PEN_ROUND = BALANCE.tools.pen.unlockRound;
const PAINT_ROUND = BALANCE.tools.paint.unlockRound;

export const CHAPTERS: Chapter[] = [
    {
        id: "inkit", nav: "InkIt", tag: "NEW MODE", ko: "잉킷", lead: "Say hello to", title: "InkIt", icon: ICONS.brush, band: 0, ship: "yes",
        sum: "A new daily mode where you draw to reveal the idol, and guess when you recognise them.",
        stops: [
            { t: "Draw to reveal", p: "The photo hides under a blank sheet. Your strokes uncover it.", icon: ICONS.brush, img: inkitDemo("pencil"), ship: "yes" },
            { t: "New tools as you guess", p: `Start with a rough pencil. The pen unlocks at round ${PEN_ROUND} and paint at round ${PAINT_ROUND}.`, icon: ICONS.pen, img: inkitDemo("pen"), ship: "yes" },
            { t: "Same idol for everyone", p: "One answer a day, like every KpopIt mode.", icon: ICONS.users, img: inkitDemo("photo"), ship: "yes" },
        ],
        callout: { sticker: "INTRODUCING THE INK", text: "Calm, steady strokes stretch your ink further.", note: true },
        next: "Now level them up...",
    },
    {
        id: "xp", nav: "Idol XP", tag: "NEW FEATURE", ko: "아이돌 레벨", lead: "Raise your own", title: "Idol XP", icon: ICONS.up, band: 1, ship: "yes",
        sum: "Pick an idol and every game you finish helps them level up.",
        stops: [
            { t: "Pick an idol", p: "Any idol in the game. Switch anytime, XP stays with each one.", icon: ICONS.heart, img: idol("may"), ship: "yes" },
            { t: "Win to level up", p: "10 levels. 10 XP per finished game, +3 for a one-shot, +1 for 3 tries or fewer, 5 for a calendar game.", icon: ICONS.up, img: idol("nagyung"), ship: "yes" },
            { t: "Maxed out", p: "Maxed idols still keep 40% of new XP.", icon: ICONS.crown, img: idol("haum"), ship: "yes" },
        ],
        callout: {
            sticker: "INTRODUCING THE POTION",
            text: "Games with no idol picked fill a potion (up to 150 XP). Pour it into anyone. Playing as a guest? Your potion fills too, and it's yours when you sign up. Veterans start with a full one.",
            note: false,
        },
        next: "Missed a day? No problem...",
    },
    {
        id: "calendar", nav: "Calendar", tag: "NEW PAGE", ko: "캘린더", lead: "Never miss a day with", title: "Calendar", icon: ICONS.cal, band: 2, ship: "yes",
        sum: "Every past day of every mode, in one place. No account needed: guests can play past days too.",
        stops: [
            { t: "Every past day", p: "Play any day back to each mode's first one.", icon: ICONS.cal, img: idol("yunha"), ship: "yes" },
            { t: "Your marks", p: "See the days you won, started or haven't played yet.", icon: ICONS.check, img: idol("kotoko"), ship: "yes" },
            { t: "Fair play", p: "Calendar games count in your wins and give Album 1 cards, but not your streak.", icon: ICONS.scale, img: idol("hyeonju"), ship: "yes" },
        ],
        callout: { sticker: "NEW", text: "Missed yesterday? The game page links you straight to it in the calendar.", note: true },
        next: "And all of it adds up...",
    },
    {
        id: "profile", nav: "Profile", tag: "NEW PAGE", ko: "프로필", lead: "This one's all", title: "Your profile", icon: ICONS.users, band: 3, ship: "yes",
        sum: "Your stats, your activity and your bias, on a page that's yours.",
        stops: [
            { t: "Your stats", p: "Streaks, win rate and guess distribution, by mode.", icon: ICONS.chart, img: idol("stella"), ship: "yes" },
            { t: "Activity map", p: "The last 18 weeks, coloured by how many modes you played each day.", icon: ICONS.grid, img: idol("a-na"), ship: "yes" },
            { t: "Your bias", p: "Pick your bias idol and group.", icon: ICONS.star, img: idol("jiwoo_choi"), ship: "yes" },
        ],
        callout: { sticker: "YOU DECIDE", text: "Choose what's public: the whole profile, your match history, your activity. Existing accounts start private.", note: false },
    },
];

export const MEDIUM: Medium[] = [
    {
        id: "follows", nav: "Follows you", lead: "Pick up where you left off", title: "Your game follows you", ko: "어디서나 이어서", ship: "yes",
        cards: [
            { t: "Resume anywhere", p: "With an account, start on your phone and finish on your laptop.", img: idol("karina"), ship: "yes" },
            { t: "Saved as you play", p: "Every guess is saved the moment you make it. Refreshing never loses one.", img: idol("ako"), ship: "yes" },
            { t: "Counted fairly", p: "Attempts are counted on our side, so scores and one-shots are always right.", img: idol("jia"), ship: "yes" },
        ],
    },
    {
        id: "pages", nav: "New pages", lead: "Somewhere to read", title: "New pages", ko: "새 페이지", ship: "yes",
        cards: [
            { t: "How to play", p: "The rules of every mode, with live examples.", img: idol("kazuha"), ship: "yes" },
            { t: "Changelog and Blog", p: "Every update in one place, and longer posts.", img: idol("yunjin"), ship: "yes" },
            { t: "About and FAQ", p: "The story behind KpopIt, and quick answers.", img: idol("chaewon"), ship: "yes" },
        ],
    },
];

export const MORE: MoreGroup[] = [
    {
        t: "Account", ko: "계정", items: [
            { t: "Username changes", p: "Your old name is held for 15 days and sends visitors to the new one.", ship: "yes" },
            { t: "Delete your account", p: "From settings, with 15 days to change your mind by logging back in.", ship: "yes" },
            { t: "Sign up, keep everything", p: "Creating an account keeps your games, cards and potion.", ship: "yes" },
        ],
    },
    {
        t: "Collections", ko: "컬렉션", items: [
            { t: "Every card, every win", p: "Each win gives its card exactly once.", ship: "yes" },
            { t: "Nothing lost", p: "A card that failed to arrive is added automatically.", ship: "yes" },
            { t: "Calendar cards", p: "Calendar wins give Album 1 cards too.", ship: "yes" },
            { t: "The sticker album", p: "Classic, Blurry and InkIt wins fill a flip-book album, page by group. Win again to level a card up: gold, then holo.", ship: "yes" },
            { t: "Focus mode and zoom", p: "Read the album one page at a time on your phone, and tap a card to see it up close.", ship: "yes" },
            { t: "Graphics settings", p: "High, Medium or Low effects for the album, or Auto to match your device.", ship: "yes" },
        ],
    },
    {
        t: "Site", ko: "사이트", items: [
            { t: "Night theme", p: "A day/night switch in the top bar.", ship: "yes" },
            { t: "Faster pages", p: "Pages are prepared in advance and open instantly.", ship: "yes" },
            { t: "Better sharing", p: "Every page has its own title, description and preview.", ship: "yes" },
        ],
    },
];

export const NOTES: NoteGroup[] = [
    {
        t: "Highlights", ko: "하이라이트", lines: [
            { tag: "CHANGE", txt: "Guesses are saved as you play and restored on any device.", ship: "yes", bold: true },
            { tag: "NEW", txt: "Play any past day in the calendar.", ship: "yes", bold: true },
            { tag: "NEW", txt: "Idol XP and the potion.", ship: "yes", bold: true },
            { tag: "NEW", txt: "Public profiles with privacy switches.", ship: "yes", bold: true },
        ],
    },
    {
        t: "Gameplay", ko: "게임", lines: [
            { tag: "CHANGE", txt: "Attempts are counted on our side.", ship: "yes" },
            { tag: "CHANGE", txt: "Yesterday's answer is shown only if you finished that day; otherwise you get a link to play it in the calendar.", ship: "yes" },
            { tag: "FIX", txt: "Past days keep working when an idol changes group or profile; their info always shows today's data.", ship: "yes" },
            { tag: "FIX", txt: "Idols without a group work in every mode.", ship: "yes" },
            { tag: "NEW", txt: "New flags: United Kingdom, Indonesia and the Philippines.", ship: "yes" },
        ],
    },
    {
        t: "Site", ko: "사이트", lines: [
            { tag: "NEW", txt: "About, How to play, FAQ, Changelog and Blog are now their own pages.", ship: "yes" },
            { tag: "CHANGE", txt: "New top bar with an About menu.", ship: "yes" },
            { tag: "NEW", txt: "A friendly 404 page.", ship: "yes" },
            { tag: "CHANGE", txt: "Motion respects your reduced-motion setting.", ship: "yes" },
        ],
    },
    {
        t: "Security", ko: "보안", lines: [
            { tag: "CHANGE", txt: "Your player ID no longer appears in page addresses.", ship: "yes" },
            { tag: "CHANGE", txt: "Password reset links are no longer shared with other sites.", ship: "yes" },
            { tag: "FIX", txt: "Old email-change links can't undo a newer change to your account.", ship: "yes" },
            { tag: "CHANGE", txt: "Profile pictures are checked more strictly when you upload them.", ship: "yes" },
            { tag: "FIX", txt: "Unreleased idols and albums stay hidden.", ship: "yes" },
            { tag: "FIX", txt: "Public profiles no longer give away answers to calendar days you haven't played.", ship: "yes" },
            { tag: "CHANGE", txt: "Password reset emails can't be sent over and over to the same inbox.", ship: "yes" },
            { tag: "CHANGE", txt: "Changing your password, email or username, or deleting your account, now limits wrong password tries.", ship: "yes" },
            { tag: "NEW", txt: "New limits against automated abuse. Normal play isn't affected.", ship: "yes" },
            { tag: "FIX", txt: "Deleting your account also removes your avatar.", ship: "yes" },
            // Only InkIt keeps today's answer out of the client; Classic, Blurry and Pixelated still send it.
            { tag: "CHANGE", txt: "Today's answer can no longer be read from the site's network traffic.", ship: "planned" },
        ],
    },
];

export const REDESIGN: RedesignRow[] = [
    { k: "Top bar", ko: "내비게이션", p: "Games, Idols and About menus with photos, the page you're on in pink, and a day/night switch.", before: own("before-navbar"), after: own("after-navbar"), ar: "1910/64", beforeBg: "#201F24", wide: true },
    { k: "Idols", ko: "아이돌", p: "Puffy idol cards with flags, plus filters for group, company and nationality. Filters stay in the address, so you can share them.", before: own("before-idols"), after: own("after-idols"), ar: "1901/894" },
    { k: "Idol page", ko: "아이돌 페이지", p: "Profile, Career and Status tabs, values sized to fit their tile, and related idols to scroll through.", before: own("before-idol-page"), after: own("after-idol-page"), ar: "1909/897" },
    { k: "Your profile", ko: "프로필", p: "Overview, Stats and History tabs, an activity map and your Idol XP.", before: own("before-profile"), after: own("after-profile"), ar: "1905/895" },
    { k: "How to play", ko: "게임 방법", p: "The rules of every mode on one page, with examples you can try.", before: own("before-how-to-play"), after: own("after-how-to-play"), ar: "1895/893" },
    { k: "About", ko: "소개", p: "The story behind KpopIt, who makes it and how to get in touch.", before: own("before-about"), after: own("after-about"), ar: "1904/896" },
];

export const NOTE_TAG_COLORS: Record<NoteTag, string> = { NEW: "#5EE8AA", CHANGE: "#FFD64F", FIX: "#FF926B" };

const shipped = <T extends { ship: Ship }>(item: T) => item.ship === "yes";

/** What the page shows: only shipped items, and no chapter, section or group left empty. */
export function visiblePatch() {
    const chapters = CHAPTERS.filter(shipped)
        .map((chapter) => ({ ...chapter, stops: chapter.stops.filter(shipped) }))
        .filter((chapter) => chapter.stops.length > 0);
    const medium = MEDIUM.filter(shipped)
        .map((section) => ({ ...section, cards: section.cards.filter(shipped) }))
        .filter((section) => section.cards.length > 0);
    const more = MORE.map((group) => ({ ...group, items: group.items.filter(shipped) })).filter((group) => group.items.length > 0);
    const notes = NOTES.map((group) => ({ ...group, lines: group.lines.filter(shipped) })).filter((group) => group.lines.length > 0);
    return { chapters, medium, more, notes };
}

/** The sticky nav: chapters, the redesign band, the medium sections, More and the notes. */
export function patchSections(patch: ReturnType<typeof visiblePatch>): { id: string; label: string }[] {
    return [
        ...patch.chapters.map((chapter) => ({ id: chapter.id, label: chapter.nav })),
        { id: "redesign", label: "Redesign" },
        ...patch.medium.map((section) => ({ id: section.id, label: section.nav })),
        ...(patch.more.length > 0 ? [{ id: "more", label: "More" }] : []),
        { id: "notes", label: "Patch notes" },
    ];
}
