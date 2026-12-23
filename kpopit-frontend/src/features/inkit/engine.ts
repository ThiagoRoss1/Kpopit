import { BALANCE, ENGINE, RENDER_SIDE, SHEET, SHEET_PIXELS, TOOL_IDS, type InputType, type ToolId } from "./config.ts";

// The InkIt sheet, ported 1:1 from the reference engine (v9 glow brush, InkIt Lab ink and rounds).
// Everything is in sheet units (a fixed 500×500 sheet): convert pointer positions with toSheet first, so screen
// size never changes the game. "round" = the guess the player is about to make = wrong guesses + 1.

export interface Point {
    x: number;
    y: number;
}

export type Masks = Record<ToolId, Float32Array>;

/** What each tool reveals, built once per photo (see layers.ts). */
export interface Layers {
    /** The photo's RGBA pixels at sheet size. */
    photo: Uint8ClampedArray;
    /** Darkness (0 paper, 1 black) of the pencil sketch (line art + hatching). */
    pencil: Float32Array;
    /** Darkness of the pen line art. */
    pen: Float32Array;
}

export type RevealStage = ToolId | "eraser";

export interface RevealStep {
    done: boolean;
    /** Where the stage's tool is, for the sprite; null once done. */
    head: { x: number; y: number; stage: RevealStage } | null;
}

/* ---------- Pure helpers ---------- */

export const toSheet = (clientX: number, clientY: number, rect: { left: number; top: number; width: number; height: number }): Point => ({
    x: ((clientX - rect.left) / rect.width) * SHEET,
    y: ((clientY - rect.top) / rect.height) * SHEET,
});

export const isUnlocked = (tool: ToolId, round: number): boolean => round >= BALANCE.tools[tool].unlockRound;

export const unlockedTools = (round: number): ToolId[] => TOOL_IDS.filter((tool) => isUnlocked(tool, round));

export const pixelAt = (x: number, y: number): number =>
    Math.max(0, Math.min(SHEET - 1, y | 0)) * SHEET + Math.max(0, Math.min(SHEET - 1, x | 0));

/** Opacity of one dab at `distance` (share of the radius), like the v9 canvas radial gradient: each
 *  stop is clamped to 1 first, then interpolated. */
export const glowAt = (distance: number, peak: number): number => {
    const stops = ENGINE.glow;

    for (let index = 1; index < stops.length; index++) {
        if (distance > stops[index][0]) continue;

        const [fromDistance, fromAlpha] = stops[index - 1];
        const [toDistance, toAlpha] = stops[index];
        const from = Math.min(1, fromAlpha * peak);
        const to = Math.min(1, toAlpha * peak);

        return from + ((to - from) * (distance - fromDistance)) / (toDistance - fromDistance);
    }

    return 0;
};

/** glowAt sampled once per stamp, so its cells read a table instead of walking the stops. The step
 *  count is a multiple of 4: every stop lands on a sample and interpolating gives glowAt exactly. */
const glowTable = (peak: number, radius: number): Float64Array => {
    const steps = 4 * Math.max(2, Math.ceil(radius / 2));
    // One extra zero past distance 1 keeps the interpolation's upper read in range.
    const table = new Float64Array(steps + 2);

    for (let step = 0; step <= steps; step++) table[step] = glowAt(step / steps, peak);

    return table;
};

const sampleGlow = (table: Float64Array, distance: number): number => {
    const position = distance * (table.length - 2);
    const step = position | 0;

    return table[step] + (table[step + 1] - table[step]) * (position - step);
};

export const speedCost = (speed: number, input: InputType = "mouse"): number => {
    const rules = BALANCE.input[input];

    return Math.min(rules.maxSpeedCost, 1 + rules.speedWeight * Math.max(0, speed / rules.idealSpeed - 1));
};

/** A round's full refill without the hint: the hand-tuned list, then the late-ink ramp (the same for
 *  every player and every reload). */
export const inkForRound = (round: number): number => {
    const { inkByRound, lateInk } = BALANCE;
    const listed = Math.max(1, Math.floor(round));
    if (listed <= inkByRound.length) return inkByRound[listed - 1];

    const last = inkByRound[inkByRound.length - 1];
    const lateRounds = Math.max(0, listed - lateInk.fromRound + 1);

    return Math.min(lateInk.max, last + lateInk.perRound * lateRounds);
};

/** A round's full refill: once hint 1 is used, every refill carries its fixed bonus. */
export const roundInk = (round: number, hint1Used: boolean): number =>
    inkForRound(round) + (hint1Used ? BALANCE.hint1.bonusInk : 0);

