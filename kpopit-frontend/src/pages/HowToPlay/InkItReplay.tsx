import { useEffect, useRef, useState } from "react";
import { Minus, Plus } from "lucide-react";
import { BALANCE, RENDER_SIDE, SHEET, TOOL_IDS, type ToolId } from "../../features/inkit/config.ts";
import { inkForRound, type InkItSheet, type Layers, type Point } from "../../features/inkit/engine.ts";
import { loadLayer, loadPhotoPixels } from "../../features/inkit/layerFiles.ts";
import { spriteUrl, type SpriteId } from "../../features/inkit/sprites.ts";
import { TOOL_INFO } from "../../components/InkIt/toolInfo.ts";
import { cn } from "../../lib/utils";
import { REPLAY_ROUNDS, drawnSheet, startRound, toolForRound, unlockToast } from "./inkItGuideData.ts";
import pencilLayerUrl from "../../assets/imgs/how-to-play/inkit-demo-pencil.webp";
import penLayerUrl from "../../assets/imgs/how-to-play/inkit-demo-pen.webp";
import photoUrl from "../../assets/imgs/how-to-play/inkit-demo-photo.webp";

type Tone = "butter" | "pink" | "mint";

const TOAST_GROUND: Record<Tone, string> = { butter: "bg-[#FFD64F]", pink: "bg-[#FFE3F1]", mint: "bg-[#4FFFB0]" };

/** Pause before a round's stroke starts, so its unlock toast reads first. */
const START_DELAY_MS = 120;

const formatNumber = (value: number) => value.toLocaleString("en-US");

const prefersReducedMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

const CHIP = cn(
    "absolute top-2.5 z-2 px-2.5 py-1.25 rounded-full",
    "border-2 border-[#1A1418] shadow-[2px_2px_0_#1A1418] font-bold text-xs leading-none text-[#1A1418]",
);

const STEPPER_BUTTON = cn(
    "pp-press pp-focus grid place-items-center size-10 p-0 rounded-full cursor-pointer",
    "border-2 border-(--ink) bg-(--chip) text-(--chip-ink) disabled:opacity-40",
);

/** The demo sheet of "01 How to play": each press of + plays one round on the real InkIt engine
 *  (its brush, ink and erasing), with the demo idol's three layers; − steps back instantly. */
