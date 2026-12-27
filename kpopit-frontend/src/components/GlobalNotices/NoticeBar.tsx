import { X } from "lucide-react";
import { cn } from "../../lib/utils";
import { PressButton } from "../buttons/PressButton";
import IntentLink from "../Links/IntentLink";
import type { NoticeProps } from "./GlobalNotices";

// The site's pink focus ring would vanish on the pink bar.
const FOCUS = "focus-visible:outline-3! focus-visible:outline-offset-2! focus-visible:outline-[#1A1418]!";

/** One slim line under the navbar. Always in its Day colours: it reads the same on every page, Day or Night. */
const NoticeBar = ({ notice, onClose }: NoticeProps) => {
    return (
        <aside
            aria-label="Notice"
            data-theme="day"
            className={cn(
                "w-full border-b-2 border-(--ink) font-[DynaPuff,system-ui,sans-serif]",
                "bg-[#FF8AC4] bg-[radial-gradient(circle,rgba(255,255,255,.38)_1.4px,transparent_1.8px)] bg-size-[14px_14px]",
            )}
        >
            <div className="relative mx-auto flex flex-wrap items-center justify-center gap-x-3 max-w-384 min-h-9 py-1 px-10">
                <p className="m-0 puff-ink font-bold text-[15px]/tight sm:text-base/tight text-white text-shadow-(--puff-name)">
                    {notice.title}
                </p>

                {/* Lettered like the title; its underline is a small bar with the same ink outline. */}
                <IntentLink
                    to={notice.href}
                    onClick={onClose}
                    className={cn(
                        FOCUS,
                        "relative top-px rounded-sm pb-1.5 no-underline",
                        "font-bold text-sm/tight text-white text-shadow-(--tag-text)",
                        "after:absolute after:inset-x-0 after:bottom-0 after:h-1.25 after:rounded-full",
                        "after:border-[1.5px] after:border-(--ink) after:bg-white after:shadow-[1px_1.5px_0_var(--ink)]",
                        "after:transition-[background-color] after:duration-200 hover:after:bg-[#FFD64F]",
                    )}
                >
                    {notice.button}
                </IntentLink>

                <PressButton
                    aria-label="Close notice"
                    variant="chip"
                    className={cn(FOCUS, "absolute right-3 sm:right-5 top-1/2 -mt-3.5 size-6.5 p-0")}
                    onClick={onClose}
                >
                    <X aria-hidden className="size-3" strokeWidth={3.6} />
                </PressButton>
            </div>
        </aside>
    );
};

export default NoticeBar;
