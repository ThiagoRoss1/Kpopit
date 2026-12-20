import { cn } from "../../../lib/utils";

/** The brush stroke, one shape per bristle in a 200 × 100 box: flat, so the sweep never drifts up or down. */
const STROKE_PATH = [
    "M16 10.8L30 7.7H152.1L174.1 10.8L152.1 13.9H30zM11.4 16.4L25.4 12.7H163.7L185.7 16.4L163.7 20.1H25.4zM13.6 22L27.6 18.7H167.2L189.2 22L167.2 25.3H27.6z",
    "M10.4 27.6L24.4 23.9H170.3L192.3 27.6L170.3 31.3H24.4zM7.1 33.2L21.1 29.6H166.5L188.5 33.2L166.5 36.8H21.1zM3.1 38.8L17.1 34.9H175.2L197.2 38.8L175.2 42.7H17.1z",
    "M5.7 44.4L19.7 40.5H172L194 44.4L172 48.3H19.7zM5.3 50L19.3 46.6H156.9L178.9 50L156.9 53.4H19.3zM4 55.6L18 52.3H164.3L186.3 55.6L164.3 58.9H18z",
    "M10.9 61.2L24.9 57.6H158.9L180.9 61.2L158.9 64.8H24.9zM4.9 66.8L18.9 63.4H158L180 66.8L158 70.2H18.9zM4.7 72.4L18.7 68.5H158.3L180.3 72.4L158.3 76.3H18.7z",
    "M12.6 78L26.6 74.2H165.8L187.8 78L165.8 81.8H26.6zM16.8 83.6L30.8 79.8H162L184 83.6L162 87.4H30.8zM17 89.2L31 85.6H159.2L181.2 89.2L159.2 92.8H31z",
].join("");

/** A drop in flight: round head at 0,0, the tail pointing back to the brush. */
const DROP_PATH = "M0 -10C5.5 -10 10 -5.5 10 0S5.5 10 0 10C-6 10 -9 6 -12 2.2Q-19.2 .6 -24 0Q-19.2 -.6 -12 -2.2C-9 -6 -6 -10 0 -10z";

/** Where each drop lands, in em from the end of the word; they get smaller the further they fly. */
const DROPS = [
    { x: 0.24, y: -0.06, radius: 0.085, angle: -38, delay: 0 },
    { x: 0.52, y: -0.22, radius: 0.062, angle: -30, delay: 0.03 },
    { x: 0.1, y: -0.36, radius: 0.05, angle: -62, delay: 0.05 },
    { x: 0.88, y: -0.3, radius: 0.042, angle: -20, delay: 0.07 },
    { x: 0.38, y: -0.5, radius: 0.032, angle: -52, delay: 0.09 },
    { x: 1.2, y: -0.32, radius: 0.028, angle: -12, delay: 0.1 },
];

/** Seconds: the stroke starts when the banner lands (patchSlideUp, .6s), the drops when the brush reaches the end. */
const STROKE_DELAY = 0.6;
const DROPS_DELAY = 0.86;

/** The drop's head is a sixth of its box, so the tail fits. */
const DROP_BOX = 7.6;

const InkStroke = () => (
    <span
        aria-hidden="true"
        style={{ animationDelay: `${STROKE_DELAY}s` }}
        className={cn(
            "absolute -z-1 inset-y-[-0.04em] left-[-0.2em] right-[-0.36em]",
            "overflow-hidden pointer-events-none text-(--mp-ink-stroke)",
            "transform-gpu animate-[mpInkWindow_.45s_var(--ease-arrive)_backwards]",
        )}
    >
        <svg
            viewBox="0 0 200 100"
            preserveAspectRatio="none"
            style={{ animationDelay: `${STROKE_DELAY}s` }}
            className="block size-full transform-gpu animate-[mpInkHold_.45s_var(--ease-arrive)_backwards]"
        >
            <path d={STROKE_PATH} fill="currentColor" />
        </svg>
    </span>
);

const InkDrops = () => DROPS.map(({ x, y, radius, angle, delay }) => {
    const size = radius * DROP_BOX;

    return (
        <svg
            key={angle}
            aria-hidden="true"
            viewBox="-30 -30 60 60"
            style={{
                left: `calc(100% + ${(x - size / 2).toFixed(3)}em)`,
                top: `${(y - size / 2 + 0.06).toFixed(3)}em`,
                width: `${size.toFixed(3)}em`,
                height: `${size.toFixed(3)}em`,
                rotate: `${angle}deg`,
                animationDelay: `${(DROPS_DELAY + delay).toFixed(2)}s`,
            }}
            className={cn(
                "absolute -z-1 overflow-visible pointer-events-none text-(--mp-ink-stroke)",
                "transform-gpu animate-[mpInkFlick_.42s_var(--ease-settle)_backwards]",
            )}
        >
            <path d={DROP_PATH} fill="currentColor" />
        </svg>
    );
});

/** The page headline: a brush stroke sweeps behind "ink" once the banner lands, then flicks its drops. */
const InkHeadline = () => (
    <p className="relative isolate m-0 mt-1.5 max-w-225 font-bold text-[clamp(24px,3.4cqi,40px)] leading-[1.15] text-balance">
        {"Grab some "}
        <span className="whitespace-nowrap">
            <span className="relative inline-block">
                ink
                <InkStroke />
                <InkDrops />
            </span>
            ,
        </span>
        {" the canvas is waiting"}
    </p>
);

export default InkHeadline;
