import { Search } from "lucide-react";
import { cn } from "../../lib/utils";

// Both sides put the same pieces in the same places. Sizes are shares of the cover's width, and heights
// count from its middle, so the drawing stays centered in every card shape.
const HALF = "absolute inset-0";
const WORD = "absolute inset-x-0 top-[calc(50%-17.9cqw)] text-center font-bold text-[22cqw] leading-none tracking-[-.01em] whitespace-nowrap -rotate-[1.5deg]";
const BAR = "absolute left-[11cqw] top-[calc(50%+9.3cqw)] w-[78cqw] h-[8cqw] rounded-full";

/** The site as it was in development: slate page, orange name. */
const OldSide = () => {
    return (
        <div className={cn(HALF, "bg-[#3E4A66] [clip-path:polygon(0_0,57.2%_0,43.2%_100%,0_100%)]")}>
            <span className={cn(WORD, "text-[#C2510A]")}>KpopIt</span>

            <div className={cn(BAR, "border-[.25cqw] border-white/70 bg-[linear-gradient(90deg,#2B1F2C,#B5628F_50%,#2B1F2C)]")}>
                <span className="absolute inset-y-[1cqw] left-[1cqw] right-[7cqw] rounded-full bg-[rgba(200,190,200,.35)]" />
                <span className="absolute inset-y-0 left-[3.6cqw] flex items-center font-medium text-[2.9cqw] leading-none whitespace-nowrap text-white/75">
                    Search for an idol or group...
                </span>
            </div>
        </div>
    );
};

/** The site today: InkIt's page, always in its day colors. */
const NewSide = () => {
    return (
        <div
            className={cn(
                HALF,
                "bg-[#FAF6F0] bg-[radial-gradient(circle,rgba(26,20,24,.13)_.24cqw,transparent_.3cqw)] bg-size-[2.9cqw_2.9cqw]",
                "[clip-path:polygon(57%_0,100%_0,100%_100%,43%_100%)]",
            )}
        >
            <span className={cn(WORD, "text-white text-shadow-(--puff-em)")}>KpopIt</span>

            <div
                className={cn(
                    BAR,
                    "flex items-center px-[.9cqw] border-[.32cqw] border-[#1A1418] bg-[#FFFDFA]",
                    "[box-shadow:0_.85cqw_0_-.28cqw_#FF8AC4,0_.85cqw_0_0_#1A1418,inset_0_.2cqw_0_#FFFFFF,inset_0_-.35cqw_0_rgba(26,20,24,.07)]",
                )}
            >
                <span className="flex-1 h-[5.9cqw] rounded-full bg-[rgba(26,20,24,.05)]" />

                <span
                    className={cn(
                        "flex-none grid place-items-center size-[5.9cqw] ml-[1cqw] rounded-full",
                        "border-[.3cqw] border-[#1A1418] bg-[#FF70B8] [box-shadow:inset_0_.25cqw_0_rgba(255,255,255,.55)]",
                    )}
                >
                    <Search className="size-[2.7cqw] text-white" strokeWidth={3} />
                </span>
            </div>
        </div>
    );
};

/** The first anniversary post's cover: the site's name and search bar, before and after, cut by a diagonal. */
const FirstYearCover = () => {
    return (
        <div aria-hidden className="@container relative size-full overflow-hidden select-none">
            <div className="absolute inset-0 transition-[scale] duration-500 ease-(--ease-settle) transform-gpu group-hover/card:scale-105">
                <OldSide />
                <NewSide />

                <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="absolute inset-0 size-full">
                    <path d="M57 0L43 100" stroke="#1A1418" strokeWidth=".6" />
                </svg>
            </div>
        </div>
    );
};

export default FirstYearCover;
