// The InkIt tab of How to play: every number comes from the InkIt config, so a balance change updates
// the copy, and the replay drives the real InkItSheet (pure: no DOM, testable in node).
import { BALANCE, SHEET, TOOL_IDS, type ToolId } from "../../features/inkit/config.ts";
import { InkItSheet, inkForRound, type Point } from "../../features/inkit/engine.ts";
import { TOOL_INFO } from "../../components/InkIt/toolInfo.ts";

/** Real numbers in the copy; false swaps to the wording without numbers (kept for balance changes). */
export const EXACT_NUMBERS = true;

export const INKIT_INTRO = "Draw to reveal today's K-pop idol, then guess who it is. It changes every 24 hours.";

const formatNumber = (value: number) => value.toLocaleString("en-US");

/** The ink list's step when it grows evenly (450, 500, 550...), else null. */
const evenStep = (values: readonly number[]): number | null => {
    const step = values[1] - values[0];

    return values.every((value, index) => index === 0 || value - values[index - 1] === step) ? step : null;
};

const INK_STEP = evenStep(BALANCE.inkByRound);
const FIRST_INK = inkForRound(1);

/* ---------- 01 How to play ---------- */

export const howToSteps = (exact: boolean) => {
    const { pen, paint } = BALANCE.tools;
    const growth = exact && INK_STEP !== null ? `: ${formatNumber(FIRST_INK)} in round 1, then ${INK_STEP} more each round` : "";

    return [
        { lead: "Draw to reveal.", text: "Today's idol is hidden under a blank sheet. Your strokes uncover the photo." },
        {
            lead: "Guess to refill.",
            text: `Out of ink? Make a guess. Every wrong guess starts a new round with a full tank, and each round holds more ink than the last${growth}.`,
        },
        {
            lead: "New tools unlock.",
            text: `You start with the ${TOOL_INFO.pencil.name}. The ${TOOL_INFO.pen.name} unlocks at round ${pen.unlockRound} and the ${TOOL_INFO.paint.name} at round ${paint.unlockRound}.`,
        },
    ];
};

/* ---------- 02 Tools ---------- */

const TOOL_LOOKS: Record<ToolId, { reveal: string; tilt: string }> = {
    pencil: { reveal: "A soft pencil sketch of the photo.", tilt: "-rotate-4" },
    pen: { reveal: "Sharp line art: outlines and features.", tilt: "rotate-3" },
    paint: { reveal: "The real photo, in colour.", tilt: "-rotate-2" },
};

const BRUSH_SIZES = ["Small brush", "Medium brush", "Large brush"];
const COST_WORDS = ["Cheapest", "Costs more", "Costs most"];

/** The tool's place among the three when sorted by `value` (0 = smallest). */
const rankBy = (tool: ToolId, value: (id: ToolId) => number) =>
    [...TOOL_IDS].sort((first, second) => value(first) - value(second)).indexOf(tool);

export const toolCards = (exact: boolean) =>
    TOOL_IDS.map((tool) => {
        const { radius, cost, unlockRound } = BALANCE.tools[tool];
        const brush = BRUSH_SIZES[rankBy(tool, (id) => BALANCE.tools[id].radius)];

        return {
            tool,
            name: TOOL_INFO[tool].name,
            reveal: TOOL_LOOKS[tool].reveal,
            tilt: TOOL_LOOKS[tool].tilt,
            unlock: unlockRound === 1 ? "From round 1" : `Round ${unlockRound}`,
            dotSize: Math.round(radius * 0.55),
            brush: exact ? `${brush} (${radius})` : brush,
            cost: exact ? `Ink ×${cost}` : COST_WORDS[rankBy(tool, (id) => BALANCE.tools[id].cost)],
        };
    });

/* ---------- 03 Ink ---------- */

/** Rounds drawn as bars: the hand-tuned list and the first few boosted rounds, then "…" up to the cap. */
export const CHART_ROUNDS = BALANCE.lateInk.fromRound + 2;

export const inkBars = (exact: boolean) => {
    const tallest = inkForRound(CHART_ROUNDS);
    const bars = Array.from({ length: CHART_ROUNDS }, (_, index) => {
        const round = index + 1;
        const ink = inkForRound(round);

        return {
            key: String(round),
            label: String(round),
            value: exact ? formatNumber(ink) : "",
            height: Math.round(22 + (ink / tallest) * 120),
            boosted: round >= BALANCE.lateInk.fromRound,
            // Under 640px only the first round and the first boosted round keep their number.
            keepsNumber: round === 1 || round === BALANCE.lateInk.fromRound,
            isCap: false,
        };
    });

    return [
        ...bars,
        { key: "cap", label: "…", value: exact ? `${BALANCE.lateInk.max / 1000}k` : "", height: 146, boosted: true, keepsNumber: false, isCap: true },
    ];
};

/** Where the boost bracket starts, as a share of the chart's width (one slot per bar). */
export const BOOST_START = (BALANCE.lateInk.fromRound - 1) / (CHART_ROUNDS + 1);

