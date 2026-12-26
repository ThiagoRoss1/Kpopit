import { Link } from "react-router";
import { Lock } from "lucide-react";
import { cn } from "../../lib/utils";
import type { YesterdayInfo } from "./InkVictory";

interface LockedDayPillProps {
    day: NonNullable<YesterdayInfo["locked"]>;
    className?: string;
}

/** A day the player didn't finish: its number behind a lock, opening it in the calendar. */
export const LockedDayPill = ({ day, className }: LockedDayPillProps) => {
    return (
        <Link
            to={`/calendar?mode=inkit&date=${day.date}`}
            aria-label="Play yesterday in the calendar"
            data-testid="inkit-yesterday-locked"
            className={cn(
                "inkit-btn pp-focus transform-gpu inline-flex h-10 items-center gap-2 rounded-full px-4",
                "border-2 border-(--ink) bg-(--face) font-bold text-sm text-(--face-ink) no-underline",
                className,
            )}
        >
            <Lock className="size-3.5" strokeWidth={3} aria-hidden />
            {day.dayNumber ? `Day ${day.dayNumber}` : "Locked"}
        </Link>
    );
};

/** Under the guesses while playing, like the other modes: yesterday's idol, or her day while it's locked. */
const InkYesterday = ({ yesterday }: { yesterday: YesterdayInfo }) => {
    return (
        <p
            data-testid="inkit-yesterday"
            className={cn(
                "m-0 mt-20 flex flex-wrap items-center justify-center gap-x-2 gap-y-1.5 max-[900px]:mt-10",
                "text-center font-semibold text-2xl leading-tight text-(--muted) max-[900px]:text-xl",
            )}
        >
            <span className="font-caveat">Yesterday's idol was</span>

            {yesterday.locked ? (
                <LockedDayPill day={yesterday.locked} className="h-8.5 gap-1.5 px-3 text-[13px]" />
            ) : (
                <Link
                    to={yesterday.href ?? "/idols"}
                    className="inkit-num pp-focus font-caveat rounded-md font-bold underline decoration-2 underline-offset-4"
                >
                    {`${yesterday.name} (${yesterday.group ?? "Soloist"})`}
                </Link>
            )}
        </p>
    );
};

export default InkYesterday;