/** The reveal's last stage: the masks ease into the photo over this long. */
export const REVEAL_SETTLE_MS = 450;

/** Per render coordinate: the two neighbouring SHEET cells around its centre and the blend weight.
 *  The same plan serves x and y, cached per side. */
const samplePlans = new Map<number, { low: Int32Array; high: Int32Array; weight: Float32Array }>();
const samplePlan = (side: number) => {
    let plan = samplePlans.get(side);
    if (plan) return plan;

    plan = { low: new Int32Array(side), high: new Int32Array(side), weight: new Float32Array(side) };
    for (let coordinate = 0; coordinate < side; coordinate++) {
        const position = Math.min(SHEET - 1, Math.max(0, ((coordinate + 0.5) * SHEET) / side - 0.5));
        const low = Math.floor(position);
        plan.low[coordinate] = low;
        plan.high[coordinate] = Math.min(SHEET - 1, low + 1);
        plan.weight[coordinate] = position - low;
    }
    samplePlans.set(side, plan);
    return plan;
};

const copyMasks = (masks: Masks): Masks => ({
    pencil: Float32Array.from(masks.pencil),
    pen: Float32Array.from(masks.pen),
    paint: Float32Array.from(masks.paint),
});

const emptyMasks = (): Masks => ({
    pencil: new Float32Array(SHEET_PIXELS),
    pen: new Float32Array(SHEET_PIXELS),
    paint: new Float32Array(SHEET_PIXELS),
});

/* ---------- The sheet ---------- */

export class InkItSheet {
    masks: Masks = emptyMasks();
    round = 1;
    tool: ToolId = "pencil";
    hint1Used = false;
    inkLeft = roundInk(1, false);
    inkMax = this.inkLeft;
    /** The round before this one as it was left, for a guess that couldn't be sent. */
    private leftRound: { round: number; inkLeft: number; inkMax: number; tool: ToolId; hint1Used: boolean; masks: Masks } | null = null;
    drawing = false;
    /** The input of the current stroke, read on pointer down. */
    input: InputType = "mouse";
    /** Since the pointer went down: ms on the sheet and whether it has placed a dab by moving. */
    heldMs = 0;
    moved = false;
    last: Point = { x: 0, y: 0 };
    lastTime = 0;
    speed = 0;

    /* ---- Rounds and hints (driven by the server's guess count) ---- */

    /** The round (wrong guesses + 1). A new round refills to 100% (leftover lost); going back to the
     *  round just left, when its guess couldn't be sent, gives back its ink and tool, not a refill. */
    setRound(round: number, hint1Used: boolean, provisional = false): void {
        const left = this.leftRound;
        if (left && round === left.round && round < this.round) {
            const lateHint = hint1Used && !left.hint1Used ? BALANCE.hint1.bonusInk : 0;

            this.pointerUp();
            this.masks = left.masks;
            this.round = round;
            this.hint1Used = Boolean(hint1Used);
            this.inkLeft = left.inkLeft + lateHint;
            this.inkMax = Math.max(left.inkMax, this.inkLeft);
            this.tool = left.tool;
            this.leftRound = null;
            return;
        }

        const changed = round !== this.round;
        if (!provisional) {
            this.leftRound = null;
        } else if (changed) {
            // Strokes made while the server is deciding must cost a confirmed attempt.
            this.leftRound = {
                round: this.round, inkLeft: this.inkLeft, inkMax: this.inkMax,
                tool: this.tool, hint1Used: this.hint1Used, masks: copyMasks(this.masks),
            };
        }

        this.round = round;
        this.hint1Used = Boolean(hint1Used);

        if (changed) {
            this.inkLeft = roundInk(round, this.hint1Used);
            this.inkMax = this.inkLeft;
        }

        if (!isUnlocked(this.tool, round)) this.tool = "pencil";

        // When a tool arrives it becomes the selected tool (the newest one unlocked this round).
        const arrived = TOOL_IDS.filter((id) => BALANCE.tools[id].unlockRound === round);
        if (changed && arrived.length) this.tool = arrived[arrived.length - 1];
    }

    canUseHint1(): boolean {
        return !this.hint1Used && this.round >= BALANCE.hint1.fromRound;
    }

    /** Opt-in, once the server accepted it (round ≥ 5, once): tops up the current round. */
    useHint1(): boolean {
        if (!this.canUseHint1()) return false;

        this.hint1Used = true;
        this.inkLeft += BALANCE.hint1.bonusInk;
        // The meter reads against the round's full ink with the hint: ink spent before it still shows as spent.
        this.inkMax = Math.max(roundInk(this.round, true), this.inkLeft);

        return true;
    }