export const boostLabel = (exact: boolean) => (exact ? `+${BALANCE.lateInk.perRound} / round` : "Boost");

export const inkFacts = (exact: boolean) => {
    const { fromRound, perRound, max } = BALANCE.lateInk;
    const full = { big: "Full", title: "A full tank every round", text: "Leftover ink doesn't carry over, so use it before you guess." };

    if (!exact || INK_STEP === null) {
        return [
            full,
            { big: "More", title: "More ink each round", text: "The tank grows a little every round." },
            { big: "Boost", title: "A bigger boost later", text: "Long games get much more ink per round." },
        ];
    }

    return [
        full,
        { big: `+${INK_STEP}`, title: "More ink each round", text: `Round 1 starts with ${formatNumber(FIRST_INK)}, and each round adds ${INK_STEP}.` },
        { big: `+${perRound}`, title: `Boost from round ${fromRound}`, text: `From round ${fromRound}, each round adds ${perRound}, up to ${formatNumber(max)}.` },
    ];
};

/* ---------- 04 How ink is spent ---------- */

/** The engine charges the fresh paper a stroke covers (applyDab: dabStep × cost per dab, so about the
 *  tool's cost per sheet unit) and the time the pointer is down (tick). */
export const spendIntro = (exact: boolean) =>
    exact
        ? `Ink pays for the paper you cover and for the time you press: crossing the whole sheet once with the ${TOOL_INFO.pencil.name} costs about ${SHEET * BALANCE.tools.pencil.cost}. The way you draw decides how far it goes.`
        : "Ink pays for the paper you cover and for the time you press, so the way you draw decides how far it goes.";

export const spendCards = (exact: boolean) => {
    const { mouse, touch } = BALANCE.input;

    return [
        {
            title: "While you press",
            dot: "bg-[#FF3399]",
            text: exact
                ? `Ink drains the whole time you press, even if you hold still: ${BALANCE.drainPerSecond} per second, times the tool's cost. Holding still keeps darkening that spot.`
                : "Ink drains the whole time you press, even if you hold still. Holding still keeps darkening that spot.",
        },
        {
            title: "Fast strokes cost more",
            dot: "bg-[#FFD64F]",
            text: exact
                ? `Above a comfortable pace the cost goes up, to at most ${mouse.maxSpeedCost}× with a mouse or ${touch.maxSpeedCost}× on touch.`
                : "Above a comfortable pace the cost goes up.",
        },
        {
            title: "Re-tracing is free",
            dot: "bg-[#4FFFB0]",
            text: "Going over a spot the same tool has almost fully covered costs no ink. Each pass makes it darker.",
        },
        {
            title: "On phones",
            dot: "bg-[#4FFFB0]",
            text: exact
                ? `Tap the sheet to open drawing mode, draw, then press Done. Touch allows a looser pace, and a finger resting on the sheet waits ${touch.holdGraceMs}ms before ink drains. Brush sizes and ink are the same on every device.`
                : "Tap the sheet to open drawing mode, draw, then press Done. Touch is a little more forgiving. Brush sizes and ink are the same on every device.",
        },
    ];
};

export const QUICK_TIPS = ["Calm, steady strokes", "Lift between areas", "Out of ink? Guess to refill"];

/* ---------- 05 Hints ---------- */

export const hintCards = (exact: boolean) => {
    const { fromRound, bonusInk } = BALANCE.hint1;

    return [
        {
            title: "More ink",
            when: `Round ${fromRound}`,
            text: exact
                ? `Optional, once per game. Adds +${bonusInk} ink right away and +${bonusInk} to every later refill.`
                : "Optional, once per game. Adds extra ink right away and to every later refill.",
        },
        {
            title: "The group",
            when: `Round ${BALANCE.hint2.fromRound}`,
            // What the game shows (inkit_service._groups): every current group, else the most recent one.
            text: "Shows the idol's current group (or groups), or their most recent group if they have none now. Soloists show as Soloist.",
        },
    ];
};

/* ---------- The replay ---------- */

/** One round per press: every tool appears and gets a second round, then the win. */
export const REPLAY_ROUNDS = BALANCE.tools.paint.unlockRound + 1;

/** The demo hand: a calm pace, half the comfortable one, so speed never adds to the cost. */
export const REPLAY_PACE = BALANCE.input.mouse.idealSpeed / 2;

/** The winning round stops once this share of its tank is spent, and the game's reveal plays. */
export const WIN_INK_SHARE = 0.6;

/** Fixed step for instant redraws (− and reduced motion), one 60 Hz frame. */
const STEP_MS = 1000 / 60;

/** The tool the game selects in that round: the newest one unlocked. */
export const toolForRound = (round: number): ToolId =>
    [...TOOL_IDS].reverse().find((tool) => round >= BALANCE.tools[tool].unlockRound) ?? "pencil";

