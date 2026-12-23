import { cn } from "../../lib/utils";
import type { Chapter } from "./patchTypes";
import { patchImage } from "./patchImage";
import { SECTION_HEAD } from "./patchLooks";

const Icon = ({ path, className }: { path: string; className?: string }) => {
    return (
        <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
            <path d={path} />
        </svg>
    );
};

/** The chapter's number under its icon; false leaves the icon alone in the circle. */
const SHOW_ICON_NUMBER = true;

interface ChapterIconProps {
    path: string;
    number: number;
    className: string;
    numberClassName: string;
}

/** The big round icon next to a section's title. */
export const ChapterIcon = ({ path, number, className, numberClassName }: ChapterIconProps) => {
    return (
        <div
            className={cn(
                "flex flex-none flex-col items-center justify-center gap-2 size-33 rounded-full -rotate-4 border-3",
                "@max-[641px]:gap-1 @max-[641px]:size-24",
                className,
            )}
        >
            <Icon path={path} className={SHOW_ICON_NUMBER ? "size-11 @max-[641px]:size-8" : "size-14 @max-[641px]:size-10"} />

            {SHOW_ICON_NUMBER && (
                <span
                    aria-hidden
                    className={cn(
                        "grid place-items-center size-10 rounded-full border-[2.5px] border-[#1A1418] @max-[641px]:size-8 @max-[641px]:border-2",
                        "font-bold text-[15px] @max-[641px]:text-xs leading-none text-[#1A1418]",
                        numberClassName,
                    )}
                >
                    {String(number).padStart(2, "0")}
                </span>
            )}
        </div>
    );
};

/** Chapter number sticker sitting on a band's top edge. */
export const BandNumber = ({ number, className }: { number: number; className?: string }) => {
    return (
        <span
            aria-hidden
            className={cn(
                "absolute left-1/2 -top-7.5 -ml-7.5 grid place-items-center size-15 rounded-full -rotate-6",
                "border-3 border-[#1A1418] font-bold text-[22px] leading-none text-[#1A1418]",
                className,
            )}
        >
            {String(number).padStart(2, "0")}
        </span>
    );
};

interface PatchChapterProps {
    chapter: Chapter;
    number: number;
    /** The handwritten bridge to the next chapter (none on the last one). */
    showNext: boolean;
}