const InkItReplay = ({ exact }: { exact: boolean }) => {
    const canvasRef = useRef<HTMLCanvasElement>(null);
    const frameRef = useRef<HTMLDivElement>(null);
    const spriteRef = useRef<HTMLSpanElement>(null);
    const spriteImageRef = useRef<HTMLImageElement>(null);
    const inkFillRef = useRef<HTMLDivElement>(null);
    const inkLabelRef = useRef<HTMLSpanElement>(null);
    const engineRef = useRef<{ sheet: InkItSheet; layers: Layers; image: ImageData; context: CanvasRenderingContext2D } | null>(null);
    const animationRef = useRef(0);
    const timerRef = useRef(0);

    const [drawn, setDrawn] = useState(0);
    const [isBusy, setIsBusy] = useState(false);
    const [isReady, setIsReady] = useState(false);
    const [toast, setToast] = useState<{ text: string; tone: Tone; key: number } | null>(null);

    const round = Math.max(1, drawn);
    const isWon = drawn === REPLAY_ROUNDS;
    const wrongGuesses = Math.max(0, drawn - 1);
    const activeTool = toolForRound(round);

    const showToast = (text: string | null, tone: Tone) =>
        setToast((current) => (text ? { text, tone, key: (current?.key ?? 0) + 1 } : null));

    const paint = () => {
        const engine = engineRef.current;
        if (!engine) return;

        engine.sheet.render(engine.layers, engine.image);
        engine.context.putImageData(engine.image, 0, 0);
    };

    const showInk = (left: number, max: number, durationMs: number) => {
        const share = max > 0 ? Math.max(0, left / max) : 0;

        if (inkFillRef.current) {
            inkFillRef.current.style.transitionDuration = `${durationMs}ms`;
            inkFillRef.current.style.scale = `${share} 1`;
        }
        if (inkLabelRef.current) {
            inkLabelRef.current.textContent = exact ? `${formatNumber(Math.round(left))} / ${formatNumber(max)}` : `${Math.round(share * 100)}%`;
        }
    };

    const moveSprite = (head: Point | null, sprite: SpriteId) => {
        const holder = spriteRef.current;
        const image = spriteImageRef.current;
        const frame = frameRef.current;
        if (!holder || !image || !frame) return;

        if (!head) {
            holder.dataset.on = "0";
            return;
        }

        const scale = frame.clientWidth / SHEET;
        const url = spriteUrl(sprite);
        if (image.getAttribute("src") !== url) image.src = url;
        holder.style.translate = `${head.x * scale}px ${head.y * scale}px`;
        holder.dataset.on = "1";
    };

    // Canvas, layers and image decoding only exist in the browser: the prerendered page shows the blank sheet.
    useEffect(() => {
        let cancelled = false;

        Promise.all([loadLayer(pencilLayerUrl), loadLayer(penLayerUrl), loadPhotoPixels(photoUrl)])
            .then(([pencil, pen, photo]) => {
                const context = canvasRef.current?.getContext("2d");
                if (cancelled || !context) return;

                const engine = { sheet: drawnSheet(0), layers: { pencil, pen, photo }, image: context.createImageData(RENDER_SIDE, RENDER_SIDE), context };
                engine.sheet.render(engine.layers, engine.image);
                context.putImageData(engine.image, 0, 0);
                engineRef.current = engine;
                setIsReady(true);
            })
            .catch(() => {
                // The demo stays on its blank sheet; the rest of the guide still reads.
            });

        // Unmount (also leaving the tab): no frame or timer outlives the guide.
        return () => {
            cancelled = true;
            cancelAnimationFrame(animationRef.current);
            clearTimeout(timerRef.current);
        };
    }, []);

    const finishRound = (next: number) => {
        moveSprite(null, activeTool);
        setIsBusy(false);
        if (next < REPLAY_ROUNDS) showToast("Out of ink, guess!", "pink");
    };

    const playReveal = (next: number) => {
        const engine = engineRef.current;
        if (!engine) return;

        const step = engine.sheet.revealStepper();
        let startedAt = 0;
        showToast("You got it!", "mint");

        const frame = (now: number) => {
            startedAt ||= now;
            const { done, head } = step(now - startedAt);

            paint();
            moveSprite(head, head?.stage ?? "paint");

            if (done) finishRound(next);
            else animationRef.current = requestAnimationFrame(frame);
        };

        animationRef.current = requestAnimationFrame(frame);
    };

    const drawNext = () => {
        const engine = engineRef.current;
        if (!engine || isBusy || drawn >= REPLAY_ROUNDS) return;

        const next = drawn + 1;
        setDrawn(next);
        showToast(unlockToast(next), "butter");

        if (prefersReducedMotion()) {
            engine.sheet = drawnSheet(next);
            paint();
            showInk(engine.sheet.inkLeft, engine.sheet.inkMax, 0);
            finishRound(next);
            if (next === REPLAY_ROUNDS) showToast("You got it!", "mint");
            return;
        }

        setIsBusy(true);
        const step = startRound(engine.sheet, next);
        showInk(engine.sheet.inkMax, engine.sheet.inkMax, 450);
        let last = 0;

        const frame = (now: number) => {
            // Capped so a frame after a background tab doesn't empty the tank in one go.
            const elapsed = last ? Math.min(50, now - last) : 1000 / 60;
            last = now;

            const { done, head } = step(elapsed);
            paint();
            showInk(engine.sheet.inkLeft, engine.sheet.inkMax, 100);
            moveSprite(head, toolForRound(next));

            if (!done) animationRef.current = requestAnimationFrame(frame);
            else if (next === REPLAY_ROUNDS) playReveal(next);
            else finishRound(next);
        };

        timerRef.current = window.setTimeout(() => {
            animationRef.current = requestAnimationFrame(frame);
        }, START_DELAY_MS);
    };

    const stepBack = () => {
        const engine = engineRef.current;
        if (!engine || isBusy || drawn <= 0) return;

        const previous = drawn - 1;
        engine.sheet = drawnSheet(previous);
        paint();
        showInk(previous === 0 ? inkForRound(1) : 0, inkForRound(Math.max(1, previous)), 300);
        setDrawn(previous);
        showToast(null, "pink");
    };

    const firstTank = inkForRound(1);

    return (
        <div className="flex flex-col items-center gap-3.5 @max-[641px]:w-full @max-[641px]:max-w-75 @max-[641px]:mx-auto">
            <div
                ref={frameRef}
                className={cn(
                    "relative w-full aspect-square rounded-2xl rotate-[-1.5deg] transform-gpu",
                    "border-[2.5px] border-[#1A1418] bg-[#FFFDFA] shadow-[4px_5px_0_var(--ctl-off)]",
                )}
            >
                <div className="absolute inset-0 overflow-hidden rounded-[13px]">
                    {/* White paper multiplies away over the sheet's colour, like the game's canvas. */}
                    <canvas
                        ref={canvasRef}
                        width={RENDER_SIDE}
                        height={RENDER_SIDE}
                        role="img"
                        aria-label={isWon ? "The demo idol's photo, revealed" : "InkIt drawing sheet"}
                        className="block size-full mix-blend-multiply"
                    />
                </div>

                <span ref={spriteRef} data-on="0" aria-hidden className="group/sprite pointer-events-none absolute top-0 left-0 z-3 size-0 will-change-transform">
                    <img
                        draggable={false}
                        ref={spriteImageRef}
                        src={spriteUrl("pencil")}
                        alt=""
                        className={cn(
                            "block size-11 max-w-none [image-rendering:pixelated] origin-[12%_88%] translate-x-[-12%] translate-y-[-88%]",
                            "transition-opacity duration-250 group-data-[on=0]/sprite:opacity-0",
                            "group-data-[on=1]/sprite:animate-[howToPlaySpriteWobble_0.42s_ease-in-out_infinite]",
                        )}
                    />
                </span>

                <span className={cn(CHIP, "left-2.5 bg-[#FFFDFA]")}>Round {round}</span>

                {toast && (
                    <span
                        key={toast.key}
                        className={cn(CHIP, "right-2.5 animate-[howToPlayToastPop_0.35s_cubic-bezier(.34,1.56,.64,1)_backwards]", TOAST_GROUND[toast.tone])}
                    >
                        {toast.text}
                    </span>
                )}

                {drawn === 0 && (
                    <div className="absolute inset-0 z-2 flex flex-col items-center justify-center gap-3">
                        <button
                            type="button"
                            onClick={drawNext}
                            disabled={!isReady}
                            className={cn(
                                "pp-press pp-focus flex items-center gap-2.5 h-12.5 pr-5.5 pl-2 rounded-full cursor-pointer",
                                "border-2 border-[#1A1418] bg-[#FF70B8] [--ctl-off:#1A1418] [--pp-in:0_0_#0000]",
                                "font-bold text-base text-white text-shadow-(--start-text) [--start-text:var(--tag-text),1px_2px_0_#1A1418]",
                                "disabled:opacity-60",
                            )}
                        >
                            <span className="grid place-items-center size-8.5 rounded-full border-2 border-[#1A1418] bg-[#FFFDFA]">
                                <img draggable={false} src={spriteUrl("pencil")} alt="" className="size-6.5 [image-rendering:pixelated]" />
                            </span>
                            Start drawing
                        </button>

                        <span className="font-caveat font-bold text-[22px] leading-none text-[#C62368] -rotate-2">then press + for each guess</span>
                    </div>
                )}
            </div>

            <div className="flex flex-wrap justify-center gap-2.5 pt-1.5">
                {TOOL_IDS.map((tool: ToolId) => {
                    const { unlockRound } = BALANCE.tools[tool];
                    const isLocked = round < unlockRound;
                    const isActive = drawn > 0 && tool === activeTool;

                    return (
                        <span
                            key={tool}
                            className={cn(
                                "relative flex items-center gap-1.5 h-9.5 pr-4 pl-2 rounded-full border-2 border-(--ink) font-bold text-xs",
                                "transition-[background-color,box-shadow] duration-300",
                                isActive && "bg-[#FF8AC4] text-[#1A1418] shadow-[2px_3px_0_var(--ctl-off)]",
                                !isActive && (isLocked ? "bg-(--chip-hover) text-(--muted)" : "bg-(--chip) text-(--chip-ink)"),
                            )}
                        >
                            <img draggable={false} src={spriteUrl(tool)} alt="" className={cn("size-6.5 [image-rendering:pixelated]", isLocked && "opacity-40")} />
                            {TOOL_INFO[tool].name}

                            {isLocked && (
                                <span className="absolute -top-2.5 -right-1.5 px-1.5 py-0.5 rounded-full bg-[#1A1418] font-bold text-[10px] text-white shadow-[1.5px_1.5px_0_#FF3399]">
                                    R{unlockRound}
                                </span>
                            )}
                        </span>
                    );
                })}
            </div>

            <div className="flex items-center gap-2.5 w-full">
                <span className="font-bold text-xs tracking-widest">INK</span>

                <div className="flex-1 h-3.5 overflow-hidden rounded-full border-2 border-(--ink) bg-(--chip-hover)">
                    <div ref={inkFillRef} className="h-full origin-left bg-[#FF70B8] transition-[scale] ease-out will-change-transform" />
                </div>

                <span ref={inkLabelRef} className="min-w-19.5 font-bold text-xs text-right tabular-nums">
                    {exact ? `${formatNumber(firstTank)} / ${formatNumber(firstTank)}` : "100%"}
                </span>
            </div>

            <div className="flex items-center gap-2.5">
                <button type="button" className={STEPPER_BUTTON} onClick={stepBack} disabled={isBusy || drawn === 0} aria-label="Step back one round">
                    <Minus className="size-4" strokeWidth={3} />
                </button>

                <span aria-live="polite" className="min-w-32.5 font-bold text-sm text-center">
                    {isWon ? "Solved!" : wrongGuesses === 0 ? "No guesses yet" : `${wrongGuesses} wrong ${wrongGuesses === 1 ? "guess" : "guesses"}`}
                </span>

                <button
                    type="button"
                    className={STEPPER_BUTTON}
                    onClick={drawNext}
                    disabled={!isReady || isBusy || isWon}
                    aria-label="Draw the next round"
                >
                    <Plus className="size-4" strokeWidth={3} />
                </button>
            </div>
        </div>
    );
};

export default InkItReplay;