/** A seeded zigzag across a rotated box, in sheet units: the demo's strokes. */
export const zigzag = (
    { seed, cx, cy, width, height, rows, angle }: { seed: number; cx: number; cy: number; width: number; height: number; rows: number; angle: number },
): Point[] => {
    let state = (seed * 9301 + 49297) >>> 0 || 1;
    const random = () => (state = (state * 1664525 + 1013904223) >>> 0) / 4294967296;
    const cos = Math.cos(angle);
    const sin = Math.sin(angle);
    const points: Point[] = [];

    for (let row = 0; row <= rows; row++) {
        const across = (row / rows - 0.5) * height;
        const side = row % 2 ? 1 : -1;

        for (let step = 0; step <= 6; step++) {
            const along = side * (step / 6 - 0.5) * width + (random() - 0.5) * width * 0.08;
            const wobble = across + (random() - 0.5) * (height / rows) * 0.6;
            points.push({ x: cx + along * cos - wobble * sin, y: cy + along * sin + wobble * cos });
        }
    }

    return points;
};

// Each round's area of the demo photo: eyes, chin and shoulders, the hair on both sides, the face, then most
// of the sheet. Every zigzag is longer than its tank can pay for, so the round ends out of ink.
const STROKES = [
    { seed: 11, cx: 262, cy: 172, width: 150, height: 120, rows: 6, angle: -0.2 },
    { seed: 12, cx: 252, cy: 300, width: 230, height: 130, rows: 6, angle: 0.15 },
    { seed: 21, cx: 196, cy: 225, width: 130, height: 230, rows: 7, angle: -0.5 },
    { seed: 22, cx: 322, cy: 225, width: 130, height: 230, rows: 7, angle: 0.5 },
    { seed: 31, cx: 262, cy: 190, width: 170, height: 150, rows: 4, angle: -0.2 },
    { seed: 32, cx: 250, cy: 250, width: 420, height: 400, rows: 6, angle: 0 },
];

export const strokeForRound = (round: number): Point[] => zigzag(STROKES[(round - 1) % STROKES.length]);

export interface RoundStep {
    done: boolean;
    /** Where the tool is, in sheet units. */
    head: Point;
}

/** Plays one round on the sheet like a player would: pointer down, a calm stroke, one tick per frame.
 *  The engine charges the ink, so the round ends when the real tank is empty (the last round stops
 *  at WIN_INK_SHARE). Call the returned stepper with the elapsed ms of each frame. */
export const startRound = (sheet: InkItSheet, round: number): ((elapsedMs: number) => RoundStep) => {
    sheet.setRound(round, false);
    sheet.selectTool(toolForRound(round));

    const path = strokeForRound(round);
    const segments = path.slice(1).map((point, index) => Math.hypot(point.x - path[index].x, point.y - path[index].y));
    const length = segments.reduce((sum, segment) => sum + segment, 0);
    const stopAt = round === REPLAY_ROUNDS ? sheet.inkMax * (1 - WIN_INK_SHARE) : 0;
    let time = 0;
    let travelled = 0;

    const pointAt = (distance: number): Point => {
        let left = distance % length;

        for (let index = 0; index < segments.length; index++) {
            if (left <= segments[index]) {
                const share = segments[index] ? left / segments[index] : 0;
                const from = path[index];
                const to = path[index + 1];

                return { x: from.x + (to.x - from.x) * share, y: from.y + (to.y - from.y) * share };
            }

            left -= segments[index];
        }

        return path[path.length - 1];
    };

    sheet.pointerDown(path[0], 0, "mouse");

    return (elapsedMs) => {
        time += elapsedMs;
        travelled += REPLAY_PACE * elapsedMs;
        sheet.pointerMove(pointAt(travelled), time);
        sheet.tick(elapsedMs / 1000);

        // A stroke that ran out of path re-traces it; past a few passes the round ends anyway.
        const done = sheet.inkLeft <= stopAt || travelled > length * 4;
        if (done) sheet.pointerUp();

        return { done, head: sheet.last };
    };
};

/** A fresh sheet with rounds 1..`rounds` already drawn (the winning round shows the photo). */
export const drawnSheet = (rounds: number): InkItSheet => {
    const sheet = new InkItSheet();

    for (let round = 1; round <= rounds; round++) {
        if (round === REPLAY_ROUNDS) {
            sheet.setRound(round, false);
            sheet.showPhoto();
            sheet.inkLeft = sheet.inkMax * (1 - WIN_INK_SHARE);
            break;
        }

        const step = startRound(sheet, round);
        while (!step(STEP_MS).done);
    }

    return sheet;
};

/** The toast a round opens with: a tool that arrives that round. */
export const unlockToast = (round: number): string | null => {
    const arrived = TOOL_IDS.find((tool) => round > 1 && BALANCE.tools[tool].unlockRound === round);

    return arrived ? `${TOOL_INFO[arrived].name} unlocked!` : null;
};
