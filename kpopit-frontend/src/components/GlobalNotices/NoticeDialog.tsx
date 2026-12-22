import { useEffect, useRef } from "react";
import { ArrowRight, X } from "lucide-react";
import { cn } from "../../lib/utils";
import { PressButton, PressLink } from "../buttons/PressButton";
import CoverArt from "../CoverArt/CoverArt";
import type { NoticeProps } from "./GlobalNotices";

// The body is HTML rendered at build time, so its elements are styled from here.
const BODY = cn(
    "font-medium text-[15px]/relaxed text-(--muted)",
    "[&>*]:m-0 [&>*+*]:mt-2.5",
    "[&_ul]:flex [&_ul]:flex-col [&_ul]:gap-1.5 [&_ul]:list-none [&_ul]:p-0",
    "[&_li]:relative [&_li]:pl-5",
    "[&_li]:before:absolute [&_li]:before:left-0.5 [&_li]:before:top-[.55em] [&_li]:before:size-2",
    "[&_li]:before:rounded-full [&_li]:before:bg-[#FF70B8]",
    "[&_strong]:text-(--face-ink) [&_a]:font-bold [&_a]:text-(--face-ink) [&_a]:underline",
);

const GIVE_UP_MS = 10_000;

/** Resolves once every picture and font inside the (still closed) dialog is loaded; false if that takes too long. */
const whenDrawable = (root: HTMLElement): Promise<boolean> => {
    // A closed dialog renders nothing, so its fonts are requested here from the computed styles.
    const fonts = new Set<string>();
    for (const element of root.querySelectorAll<HTMLElement>("*")) {
        const style = getComputedStyle(element);
        fonts.add(`${style.fontStyle} ${style.fontWeight} 16px ${style.fontFamily}`);
    }

    const loads = [
        ...[...root.querySelectorAll("img")].map((image) => image.decode().catch(() => undefined)),
        ...[...fonts].map((font) => document.fonts.load(font).catch(() => undefined)),
    ];
    const giveUp = new Promise<boolean>((resolve) => setTimeout(() => resolve(false), GIVE_UP_MS));

    return Promise.race([Promise.all(loads).then(() => true), giveUp]);
};

/** A native modal dialog: the browser keeps the focus inside, closes it on Escape and puts it above everything. */
const NoticeDialog = ({ notice, onClose }: NoticeProps) => {
    const dialogRef = useRef<HTMLDialogElement | null>(null);
    const titleRef = useRef<HTMLHeadingElement | null>(null);
    const hasPicture = notice.cover || notice.image;

    useEffect(() => {
        const dialog = dialogRef.current;
        if (!dialog || dialog.open) return;
        let cancelled = false;

        // Opens only with its photos and fonts in, so it never shows half-drawn; a stuck load skips this visit.
        whenDrawable(dialog).then((ready) => {
            if (!ready || cancelled || dialog.open) return;

            dialog.showModal();
            // Starts at the title, so it is read first and no button opens with a focus ring.
            titleRef.current?.focus({ preventScroll: true });
        });

        return () => {
            cancelled = true;
        };
    }, []);

    return (
        <dialog
            ref={dialogRef}
            aria-labelledby="notice-title"
            onClose={onClose}
            // The panel covers the whole dialog, so only a click outside it lands on the dialog itself.
            onClick={(event) => {
                if (event.target === event.currentTarget) dialogRef.current?.close();
            }}
            className={cn(
                "m-auto w-[calc(100%-32px)] max-w-115 max-h-none overflow-visible p-0 border-0 bg-transparent",
                "backdrop:bg-[rgba(30,20,28,.6)] backdrop:animate-[imgIn_.25s_ease-out_backwards]",
            )}
        >
            <div className="pp-enter relative">
                <div
                    className={cn(
                        "max-h-[calc(100dvh-48px)] overflow-y-auto overscroll-contain pp-scroll",
                        "rounded-[23px] border-2 border-(--ink) bg-(--face) text-(--face-ink)",
                        "shadow-[6px_7px_0_-2px_#FF8AC4,6px_7px_0_0_var(--ink)]",
                    )}
                >
                    {hasPicture && (
                        <div aria-hidden className="aspect-1200/630 overflow-hidden border-b-2 border-(--ink) bg-[#1A1418]">
                            <CoverArt cover={notice.cover} image={notice.image} eager />
                        </div>
                    )}

                    <div className="flex flex-col gap-3.5 px-5.5 pt-5 pb-6">
                        <h2
                            ref={titleRef}
                            id="notice-title"
                            tabIndex={-1}
                            className={cn("m-0 font-bold text-2xl/tight text-balance outline-none", !hasPicture && "pr-11")}
                        >
                            {notice.title}
                        </h2>

                        <div className={BODY} dangerouslySetInnerHTML={{ __html: notice.html }} />

                        <PressLink to={notice.href} variant="cta" size="lg" className="mt-1.5 w-full" onClick={onClose}>
                            {notice.button}
                            <ArrowRight aria-hidden className="size-4" strokeWidth={3} />
                        </PressLink>
                    </div>
                </div>

                {/* Outside the scrolling part, so it stays in reach on short screens. */}
                <PressButton
                    aria-label="Close notice"
                    variant="chip"
                    className="absolute top-3 right-3 size-9.5 p-0"
                    onClick={() => dialogRef.current?.close()}
                >
                    <X aria-hidden className="size-4" strokeWidth={3} />
                </PressButton>
            </div>
        </dialog>
    );
};

export default NoticeDialog;
