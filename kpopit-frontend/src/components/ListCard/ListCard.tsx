import { useLayoutEffect, useRef, type ReactNode } from "react";
import { cn } from "../../lib/utils";
import IntentLink from "../Links/IntentLink";

interface ListCardProps {
    to: string;
    label: string;
    /** Position in the grid: sets the alternating tilt and the entrance delay. */
    index: number;
    /** Filtering reveals matches immediately; a fresh visit keeps the entrance. */
    animate?: boolean;
    stagger?: boolean;
    onIntent?: () => void;
    children: ReactNode;
}

// Only the cards a first screen can show play the entrance; on /albums the other ~280 ran it off
// screen and halved the frames drawn while the page loaded.
const ENTRANCE_CARDS = 24;

/** The frame of an idol or album card in a list: it enters with the others, sits tilted on its pink
 *  depth, straightens on hover while the face lifts, and presses into the depth on click. The card
 *  carries `group`, so its content can react to the same hover and press. */
const ListCard = ({ to, label, index, animate = true, stagger = true, onIntent, children }: ListCardProps) => {
    const cardRef = useRef<HTMLDivElement | null>(null);
    const isEven = index % 2 === 0;
    const isFirst = index === 0;
    const enters = animate && index < ENTRANCE_CARDS;

    // Every card in a list is as tall as the first one, which is always drawn: the ones off screen keep
    // exactly that space, so going back to the list lands on the same card.
    useLayoutEffect(() => {
        const card = cardRef.current;
        const grid = card?.parentElement?.parentElement;
        if (!isFirst || !card || !grid) return;

        const shareHeight = () => grid.style.setProperty("--card-height", getComputedStyle(card).height);
        shareHeight();

        const observer = new ResizeObserver(shareHeight);
        observer.observe(card);
        return () => observer.disconnect();
    }, [isFirst]);

    return (
        <div
            className={cn(
                "group",
                // Cards off screen skip drawing; the room around them (cancelled by the margin) keeps
                // the depth, tilt and focus ring inside the clip, and lets no hover start out there.
                "p-2.5 -m-2.5 pointer-events-none",
                !isFirst && "[content-visibility:auto] [contain-intrinsic-size:auto_var(--card-height,240px)]",
                enters && "animate-[puffIn_0.5s_var(--ease-arrive)_backwards]",
            )}
            style={enters ? { animationDelay: stagger ? `${Math.min(260 + index * 45, 900)}ms` : "0ms" } : undefined}
        >
            <div
                ref={cardRef}
                className={cn(
                    "relative pointer-events-auto transition-[rotate] duration-420 ease-(--ease-settle) transform-gpu group-hover:rotate-0",
                    // Firefox keeps the tilt on hover: the straightening redrew the card on every frame.
                    isEven ? "rotate-[-0.5deg] firefox:group-hover:rotate-[-0.5deg]" : "rotate-[0.5deg] firefox:group-hover:rotate-[0.5deg]",
                )}
            >
                {/* The pink depth the face presses into */}
                <div
                    aria-hidden
                    className={cn(
                        "absolute inset-0 rounded-[23px] @max-[580px]:rounded-[20px] border-2 border-(--ink) bg-(--side)",
                        "translate-x-1.25 translate-y-1.5 @max-[580px]:translate-x-1 @max-[580px]:translate-y-1.25",
                        // A transparent margin on touch screens: Chrome on Android stepped the borders that sat
                        // on the tilted layer's edge; inside the layer they are smoothed. Invisible elsewhere.
                        "pointer-coarse:outline-2 pointer-coarse:outline-transparent",
                    )}
                />

                <IntentLink
                    to={to}
                    onIntent={onIntent}
                    aria-label={label}
                    className={cn(
                        "relative block pt-1.75 px-1.75 pb-3.25 @max-[580px]:pt-1.5 @max-[580px]:px-1.5 @max-[580px]:pb-2.75",
                        "rounded-[23px] @max-[580px]:rounded-[20px] border-2 border-(--ink)",
                        "bg-(--face) text-(--face-ink) shadow-(--face-hl) no-underline cursor-pointer",
                        "transition-[translate,background-color] duration-380 ease-(--ease-settle) transform-gpu",
                        "[--press-x:5px] [--press-y:5px] @max-[580px]:[--press-x:4px] @max-[580px]:[--press-y:4px]",
                        "group-hover:-translate-x-px group-hover:-translate-y-0.75 group-hover:bg-(--face-hover)",
                        // Firefox: the face stays put on hover. Its lift moved the puffy name by fractions of
                        // a pixel on every frame, and the name's outline shimmered.
                        "firefox:group-hover:not-active:translate-none",
                        "group-active:translate-1.25 group-active:duration-120",
                        "@max-[580px]:group-active:translate-1",
                        "focus-visible:outline-3 focus-visible:outline-neon-pink focus-visible:outline-offset-5",
                        "pointer-coarse:not-focus-visible:outline-2 pointer-coarse:not-focus-visible:outline-transparent",
                    )}
                >
                    {children}
                </IntentLink>
            </div>
        </div>
    );
};

interface ListCardNameProps {
    children: ReactNode;
    className?: string;
}

/** The puffy name under a card's picture. */
export const ListCardName = ({ children, className }: ListCardNameProps) => {
    return (
        <div className={cn("mt-2.25 -mb-1.25 pt-0.75 pr-2 pb-1.5 pl-1.25 font-bold leading-[1.3] tracking-[-.005em]", className)}>
            <span className="block -mt-0.5 -mr-1.5 -mb-1.5 -ml-0.5 pt-0.5 pr-1.5 pb-1.5 pl-0.5 text-white text-shadow-(--puff-name) truncate">
                {children}
            </span>
        </div>
    );
};

/** The muted line under the name (group and company, artist and year...). */
export const ListCardMeta = ({ children }: { children: ReactNode }) => {
    return (
        <div
            className={cn(
                "flex items-baseline gap-1.5 min-w-0 pt-1.5 px-1.25 whitespace-nowrap overflow-hidden",
                // 12px on phones, the smallest size counted as legible; the fixed line height keeps the card's height.
                "font-semibold text-[11.5px] leading-[1.4] @max-[580px]:text-xs @max-[580px]:leading-[15.4px] text-(--muted)",
            )}
        >
            {children}
        </div>
    );
};

export default ListCard;
