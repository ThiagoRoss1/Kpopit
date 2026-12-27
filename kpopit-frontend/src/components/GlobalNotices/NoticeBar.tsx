import { ArrowRight, X } from "lucide-react";
import { cn } from "../../lib/utils";
import { PressButton, PressLink } from "../buttons/PressButton";
import type { NoticeProps } from "./GlobalNotices";

// The site's pink focus ring would vanish on the pink bar.
const FOCUS = "focus-visible:outline-[#1A1418]! focus-visible:outline-offset-2!";

/** One line under the navbar. Always in its Day colours: it reads the same on every page, Day or Night. */
const NoticeBar = ({ notice, onClose }: NoticeProps) => {
    return (
        <aside
            aria-label="Notice"
            data-theme="day"
            className={cn(
                "w-full border-b-2 border-(--ink) font-[DynaPuff,system-ui,sans-serif]",
                "bg-[#FF8AC4] bg-[radial-gradient(circle,rgba(255,255,255,.38)_1.6px,transparent_2.1px)] bg-size-[14px_14px]",
            )}
        >
            <div className="mx-auto flex items-center gap-2 max-w-384 min-h-13.5 py-1.5 px-3 sm:px-5">
                {/* As wide as the close button, so the message sits in the middle of the page. */}
                <span aria-hidden className="flex-none w-8.5 max-sm:hidden" />

                <div className="flex flex-1 flex-wrap items-center justify-center max-sm:justify-between gap-x-2 sm:gap-x-4 gap-y-1.5">
                    <p
                        className={cn(
                            "m-0 pr-1 pb-1 puff-ink",
                            "font-bold text-base/tight sm:text-xl/tight text-white",
                            "text-shadow-(--puff-name) sm:text-shadow-(--puff-wm) rotate-[-1.5deg]",
                        )}
                    >
                        {notice.title}
                    </p>

                    <PressLink to={notice.href} variant="chip" size="sm" className={cn(FOCUS, "max-sm:px-3")} onClick={onClose}>
                        {notice.button}
                        <ArrowRight aria-hidden className="size-3.5 max-sm:hidden" strokeWidth={3} />
                    </PressLink>
                </div>

                <PressButton aria-label="Close notice" variant="chip" className={cn(FOCUS, "flex-none size-8.5 p-0")} onClick={onClose}>
                    <X aria-hidden className="size-3.5" strokeWidth={3.2} />
                </PressButton>
            </div>
        </aside>
    );
};

export default NoticeBar;
