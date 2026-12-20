import { X } from "lucide-react";
import { cn } from "../../lib/utils";
import IntentLink from "../Links/IntentLink";
import type { NoticeProps } from "./GlobalNotices";

// The site's pink focus ring would vanish on the pink bar.
const FOCUS = "outline-none focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[#1A1418]";

/** One line under the navbar. Its colours are fixed: it reads the same on every page, Day or Night. */
const NoticeBar = ({ notice, onClose }: NoticeProps) => {
    return (
        <aside aria-label="Notice" className="w-full border-b-2 border-[#1A1418] bg-[#FF8AC4] text-[#1A1418]">
            <div className="mx-auto flex items-center gap-3 max-w-384 min-h-11 py-1.5 pl-5 pr-3">
                <p className="flex-1 m-0 font-semibold text-sm/snug text-center text-pretty">
                    {notice.title}{" "}
                    <IntentLink
                        to={notice.href}
                        onClick={onClose}
                        className={cn(FOCUS, "rounded-sm font-bold text-[#1A1418] underline decoration-2 underline-offset-3")}
                    >
                        {notice.button}
                    </IntentLink>
                </p>

                <button
                    type="button"
                    aria-label="Close notice"
                    onClick={onClose}
                    className={cn(
                        FOCUS,
                        "grid flex-none place-items-center size-8 p-0 rounded-full cursor-pointer",
                        "border-2 border-[#1A1418] bg-[#FFFDFA] text-[#1A1418]",
                        "transition-[scale] duration-200 transform-gpu hover:scale-106 active:scale-94",
                    )}
                >
                    <X aria-hidden className="size-3.5" strokeWidth={3.2} />
                </button>
            </div>
        </aside>
    );
};

export default NoticeBar;