    groupHintVisible(): boolean {
        return this.round >= BALANCE.hint2.fromRound;
    }

    selectTool(tool: ToolId): void {
        if (isUnlocked(tool, this.round)) this.tool = tool;
    }

    get outOfInk(): boolean {
        return this.inkLeft <= 0;
    }

    /* ---- Input (positions already in sheet units, time in ms) ---- */

    pointerDown(point: Point, now: number, input: InputType = "mouse"): boolean {
        if (this.outOfInk) return false;

        this.drawing = true;
        this.input = input;
        this.heldMs = 0;
        this.moved = false;
        this.last = point;
        this.lastTime = now;
        this.speed = 0;
        this.spend(this.applyDab(point.x, point.y, 0));

        return true;
    }

    pointerMove(point: Point, now: number): void {
        if (!this.drawing || this.outOfInk) return;

        const distance = Math.hypot(point.x - this.last.x, point.y - this.last.y);
        const elapsed = Math.max(1, now - this.lastTime);
        const step = ENGINE.dabStep;

        // Fixed-step interpolation: the event rate (60/120 Hz) doesn't matter.
        if (distance < step) return;

        // Smoothed, in sheet px per ms.
        this.speed = this.speed * 0.55 + (distance / elapsed) * 0.45;

        const count = Math.floor(distance / step);
        let placed = 0;
        this.moved = true;

        while (placed < count && !this.outOfInk) {
            placed++;
            const along = (placed * step) / distance;

            this.spend(this.applyDab(
                this.last.x + (point.x - this.last.x) * along,
                this.last.y + (point.y - this.last.y) * along,
                this.speed,
            ));
        }

        const reached = (placed * step) / distance;
        this.last = { x: this.last.x + (point.x - this.last.x) * reached, y: this.last.y + (point.y - this.last.y) * reached };
        this.lastTime = now;
    }

    pointerUp(): void {
        this.drawing = false;
        this.speed = 0;
    }

    /** Once per animation frame while drawing (dt in seconds), as in v9: time on the sheet costs ink,
     *  and the spot under the pointer keeps building up (holding still sharpens it, but costs). */
    tick(dt: number): void {
        if (!this.drawing) return;

        const rules = BALANCE.input[this.input];
        const heldBefore = this.heldMs;
        this.heldMs += dt * 1000;

        // A resting finger: nothing builds or drains until it moves or the grace ends (only the
        // part of this frame past the grace counts).
        const graceLeft = this.moved ? 0 : Math.max(0, rules.holdGraceMs - heldBefore) / 1000;
        const activeDt = Math.max(0, dt - graceLeft);
        if (activeDt === 0) return;

        const tool = BALANCE.tools[this.tool];
        this.spend(BALANCE.drainPerSecond * activeDt * tool.cost * this.need(this.last.x, this.last.y));
        if (!this.drawing) return;

        this.stamp(this.tool, this.last.x, this.last.y, tool.radius, Math.min(1, activeDt * rules.holdBuildPerSecond));
    }

    /* ---- Brush ---- */

    /** Ink pays only for what is new: a spot this tool already covers past 92% is free. */
    need(x: number, y: number): number {
        const covered = this.masks[this.tool][pixelAt(x, y)];

        return covered >= ENGINE.freshFull ? 0 : 1 - covered;
    }

    applyDab(x: number, y: number, speed: number): number {
        const info = BALANCE.tools[this.tool];
        const fresh = this.need(x, y);

        this.stamp(this.tool, x, y, info.radius, info.peak);

        return ENGINE.dabStep * info.cost * speedCost(speed, this.input) * fresh;
    }

    spend(amount: number): void {
        this.inkLeft -= amount;

        if (this.inkLeft <= 0) {
            this.inkLeft = 0;
            // The sheet locks until the next guess.
            this.drawing = false;
        }
    }

