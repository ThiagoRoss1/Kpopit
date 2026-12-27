import { X } from "lucide-react";
import { cn } from "../../lib/utils";
import IntentLink from "../Links/IntentLink";
import type { NoticeProps } from "./GlobalNotices";

// The site's pink focus ring would vanish on the pink bar.
const FOCUS = "outline-none focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[#1A1418]";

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

                <IntentLink
                    to={notice.href}
                    onClick={onClose}
                    className={cn(
                        FOCUS,
                        "rounded-sm font-bold text-sm/tight text-[#1A1418]",
                        "underline decoration-white decoration-3 underline-offset-4 [text-decoration-skip-ink:none]",
                        "transition-[text-decoration-color] duration-200 hover:decoration-[#1A1418]",
                    )}
                >
                    {notice.button}
                </IntentLink>

                <button
                    type="button"
                    aria-label="Close notice"
                    onClick={onClose}
                    className={cn(
                        FOCUS,
                        "absolute right-2 sm:right-4 top-1/2 -translate-y-1/2 grid place-items-center size-7 p-0",
                        "rounded-full border-0 bg-transparent text-(--ink) cursor-pointer",
                        "transition-[scale] duration-200 transform-gpu hover:scale-115 active:scale-94",
                    )}
                >
                    <X aria-hidden className="size-4" strokeWidth={3.2} />
                </button>
            </div>
        </aside>
    );
};

export default NoticeBar;
