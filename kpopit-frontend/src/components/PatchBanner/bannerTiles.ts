// The patch banner's tiles and their decorations (outlined numbers, rings, bars, ruled lines). Every
// length is a share of the tile's own width (each tile is a container), so the art keeps its
// proportion to the photo at any size.
import type { CSSProperties } from "react";

const PAPER = "#FFFDFA";
const PINK = "#FF8AC4";

/** The design's corner tile is 368px wide: `unit(px)` is that many design pixels, scaled with the tile. */
const TILE_WIDTH = 368;
const unit = (px: number) => `${((px / TILE_WIDTH) * 100).toFixed(2)}cqw`;

interface Deco {
    x?: string;
    l: string;
    t: string;
    w?: string;
    h?: string;
    pad?: string;
    rad?: string;
    bd?: string;
    brc?: string;
    bg?: string;
    s?: string;
    f?: "puff" | "caveat";
    c?: string;
    st?: string;
    r?: number;
    op?: number;
}

export interface BannerDeco {
    text: string;
    style: CSSProperties;
}

const deco = (d: Deco): BannerDeco => {
    const border = d.bd ?? "0 solid transparent";
    return {
        text: d.x ?? "",
        style: {
            left: d.l,
            top: d.t,
            width: d.w ?? "auto",
            height: d.h ?? "auto",
            padding: d.pad ?? "0",
            border,
            borderRightColor: d.brc ?? (border.split(" ").slice(2).join(" ") || "transparent"),
            borderRadius: d.rad ?? "50%",
            background: d.bg ?? "transparent",
            fontFamily: d.f === "caveat" ? "var(--font-caveat)" : "inherit",
            fontSize: d.s ?? "0px",
            color: d.c ?? "transparent",
            WebkitTextStroke: d.st ?? "0 transparent",
            opacity: d.op ?? 1,
            rotate: `${d.r ?? 0}deg`,
        },
    };
};

const outlined = (x: string, l: string, t: string, size: number, r: number, op: number) =>
    deco({ x, l, t, s: unit(size), r, op, st: `${unit(2)} ${PAPER}` });
const handwritten = (x: string, l: string, t: string, size: number, r: number, op: number) =>
    deco({ x, l, t, s: unit(size), r, op, f: "caveat", c: PAPER });

const XP_FRONT = [
    outlined("+XP", "8.25%", "39.59%", 36, -8, 0.36),
    outlined("+", "80.43%", "21.74%", 40, 14, 0.34),
    outlined("+10", "54.88%", "82.26%", 28, 6, 0.3),
];

const CALENDAR_FRONT = ([
    ["29", "8%", "34%", 70, -8, 1],
    ["10", "62%", "24%", 54, 7, 1],
    ["8", "39.67%", "62.32%", 62, -4, 1],
    ["14", "74%", "66%", 40, 10, 0.8],
    ["3", "14%", "74%", 36, 6, 0.8],
    ["21", "54%", "46%", 30, -10, 0.7],
] as const).map(([x, l, t, size, r, op]) => handwritten(x, l, t, size * 0.9, r, op * 0.7));

const PROFILE_BACK = [
    deco({ l: "15.44%", t: "6.84%", w: unit(128), h: unit(128), bd: `${unit(7)} solid ${PAPER}`, op: 0.4 }),
    ...[34, 56, 44, 78, 64].map((height, i) =>
        deco({ l: `calc(65.8% + ${unit(i * 21)})`, t: `calc(70% - ${unit(height)})`, w: unit(13), h: unit(height), bd: `${unit(2.5)} solid ${PAPER}`, rad: unit(5), op: 0.36 })),
    deco({ l: "63.79%", t: "69.99%", w: unit(118), h: "0", bd: `${unit(2.5)} solid ${PAPER}`, rad: "0", op: 0.36 }),
];
const PROFILE_FRONT = [outlined("73%", "24.40%", "23.14%", 32, -6, 0.55), handwritten("this month", "74.70%", "75.32%", 22, -3, 0.6)];

const SQUIGGLE = `url("data:image/svg+xml,${encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 20" fill="none" stroke="${PINK}" stroke-width="4" stroke-linecap="round"><path d="M4 12 Q 20 2 36 12 T 68 12 T 100 12 T 132 12 T 164 12 T 196 12"/></svg>`,
)}") center/contain no-repeat`;
const BLOG_BACK = [deco({ x: "”", l: "58.5%", t: "-5.49%", s: unit(250), r: -6, op: 0.32, st: `${unit(2)} ${PAPER}` })];
const BLOG_FRONT = [
    handwritten("read the post →", "9.37%", "65.83%", 34, -3, 0.62),
    deco({ l: "11.35%", t: "79.94%", w: unit(170), h: unit(16), rad: "0", bg: SQUIGGLE, op: 0.75 }),
];
const RULED_LINES = `repeating-linear-gradient(180deg,transparent 0 ${unit(34)},rgba(255,253,250,.16) ${unit(34)} ${unit(36)})`;

export interface BannerTile {
    /** Its place in the grid: "c" is the big centre tile. */
    area: "a" | "b" | "c" | "d" | "e";
    src: string;
    label: string;
    tag: "NEW" | "NEW MODE" | "REVAMP";
    tilt: string;
    back: BannerDeco[];
    front: BannerDeco[];
    /** Cut-out of the idol layered over the back decorations. */
    cut?: string;
    over?: string;
}

export const BANNER_TILES: BannerTile[] = [
    { area: "c", src: "/images/idols/jiyu.webp", label: "InkIt", tag: "NEW MODE", tilt: "-2deg", back: [], front: [] },
    { area: "a", src: "/images/idols/zzone.webp", label: "Idol XP", tag: "NEW", tilt: "-3deg", back: [], front: XP_FRONT },
    { area: "b", src: "/images/idols/juun.webp", label: "Calendar", tag: "NEW", tilt: "3deg", back: [], front: CALENDAR_FRONT },
    { area: "d", src: "/images/idols/haruna.webp", label: "Profile", tag: "REVAMP", tilt: "2deg", back: PROFILE_BACK, front: PROFILE_FRONT, cut: "/major-patch/cut-haruna.webp" },
    { area: "e", src: "/images/idols/gehlee.webp", label: "Blog", tag: "NEW", tilt: "-2deg", back: BLOG_BACK, front: BLOG_FRONT, cut: "/major-patch/cut-gehlee.webp", over: RULED_LINES },
];