    /** One glow dab: adds to the tool's mask (source-over) and rubs the earlier tools out
     *  (destination-out) with the same glow at their erase factor. */
    stamp(id: ToolId, x: number, y: number, radius: number, peak: number): void {
        const erases = ENGINE.erases[id] ?? {};
        const others = Object.keys(erases) as ToolId[];
        const left = Math.max(0, Math.floor(x - radius));
        const right = Math.min(SHEET - 1, Math.ceil(x + radius));
        const top = Math.max(0, Math.floor(y - radius));
        const bottom = Math.min(SHEET - 1, Math.ceil(y + radius));
        // The win reveal stamps big discs several times a frame: squared distances and one falloff
        // table per stamp keep its cells cheap on phones.
        const radiusSquared = radius * radius;
        const mask = this.masks[id];
        const glow = glowTable(peak, radius);
        const otherMasks = others.map((other) => this.masks[other]);
        const otherGlows = others.map((other) => glowTable(peak * erases[other]!, radius));

        for (let py = top; py <= bottom; py++) {
            const dySquared = (py - y) * (py - y);

            for (let px = left; px <= right; px++) {
                const distanceSquared = (px - x) * (px - x) + dySquared;
                if (distanceSquared >= radiusSquared) continue;

                const distance = Math.sqrt(distanceSquared) / radius;
                const index = py * SHEET + px;
                mask[index] += (1 - mask[index]) * sampleGlow(glow, distance);

                for (let other = 0; other < otherMasks.length; other++) {
                    otherMasks[other][index] *= 1 - sampleGlow(otherGlows[other], distance);
                }
            }
        }
    }

    /** The ending's eraser: rubs every tool out where it passes. */
    rub(x: number, y: number, radius: number): void {
        const left = Math.max(0, Math.floor(x - radius));
        const right = Math.min(SHEET - 1, Math.ceil(x + radius));
        const top = Math.max(0, Math.floor(y - radius));
        const bottom = Math.min(SHEET - 1, Math.ceil(y + radius));
        const radiusSquared = radius * radius;
        const glow = glowTable(1, radius);
        const masks = TOOL_IDS.map((id) => this.masks[id]);

        for (let py = top; py <= bottom; py++) {
            const dySquared = (py - y) * (py - y);

            for (let px = left; px <= right; px++) {
                const distanceSquared = (px - x) * (px - x) + dySquared;
                if (distanceSquared >= radiusSquared) continue;

                const keep = 1 - sampleGlow(glow, Math.sqrt(distanceSquared) / radius);
                const index = py * SHEET + px;

                for (const mask of masks) mask[index] *= keep;
            }
        }
    }

    coverage(id: ToolId): number {
        let sum = 0;
        let count = 0;

        for (let index = 0; index < SHEET_PIXELS; index += 4) {
            sum += this.masks[id][index];
            count++;
        }

        return sum / count;
    }

    isEmpty(): boolean {
        return TOOL_IDS.every((id) => this.coverage(id) === 0);
    }

    clear(): void {
        for (const id of TOOL_IDS) this.masks[id].fill(0);
    }

    /** The finished sheet: the photo, fully painted. */
    showPhoto(): void {
        this.masks.paint.fill(1);
        this.masks.pencil.fill(0);
        this.masks.pen.fill(0);
    }

    /* ---- Compositing ---- */

    /** White paper → paint mixes the photo in → graphite and ink darken on top. The page's CSS paper
     *  shows through because the canvas multiplies over it (white = transparent). `out` and the layers
     *  are side×side; the SHEET-sized masks are sampled bilinearly at each pixel's centre. */
    render(layers: Layers, out: { data: Uint8ClampedArray }, side: number = RENDER_SIDE): void {
        if (side === SHEET) {
            this.renderAtSheet(layers, out);
            return;
        }

        const data = out.data;
        const { photo, pencil, pen } = layers;
        const { masks } = this;
        const { low, high, weight } = samplePlan(side);

        const { paint: paintMask, pencil: pencilMask, pen: penMask } = masks;

        for (let y = 0; y < side; y++) {
            const rowLow = low[y] * SHEET;
            const rowHigh = high[y] * SHEET;
            const fy = weight[y];

            for (let x = 0; x < side; x++) {
                const a = rowLow + low[x];
                const b = rowLow + high[x];
                const c = rowHigh + low[x];
                const d = rowHigh + high[x];
                const fx = weight[x];
                // Bilinear: blend along x on both rows, then between the rows.
                const wa = (1 - fx) * (1 - fy);
                const wb = fx * (1 - fy);
                const wc = (1 - fx) * fy;
                const wd = fx * fy;

                const index = y * side + x;
                const offset = index * 4;
                const paint = paintMask[a] * wa + paintMask[b] * wb + paintMask[c] * wc + paintMask[d] * wd;
                let red = 255;
                let green = 255;
                let blue = 255;

                if (paint > 0) {
                    red += (photo[offset] - red) * paint;
                    green += (photo[offset + 1] - green) * paint;
                    blue += (photo[offset + 2] - blue) * paint;
                }

                const graphite = (pencilMask[a] * wa + pencilMask[b] * wb + pencilMask[c] * wc + pencilMask[d] * wd) * pencil[index];
                const ink = (penMask[a] * wa + penMask[b] * wb + penMask[c] * wc + penMask[d] * wd) * pen[index];

                data[offset] = red * (1 - graphite * 0.86) * (1 - ink);
                data[offset + 1] = green * (1 - graphite * 0.84) * (1 - ink);
                data[offset + 2] = blue * (1 - graphite * 0.76) * (1 - ink * 0.95);
                data[offset + 3] = 255;
            }
        }
    }