const PatchChapter = ({ chapter, number, showNext }: PatchChapterProps) => {
    return (
        <section
            id={chapter.id}
            aria-labelledby={`${chapter.id}-title`}
            data-band={chapter.band}
            className={cn(
                "mp-band relative scroll-mt-32 border-t-3 border-[#1A1418]",
                "bg-(--mp-band) text-(--text) transition-colors duration-300",
                "pt-21.5 pb-24 px-12 @max-[901px]:px-7 @max-[641px]:px-4",
            )}
        >
            <BandNumber number={number} className="bg-(--mp-acc) shadow-[inset_0_3px_0_rgba(255,255,255,.55),3px_4px_0_#1A1418]" />

            <div className="relative z-1 mx-auto flex max-w-280 flex-col gap-12">
                <div className={SECTION_HEAD}>
                    <ChapterIcon
                        path={chapter.icon}
                        number={number}
                        className="border-[#1A1418] bg-(--face) shadow-[6px_6px_0_0_var(--mp-acc),6px_6px_0_3px_#1A1418]"
                        numberClassName="bg-(--mp-acc) shadow-[inset_0_2px_0_rgba(255,255,255,.55),2px_3px_0_#1A1418]"
                    />

                    <div className="flex min-w-0 flex-col gap-2.5">
                        <span className="flex flex-wrap items-center gap-2.5">
                            <span className="px-2.75 py-1.25 rounded-lg border-2 border-[#1A1418] bg-[#1A1418] -rotate-2 font-bold text-xs leading-none tracking-[.12em] text-[#FFFDFA]">
                                {chapter.tag}
                            </span>
                            <span lang="ko" className="font-korean font-bold text-[13px] leading-none text-(--mp-sub)">{chapter.ko}</span>
                        </span>

                        <span className="font-caveat font-bold text-[34px] leading-none text-(--mp-sub)">{chapter.lead}</span>

                        <h2
                            id={`${chapter.id}-title`}
                            className={cn(
                                "mp-sign puff-ink m-0 pr-2 pb-3 pl-0.5 -rotate-2",
                                "font-bold text-8xl leading-[.95] text-white @max-[901px]:text-[72px] @max-[641px]:text-[52px]",
                            )}
                        >
                            {chapter.title}
                        </h2>

                        <p className="m-0 max-w-140 font-medium text-base leading-[1.55] text-pretty text-(--mp-sub2)">{chapter.sum}</p>
                    </div>
                </div>

                <div className="relative flex flex-col gap-14 @max-[521px]:gap-12">
                    <span aria-hidden className="absolute inset-y-2.5 left-1/2 -ml-0.5 border-l-3 border-dashed border-current opacity-45 @max-[521px]:left-5" />

                    {chapter.stops.map((stop, index) => {
                        const left = index % 2 === 0;

                        return (
                            <div
                                key={stop.t}
                                className={cn(
                                    "mp-rv relative grid grid-cols-[minmax(0,1fr)_72px_minmax(0,1fr)] items-center gap-x-2 @max-[641px]:grid-cols-[minmax(0,1fr)_48px_minmax(0,1fr)] @max-[641px]:gap-x-0",
                                    left ? "[grid-template-areas:'txt_node_shot']" : "[grid-template-areas:'shot_node_txt']",
                                    // One column only where two no longer fit: the shot, then its text, beside the dashed line.
                                    "@max-[521px]:grid-cols-[40px_minmax(0,1fr)] @max-[521px]:[grid-template-areas:'node_shot'_'node_txt']",
                                    "@max-[521px]:items-start @max-[521px]:gap-x-3 @max-[521px]:gap-y-7",
                                )}
                            >
                                <div
                                    className={cn(
                                        "flex flex-col gap-2.5 px-2.5 [grid-area:txt]",
                                        left && "items-end text-right @max-[521px]:items-start @max-[521px]:text-left",
                                    )}
                                >
                                    <span className="grid place-items-center size-9.5 rounded-xl border-2 border-[#1A1418] bg-(--face) shadow-[2px_3px_0_#1A1418]">
                                        <Icon path={stop.icon} className="size-5" />
                                    </span>
                                    <h3 className="m-0 font-bold text-[28px] @max-[641px]:text-2xl leading-[1.1] text-balance">{stop.t}</h3>
                                    <p className="m-0 max-w-100 font-medium text-[15.5px] leading-[1.55] text-pretty text-(--mp-sub2)">{stop.p}</p>
                                </div>

                                <div className="grid place-items-center [grid-area:node] @max-[521px]:self-start">
                                    <span
                                        aria-hidden
                                        className={cn(
                                            "grid place-items-center size-13 @max-[641px]:size-10 rounded-full",
                                            "border-3 border-[#1A1418] bg-(--mp-acc) shadow-[inset_0_3px_0_rgba(255,255,255,.55),3px_4px_0_#1A1418]",
                                            "font-bold text-xl leading-none text-[#1A1418]",
                                        )}
                                    >
                                        {index + 1}
                                    </span>
                                </div>

                                <div className="px-2.5 @max-[521px]:w-full @max-[521px]:max-w-95 [grid-area:shot]">
                                    <div
                                        className={cn(
                                            "p-2 rounded-[20px] border-[2.5px] border-[#1A1418] bg-(--face)",
                                            "shadow-[6px_6px_0_0_var(--mp-acc),6px_6px_0_2.5px_#1A1418]",
                                            left ? "rotate-[-1.5deg]" : "rotate-[1.5deg]",
                                        )}
                                    >
                                        <div className="aspect-16/10 overflow-hidden rounded-[13px] border-2 border-[#1A1418] bg-[#DCD6D2]">
                                            <img
                                                draggable={false}
                                                src={patchImage(stop.img)}
                                                alt=""
                                                width={640}
                                                height={400}
                                                loading="lazy"
                                                decoding="async"
                                                className="block size-full object-cover"
                                            />
                                        </div>
                                    </div>
                                </div>
                            </div>
                        );
                    })}

                    {chapter.callout && (
                        <div
                            className={cn(
                                "mp-rv relative self-center max-w-130 mt-1.5 rotate-1 @max-[521px]:ml-13",
                                "pt-7.5 px-6.5 pb-5.5 rounded-[23px] border-[2.5px] border-[#1A1418] bg-(--face)",
                                "shadow-[5px_6px_0_0_var(--mp-acc),5px_6px_0_2.5px_#1A1418]",
                            )}
                        >
                            <span
                                className={cn(
                                    "absolute left-5 -top-4.25 px-3.25 pt-1.75 pb-2 rounded-[10px] -rotate-3",
                                    "border-2 border-[#1A1418] bg-(--mp-acc) shadow-[inset_0_2px_0_rgba(255,255,255,.55),2px_2.5px_0_#1A1418]",
                                    "font-bold text-xs leading-none tracking-widest text-[#1A1418]",
                                )}
                            >
                                {chapter.callout.sticker}
                            </span>
                            <p
                                className={cn(
                                    "m-0 text-pretty",
                                    chapter.callout.note ? "font-caveat font-bold text-[30px] leading-[1.15] text-balance" : "font-medium text-[15.5px] leading-[1.6]",
                                )}
                            >
                                {chapter.callout.text}
                            </p>
                        </div>
                    )}
                </div>

                {showNext && chapter.next && (
                    <div aria-hidden className="-mb-3.5 flex items-center justify-center gap-2.5">
                        <span className="font-caveat font-bold text-[32px] leading-none text-(--mp-sub) -rotate-3">{chapter.next}</span>
                        <svg width="70" height="56" viewBox="0 0 70 56" fill="none" stroke="currentColor" strokeWidth={3} strokeLinecap="round" strokeLinejoin="round">
                            <path d="M4 8c18-6 40 0 46 22" />
                            <path d="M40 26l10 6 6-11" />
                        </svg>
                    </div>
                )}
            </div>
        </section>
    );
};

export default PatchChapter;
