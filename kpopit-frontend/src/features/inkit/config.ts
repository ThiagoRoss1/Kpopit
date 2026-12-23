// Every InkIt number. BALANCE is what playtests tune; ENGINE is how the sheet works and rarely moves.
// Tags: "front only" = the server never sees it; "front + back" = mirrored in
// kpopit-backend/services/inkit_mode.py and checked by test_backend_rules_match_the_frontend_config.

export type ToolId = "pencil" | "pen" | "paint";

export const TOOL_IDS: readonly ToolId[] = ["pencil", "pen", "paint"];

/** How the pointer reaches the sheet: a stylus counts as a mouse (same precision, same pace). */
export type InputType = "mouse" | "touch";

export const inputTypeOf = (pointerType: string): InputType => (pointerType === "touch" ? "touch" : "mouse");

export interface ToolConfig {
    /** The round (the guess about to be made = wrong guesses + 1) the tool unlocks at. */
    unlockRound: number;
    /** Brush radius in sheet units (of SHEET = 500). */
    radius: number;
    /** Opacity of one dab's centre; dabs add up, so strokes build gradually and stay light. */
    peak: number;
    /** Ink multiplier. */
    cost: number;
}

export interface InputRules {
    /** Comfortable pace in sheet units per ms; faster costs more. */
    idealSpeed: number;
    /** speedCost = min(maxSpeedCost, 1 + speedWeight × max(0, v / idealSpeed − 1)). */
    speedWeight: number;
    maxSpeedCost: number;
    /** Every frame the pointer is down adds a dab of peak dt × this under it. */
    holdBuildPerSecond: number;
    /** A pointer that hasn't moved this long after going down builds and drains nothing. */
    holdGraceMs: number;
}

/* ---------- BALANCE: tuned by hand from playtests ---------- */

export const BALANCE = {
    /** Tools. unlockRound: front + back (inkit_mode.py PEN_ROUND / PHOTO_ROUND, parity test);
     *  radius (bigger = wider strokes), peak (higher = darker per dab), cost (higher = drains faster): front only. */
    tools: {
        pencil: { unlockRound: 1, radius: 20, peak: 0.2, cost: 1 },
        pen: { unlockRound: 3, radius: 35, peak: 0.25, cost: 1.25 },
        paint: { unlockRound: 5, radius: 45, peak: 0.25, cost: 1.5 },
    } satisfies Record<ToolId, ToolConfig>,

    /** Full refill on rounds 1–9 (index 0 = round 1); leftover is lost. Higher = more drawing per guess. Front only. */
    inkByRound: [450, 500, 550, 600, 650, 700, 750, 800, 850],
    /** Past the list: its last value + perRound per extra round, never above max. Front only. */
    lateInk: { fromRound: 10, perRound: 250, max: 10000 },

    /** Ink drained per second while the pointer is down, moving or not (× tool cost × need). Front only. */
    drainPerSecond: 60,

    /** Speed and hold rules by input type: radius, peak, cost and ink never change with it. Front only.
     *  Touch crosses more sheet per ms on a small screen, so it gets a looser pace and a hold grace. */
    input: {
        mouse: { idealSpeed: 0.8, speedWeight: 0.35, maxSpeedCost: 1.6, holdBuildPerSecond: 1.4, holdGraceMs: 0 },
        touch: { idealSpeed: 1.2, speedWeight: 0.2, maxSpeedCost: 1.3, holdBuildPerSecond: 0.8, holdGraceMs: 150 },
    } satisfies Record<InputType, InputRules>,

    /** Hint 1 "More ink", opt-in: +bonusInk now and on every later refill. fromRound: front + back
     *  (inkit_mode.py INK_HINT_ROUND, parity test); bonusInk (higher = bigger top-up): front only. */
    hint1: { fromRound: 5, bonusInk: 150 },
    /** Hint 2, the group. fromRound: front + back (inkit_mode.py GROUP_HINT_ROUND, parity test). */
    hint2: { fromRound: 8 },
};

/* ---------- ENGINE: how the sheet works, not balance ---------- */

/** The logical sheet side: every position, radius, speed and saved mask is in these units.
 *  Front + back (inkit_mode.py DRAFT_MASK_SIDE = SHEET / 2, parity test). */
export const SHEET = 500;
export const SHEET_PIXELS = SHEET * SHEET;
/** The composited sheet's side in canvas pixels; the masks stay at SHEET and are upsampled. Front only.
 *  500 reproduces the pre-layer look exactly. 1000 waits for a faster compositor: on the CPU it
 *  measured ~18 ms a frame on a desktop (500: ~2 ms), past the 8 ms budget for phones. */
export const RENDER_SIDE = 500;

export const ENGINE = {
    /** Glow of one dab: [distance from the centre as a share of the radius, opacity at peak 1].
     *  Later stops higher = softer, wider edges. Front only. */
    glow: [[0, 1], [0.25, 0.53], [0.5, 0.22], [0.75, 0.05], [1, 0]] as [number, number][],
    /** A later tool rubs out the earlier ones with the same glow at this × its peak; higher = faster
     *  hand-over. Front only. */
    erases: { pen: { pencil: 1.6 }, paint: { pencil: 1.6, pen: 1.6 } } as Partial<Record<ToolId, Partial<Record<ToolId, number>>>>,
    /** Sheet units between dabs, every tool; higher = sparser strokes and cheaper dabs. Front only. */
    dabStep: 8.75,
    /** A spot this tool already covers past this costs nothing ("need"); lower = more free re-strokes. Front only. */
    freshFull: 0.92,
};

/** The pen's line art: the v9 colour dodge sharpened with levels (outlines as solid ink, no speckle)
 *  over a share of its soft tone, so it refines the pencil instead of erasing shaded features. Front only. */
export const PEN_LINES = {
    /** Higher = lighter paper around the lines. */
    dodge: 5,
    /** Higher = thinner, darker lines. */
    power: 2.6,
    /** Darkness below levelsLow becomes paper, above levelsHigh solid ink. */
    levelsLow: 0.12,
    levelsHigh: 0.7,
    /** Line pieces smaller than this many px are dropped; higher = cleaner, fewer details. */
    minSpeck: 18,
    /** Under the solid lines: a softer line art (this power) at this share, for noses, cheeks, jaws. */
    softPower: 2,
    softTone: 0.55,
};

/** zlib's worst case for deflating `length` incompressible bytes (deflateBound). */
const deflateBound = (length: number): number => length + (length >> 12) + (length >> 14) + (length >> 25) + 13;

/** The saved drawing: a version byte and three masks at half size, 4 bits per value, deflated.
 *  Front + back (inkit_mode.py DRAFT_VERSION / DRAFT_RAW_LENGTH / DRAFT_MAX_BYTES, parity test). */
export const DRAFT = {
    /** Bump when the packed layout changes; the server rejects other versions. */
    version: 1,
    side: SHEET / 2,
    /** Values per mask cell (4 bits); higher needs a new format. */
    levels: 15,
    /** Inflated length: the version byte plus two values per byte. */
    length: 1 + (SHEET / 2) * (SHEET / 2) * 3 / 2,
    /** The largest blob a valid drawing can deflate to (the server's and the table's limit). */
    maxBytes: deflateBound(1 + (SHEET / 2) * (SHEET / 2) * 3 / 2),
};