    /** The same composite with one mask value per pixel (side = SHEET): the pre-layer render, unchanged. */
    private renderAtSheet(layers: Layers, out: { data: Uint8ClampedArray }): void {
        const data = out.data;
        const { photo, pencil, pen } = layers;
        const { masks } = this;

        for (let index = 0; index < SHEET_PIXELS; index++) {
            const offset = index * 4;
            const paint = masks.paint[index];
            let red = 255;
            let green = 255;
            let blue = 255;

            if (paint > 0) {
                red += (photo[offset] - red) * paint;
                green += (photo[offset + 1] - green) * paint;
                blue += (photo[offset + 2] - blue) * paint;
            }

            const graphite = masks.pencil[index] * pencil[index];
            const ink = masks.pen[index] * pen[index];

            data[offset] = red * (1 - graphite * 0.86) * (1 - ink);
            data[offset + 1] = green * (1 - graphite * 0.84) * (1 - ink);
            data[offset + 2] = blue * (1 - graphite * 0.76) * (1 - ink * 0.95);
            data[offset + 3] = 255;
        }
    }

    /* ---- Ending (the look of the sprite comes from the design) ---- */

    /** One frame of the reveal's settle: paint eases to 1, pencil and pen to 0 (smooth step). */
    private settleStep(settle: { start: number; from: Masks }, elapsed: number): RevealStep {
        const progress = Math.min(1, (elapsed - settle.start) / REVEAL_SETTLE_MS);

        if (progress >= 1) {
            this.showPhoto();

            return { done: true, head: null };
        }

        const eased = progress * progress * (3 - 2 * progress);
        const { from } = settle;

        for (let index = 0; index < SHEET_PIXELS; index++) {
            this.masks.paint[index] = from.paint[index] + (1 - from.paint[index]) * eased;
            this.masks.pencil[index] = from.pencil[index] * (1 - eased);
            this.masks.pen[index] = from.pen[index] * (1 - eased);
        }

        return { done: false, head: null };
    }

    /** A stepper: call it with the elapsed ms each frame. Eraser, then pencil, pen and paint along a
     *  7-row zigzag, then a short settle that eases whatever the passes left into the photo (the
     *  reference snapped to it in one frame, a visible jump). */
    revealStepper(): (elapsed: number) => RevealStep {
        const radius = SHEET * 0.16;
        const path: [number, number][] = [];

        for (let row = 0; row < 7; row++) {
            for (let step = 0; step <= 22; step++) {
                const across = row % 2 ? 1 - step / 22 : step / 22;
                path.push([across * SHEET, ((row + 0.5) / 7) * SHEET + Math.sin(step * 1.3 + row) * SHEET * 0.03]);
            }
        }

        const stages: { id: ToolId | null; duration: number }[] = [
            { id: null, duration: 550 },
            { id: "pencil", duration: 750 },
            { id: "pen", duration: 750 },
            { id: "paint", duration: 900 },
        ];
        let stageIndex = 0;
        let position = 0;
        let stageStart = 0;
        let settle: { start: number; from: Masks } | null = null;

        return (elapsed) => {
            if (settle) return this.settleStep(settle, elapsed);

            const stage = stages[stageIndex];
            const upto = Math.min(path.length, Math.floor(((elapsed - stageStart) / stage.duration) * path.length));

            for (; position < upto; position++) {
                const [x, y] = path[position];

                if (stage.id) this.stamp(stage.id, x, y, radius, 1);
                else this.rub(x, y, radius * 1.15);
            }

            const head = path[Math.max(0, position - 1)];

            if (position >= path.length) {
                stageIndex++;

                if (stageIndex === stages.length) {
                    settle = { start: elapsed, from: copyMasks(this.masks) };

                    return { done: false, head: null };
                }

                position = 0;
                stageStart = elapsed;
            }

            return { done: false, head: { x: head[0], y: head[1], stage: stages[stageIndex].id ?? "eraser" } };
        };
    }
}

/** Total length of the reveal, in ms. */
export const REVEAL_DURATION_MS = 550 + 750 + 750 + 900 + REVEAL_SETTLE_MS;
