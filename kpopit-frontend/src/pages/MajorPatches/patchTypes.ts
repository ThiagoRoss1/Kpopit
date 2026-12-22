// Shapes of a patch page's data, shared by its sections and each patch's own data file.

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
