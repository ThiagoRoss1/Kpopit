import { useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent } from "react";
import { cn } from "../../lib/utils";
import type { RedesignRow } from "./patchData";

const STEP = 2;
const clamp = (value: number) => Math.min(100, Math.max(0, value));

/** Before/after screenshots under a draggable divider: pointer drag anywhere on the image, arrow
 *  keys (Home/End) on the focused handle. touch-action pan-y keeps vertical page scrolling. */
const CompareSlider = ({ row }: { row: RedesignRow }) => {
    const [position, setPosition] = useState(50);
    const frameRef = useRef<HTMLDivElement>(null);
    const dragging = useRef(false);

    const moveTo = (clientX: number) => {
        const frame = frameRef.current;
        if (!frame) return;
        const box = frame.getBoundingClientRect();
        setPosition(clamp(((clientX - box.left) / box.width) * 100));
    };

    const onPointerDown = (event: PointerEvent<HTMLDivElement>) => {
        dragging.current = true;
        event.currentTarget.setPointerCapture(event.pointerId);
        moveTo(event.clientX);
    };

    const onPointerMove = (event: PointerEvent<HTMLDivElement>) => {
        if (dragging.current) moveTo(event.clientX);
    };

    const stopDrag = () => {
        dragging.current = false;
    };

    const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
        const next = {
            ArrowLeft: position - STEP,
            ArrowDown: position - STEP,
            ArrowRight: position + STEP,
            ArrowUp: position + STEP,
            PageDown: position - 10,
            PageUp: position + 10,
            Home: 0,
            End: 100,
        }[event.key];
        if (next === undefined) return;
        event.preventDefault();
        setPosition(clamp(next));
    };

    const knob = row.wide ? "size-8.5" : "size-12";

    return (
        <div className="flex flex-col gap-2.5">
            <div aria-hidden className="flex justify-between gap-2.5">
                <span className="px-2.75 py-1.25 rounded-lg border-2 border-[#FAF6F0] bg-[#2F2B2F] -rotate-3 font-bold text-[11px] leading-none tracking-[.12em] text-[#FAF6F0]">
                    BEFORE
                </span>
                <span className="px-2.75 py-1.25 rounded-lg border-2 border-[#1A1418] bg-[#FF8AC4] shadow-[2px_2.5px_0_#FAF6F0] rotate-3 font-bold text-[11px] leading-none tracking-[.12em] text-[#1A1418]">
                    AFTER
                </span>
            </div>

            <div
                ref={frameRef}
                role="slider"
                tabIndex={0}
                aria-label={`Compare ${row.k} before and after`}
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={Math.round(position)}
                aria-valuetext={`${Math.round(position)}% before`}
                onPointerDown={onPointerDown}
                onPointerMove={onPointerMove}
                onPointerUp={stopDrag}
                onPointerCancel={stopDrag}
                onKeyDown={onKeyDown}
                style={{ aspectRatio: row.ar, "--x": `${position}%` } as CSSProperties}
                className={cn(
                    "mp-compare group/cmp relative overflow-hidden touch-pan-y cursor-ew-resize select-none",
                    // The ink of this band's lettering: the usual #1A1418 disappears on the graphite ground.
                    "border-[2.5px] border-[#FAF6F0] bg-[#DCD6D2] shadow-[5px_5px_0_0_#FF8AC4,5px_5px_0_2px_#0A0A0A] transform-gpu",
                    row.wide ? "rounded-[14px]" : "rounded-[18px]",
                    "focus-visible:outline-3 focus-visible:outline-[#FF3399] focus-visible:outline-offset-3",
                )}
            >
                <img
                    src={row.after}
                    alt={`${row.k} after the redesign`}
                    loading="lazy"
                    decoding="async"
                    draggable={false}
                    className="absolute inset-0 block size-full object-cover object-top"
                />

                <div
                    className="absolute inset-0 [clip-path:inset(0_calc(100%-var(--x))_0_0)]"
                    style={{ background: row.beforeBg ?? "#0B0C0F" }}
                >
                    <img
                        src={row.before}
                        alt={`${row.k} before the redesign`}
                        loading="lazy"
                        decoding="async"
                        draggable={false}
                        className={cn("block size-full object-top", row.beforeFit === "contain" ? "object-contain" : "object-cover")}
                    />
                </div>

                <span aria-hidden className="absolute inset-y-0 left-(--x) w-0.75 -ml-0.5 bg-[#FFFDFA] shadow-[0_0_0_1.5px_#1A1418] pointer-events-none" />

                <span
                    aria-hidden
                    className={cn(
                        "absolute top-1/2 left-(--x) -translate-1/2 grid place-items-center pointer-events-none",
                        "rounded-full border-[2.5px] border-[#1A1418] bg-[#FF8AC4] shadow-[inset_0_2px_0_rgba(255,255,255,.55),2px_3px_0_#1A1418]",
                        "will-change-transform transition-[scale] duration-300 ease-(--ease-bounce)",
                        "group-hover/cmp:scale-108 group-active/cmp:scale-94",
                        knob,
                    )}
                >
                    <svg className="size-3/5" viewBox="0 0 24 24" fill="none" stroke="#1A1418" strokeWidth={3} strokeLinecap="round" strokeLinejoin="round">
                        <path d="M9 6l-6 6 6 6M15 6l6 6-6 6" />
                    </svg>
                </span>
            </div>
        </div>
    );
};

export default CompareSlider;
