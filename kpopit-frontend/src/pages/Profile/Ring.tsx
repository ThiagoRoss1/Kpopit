import type { ReactNode } from "react";
import { cn } from "../../lib/utils";

const INK = 2;

interface RingProps {
    /** Design size in px: the drawing scales with its box. */
    size: number;
    /** Diameter of the middle disc, outline included. */
    hole: number;
    /** How far the hard shadow falls. */
    shadow: [x: number, y: number];
    /** Shares of 100, clockwise from the top; what is left over shows the track. */
    slices: { color: string; share: number }[];
    /** Outlines each slice's ends, so a tiny gap reads as a slice and not as a stray line. */
    divided?: boolean;
    /** Delay of the pop-in, in ms. */
    delay?: number;
    className?: string;
    children: ReactNode;
}

/** An outlined ring chart. One drawing with its shadow: a box-shadow left a light line along the outline. */
const Ring = ({ size, hole, shadow, slices, divided = false, delay = 0, className, children }: RingProps) => {
    const center = size / 2;
    const outer = center - INK;
    const inner = hole / 2;
    // The band runs 1px under the middle disc, so no track shows between them.
    const band = outer - inner + 1;

    const arcs = slices.filter((slice) => slice.share > 0).map((slice, i, shown) => ({
        color: slice.color,
        end: Math.min(100, shown.slice(0, i + 1).reduce((sum, { share }) => sum + share, 0)),
    }));
    const isWhole = arcs.length === 1 && arcs[0].end >= 100;
    const cuts = divided && arcs.length > 0 && !isWhole ? [0, ...arcs.map((arc) => arc.end)] : [];

    return (
        <div
            style={{ animationDelay: `${delay}ms` }}
            className={cn("profile-ring-enter relative grid place-items-center max-w-full aspect-square", className)}
        >
            <svg aria-hidden="true" viewBox={`0 0 ${size} ${size}`} className="absolute inset-0 size-full overflow-visible">
                <circle cx={center + shadow[0]} cy={center + shadow[1]} r={center} className="fill-(--ctl-off)" />
                <circle cx={center} cy={center} r={center} className="fill-(--ink)" />
                <circle cx={center} cy={center} r={outer} className="fill-(--track)" />

                <g fill="none" strokeWidth={band} transform={`rotate(-90 ${center} ${center})`}>
                    {/* Last first, each from the top: the next one covers its start, so no seam shows between them. */}
                    {[...arcs].reverse().map((arc) => (
                        <circle
                            key={arc.end}
                            cx={center}
                            cy={center}
                            r={outer - band / 2}
                            pathLength={100}
                            stroke={arc.color}
                            strokeDasharray={arc.end > 99.99 ? undefined : `${arc.end} 100`}
                        />
                    ))}
                </g>

                {cuts.filter((cut, i) => i === 0 || cut < 100).map((cut) => (
                    <line
                        key={cut}
                        x1={center}
                        x2={center}
                        y1={INK / 2}
                        y2={center - inner + 1}
                        strokeWidth={1.5}
                        transform={`rotate(${cut * 3.6} ${center} ${center})`}
                        className="stroke-(--ink)"
                    />
                ))}

                <circle cx={center} cy={center} r={inner} className="fill-(--ink)" />
                <circle cx={center} cy={center} r={inner - INK} className="fill-(--face)" />
            </svg>

            <div className="relative flex flex-col items-center justify-center gap-px">{children}</div>
        </div>
    );
};

export default Ring;
