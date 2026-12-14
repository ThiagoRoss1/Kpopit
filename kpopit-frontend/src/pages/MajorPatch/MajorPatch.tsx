import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import PageMeta from "../../components/Seo/PageMeta";
import { PressLink } from "../../components/buttons/PressButton";
import { MAJOR_PATCH } from "../../components/NavBar/navigation";
import { cn } from "../../lib/utils";
import CompareSlider from "./CompareSlider";
import PatchChapter, { BandNumber } from "./PatchChapter";
import { patchImage } from "./patchImage";
import { BANNER_TILES, type BannerDeco } from "./patchBanner";
import { ICONS, NOTE_TAG_COLORS, REDESIGN, patchSections, visiblePatch } from "./patchData";
import "./majorPatch.css";

export const PATCH_TITLE = `${MAJOR_PATCH.name} · Major Patch ${MAJOR_PATCH.version} | KpopIt`;
export const PATCH_DESCRIPTION = `Major Patch ${MAJOR_PATCH.version}, ${MAJOR_PATCH.name}: InkIt, a new draw-to-reveal mode, a new look for every page and Idol XP.`;

/** The scroll-spy line, from the top of the viewport (below the navbar and the chip bar). */
const SPY_LINE = 160;

/** The section under the spy line, from an IntersectionObserver whose root is a 1px band at that line. */
const useSectionSpy = (ids: string[]) => {
    const [active, setActive] = useState<string | null>(null);
    const key = ids.join("|");

    useEffect(() => {
        const sections = key.split("|");
        const crossing = new Set<string>();
        let observer: IntersectionObserver | undefined;

        const observe = () => {
            observer?.disconnect();
            crossing.clear();
            const bottom = Math.max(0, window.innerHeight - SPY_LINE - 1);
            observer = new IntersectionObserver((entries) => {
                for (const entry of entries) {
                    if (entry.isIntersecting) crossing.add(entry.target.id);
                    else crossing.delete(entry.target.id);
                }
                setActive(sections.find((id) => crossing.has(id)) ?? null);
            }, { rootMargin: `-${SPY_LINE}px 0px -${bottom}px 0px` });
            for (const id of sections) {
                const element = document.getElementById(id);
                if (element) observer.observe(element);
            }
        };

        observe();
        window.addEventListener("resize", observe);
        return () => {
            window.removeEventListener("resize", observe);
            observer?.disconnect();
        };
    }, [key]);

    return active;
};

const Deco = ({ deco }: { deco: BannerDeco }) => {
    return (
        <span aria-hidden style={deco.style} className="absolute box-border font-bold leading-none whitespace-nowrap pointer-events-none">
            {deco.text}
        </span>
    );
};

const TILE_PHOTO = "absolute inset-0 block size-full object-cover object-[50%_22%] transition-[scale] duration-800 ease-(--ease-pop) group-hover/tile:scale-105";
const TILE_GRADE = "saturate-[.88] contrast-[1.04]";

const TileTag = ({ label, tag, tilt, large }: { label: string; tag: string; tilt: string; large?: boolean }) => {
    return (
        <span
            style={{ rotate: tilt }}
            className={cn(
                "absolute left-1/2 top-[5%] z-2 -translate-x-1/2 flex items-center whitespace-nowrap",
                "rounded-full border-[#1A1418] bg-[#FFFDFA] font-bold leading-none text-[#1A1418] @max-[641px]:top-[7%]",
                large
                    ? "gap-2 pt-2 pb-2.25 px-4 border-[2.5px] text-[clamp(14px,1.7cqw,22px)] shadow-[3px_4px_0_#1A1418]"
                    : "gap-1.5 pt-1.5 pb-1.75 px-3 border-2 text-[clamp(12px,1.25cqw,16px)] shadow-[2px_3px_0_#1A1418] @max-[641px]:text-xs",
            )}
        >
            {label}
            <span
                className={cn(
                    "border-[1.5px] border-[#1A1418] font-bold leading-none tracking-widest",
                    large ? "px-1.75 py-1 rounded-[7px] text-[.55em]" : "px-1.5 py-0.75 rounded-md text-[.62em]",
                    tag === "REVAMP" ? "bg-[#FFD64F]" : "bg-[#FF3399]",
                )}
            >
                {tag}
            </span>
        </span>
    );
};

const HeroBanner = () => {
    return (
        <div
            className={cn(
                "@container relative w-full max-w-320 overflow-hidden text-left aspect-1280/560",
                "rounded-[28px] border-3 border-[#1A1418] bg-[#1A1418] shadow-[8px_9px_0_0_#FF8AC4,8px_9px_0_3px_#1A1418]",
                "@max-[641px]:flex @max-[641px]:flex-col @max-[641px]:aspect-auto",
            )}
        >
            <div
                className={cn(
                    "absolute inset-0 grid grid-cols-[1fr_1.45fr_1fr] grid-rows-2 gap-[2.5px] bg-[#1A1418] [grid-template-areas:'a_c_b'_'d_c_e']",
                    "@max-[641px]:relative @max-[641px]:inset-auto @max-[641px]:grid-cols-2 @max-[641px]:grid-rows-none",
                    "@max-[641px]:[grid-template-areas:'c_c'_'a_b'_'d_e'] @max-[641px]:border-b-[2.5px] @max-[641px]:border-[#1A1418]",
                )}
            >
                {BANNER_TILES.map((tile) => (
                    <div
                        key={tile.area}
                        style={{ gridArea: tile.area }}
                        className="group/tile relative overflow-hidden bg-[#1A1418] @max-[641px]:aspect-square"
                    >
                        <img
                            src={tile.cdn ? patchImage(tile.src) : tile.src}
                            alt=""
                            width={500}
                            height={500}
                            decoding="async"
                            className={cn(TILE_PHOTO, TILE_GRADE)}
                        />
                        <span aria-hidden className="absolute inset-0 pointer-events-none mix-blend-soft-light bg-[linear-gradient(200deg,rgba(255,138,196,.35),rgba(255,214,79,.12))]" />
                        {tile.over && <span aria-hidden style={{ background: tile.over }} className="absolute inset-0 pointer-events-none" />}
                        {tile.back.map((deco, index) => <Deco key={index} deco={deco} />)}
                        {tile.cut && (
                            <img
                                src={tile.cut}
                                alt=""
                                width={500}
                                height={500}
                                decoding="async"
                                className={cn(TILE_PHOTO, TILE_GRADE, "pointer-events-none")}
                            />
                        )}
                        {tile.front.map((deco, index) => <Deco key={index} deco={deco} />)}
                        <TileTag label={tile.label} tag={tile.tag} tilt={tile.tilt} />
                    </div>
                ))}

                <div className="group/tile relative overflow-hidden bg-[#1A1418] [grid-area:c] @max-[641px]:aspect-16/11">
                    <img
                        src={patchImage("/images/idols/jiyu.webp")}
                        alt=""
                        width={500}
                        height={500}
                        fetchPriority="high"
                        className={cn(TILE_PHOTO, "object-[50%_18%] grayscale contrast-125 brightness-108")}
                    />
                    <span aria-hidden className="absolute inset-0 pointer-events-none mix-blend-multiply bg-[linear-gradient(115deg,transparent_52%,rgba(255,138,196,.6)_52%_100%)]" />
                    <TileTag label="InkIt" tag="NEW MODE" tilt="-2deg" large />
                </div>
            </div>

            <span aria-hidden className="absolute inset-0 pointer-events-none mix-blend-overlay bg-[radial-gradient(circle,rgba(255,255,255,.16)_1.3px,transparent_1.8px)] bg-size-[9px_9px]" />
            <span aria-hidden className="absolute inset-0 pointer-events-none bg-[linear-gradient(180deg,rgba(26,20,24,0)_48%,rgba(26,20,24,.88)_92%)] @max-[641px]:hidden" />

            <div
                className={cn(
                    "absolute inset-x-0 bottom-[5.4%] flex flex-col items-center gap-2.5 text-center pointer-events-none",
                    "@max-[641px]:relative @max-[641px]:inset-auto @max-[641px]:px-4 @max-[641px]:pt-4.5 @max-[641px]:pb-5.5",
                )}
            >
                <span
                    className={cn(
                        "px-3.25 py-1.5 rounded-full border-2 border-[#1A1418] bg-[#FF8AC4] shadow-[inset_0_2px_0_rgba(255,255,255,.55),2px_3px_0_#1A1418]",
                        "font-bold text-[clamp(11px,1.05cqw,13px)] leading-none tracking-[.12em] text-[#1A1418]",
                    )}
                >
                    {`MAJOR PATCH ${MAJOR_PATCH.version}`}
                </span>
                <h1
                    className={cn(
                        "mp-h1 puff-ink m-0 pr-2.5 pb-3 pl-0.5 -rotate-2 whitespace-nowrap",
                        "font-bold text-[clamp(46px,8.75cqw,112px)] leading-[.95] text-white",
                        "@max-[641px]:whitespace-normal @max-[641px]:text-[clamp(46px,15cqw,64px)]",
                    )}
                >
                    {MAJOR_PATCH.name}
                </h1>
                <span className="font-caveat font-bold text-[clamp(22px,2.35cqw,30px)] leading-[1.1] text-balance text-[#FFFDFA]">
                    A new mode, a new look and your own idol to level up
                </span>
            </div>
        </div>
    );
};

const SectionNav = ({ sections, active, onJump }: { sections: { id: string; label: string }[]; active: string | null; onJump: (id: string) => void }) => {
    const rowRef = useRef<HTMLDivElement>(null);

    // Keep the current chip in view when the row scrolls sideways (narrow screens).
    useEffect(() => {
        const row = rowRef.current;
        const chip = active ? row?.querySelector<HTMLElement>(`[data-chip="${active}"]`) : null;
        if (!row || !chip) return;
        const target = chip.offsetLeft - (row.clientWidth - chip.offsetWidth) / 2;
        row.scrollTo({ left: target, behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
    }, [active]);

    return (
        <nav aria-label="Patch sections" className="sticky top-18 z-30 flex justify-center mt-10 mb-18 px-12 @max-[901px]:px-7 @max-[641px]:px-4 @max-[861px]:top-16">
            <div
                ref={rowRef}
                className={cn(
                    "mp-chips flex max-w-full gap-1.5 overflow-x-auto p-1.5 rounded-full",
                    "border-2 border-(--ink) bg-(--menu-bg) shadow-[3px_4px_0_var(--ctl-off),var(--in)]",
                )}
            >
                {sections.map((section) => {
                    const current = section.id === active;

                    return (
                        <button
                            key={section.id}
                            type="button"
                            data-chip={section.id}
                            aria-current={current ? "true" : undefined}
                            onClick={() => onJump(section.id)}
                            className={cn(
                                "mp-chip pp-focus flex-none h-9.5 px-4 rounded-full border-2 font-bold text-[13px] whitespace-nowrap text-(--chip-ink) cursor-pointer",
                                current
                                    ? "border-[#1A1418] bg-[#FF8AC4] text-[#1A1418] shadow-[inset_0_2px_0_rgba(255,255,255,.55),2px_3px_0_#1A1418]"
                                    : "border-transparent bg-transparent",
                            )}
                        >
                            {section.label}
                        </button>
                    );
                })}
            </div>
        </nav>
    );
};

const SECTION_PAD = "px-12 @max-[901px]:px-7 @max-[641px]:px-4";
const H2_SIZE = "text-[56px] @max-[901px]:text-[44px] @max-[641px]:text-[34px]";

const MajorPatch = () => {
    const patch = useMemo(() => visiblePatch(), []);
    const sections = useMemo(() => patchSections(patch), [patch]);
    const active = useSectionSpy(sections.map((section) => section.id));

    const jumpTo = useCallback((id: string) => {
        const element = document.getElementById(id);
        if (!element) return;
        const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
        element.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "start" });
    }, []);

    return (
        <>
            <PageMeta title={PATCH_TITLE} description={PATCH_DESCRIPTION} path={MAJOR_PATCH.href} />

            <div className="mp-root @container relative isolate flex-1 overflow-x-clip text-(--text)">
                <header className={cn("relative flex flex-col items-center gap-7.5 pt-7 pb-10 text-center", SECTION_PAD)}>
                    <HeroBanner />
                    <p className="m-0 mt-1.5 max-w-225 font-bold text-[clamp(24px,3.4cqi,40px)] leading-[1.15] text-balance">
                        New ways to play, new ways to grow.
                        <br />
                        Same idol at midnight.
                    </p>
                    <p className="m-0 max-w-160 font-medium text-base leading-[1.6] text-pretty text-(--muted)">
                        {`Major Patch ${MAJOR_PATCH.version}, ${MAJOR_PATCH.name}, is the biggest KpopIt update yet. Your game now follows you between devices, the new pages have a whole new look, and there's more to collect, track and level up every day.`}
                    </p>
                </header>

                <SectionNav sections={sections} active={active} onJump={jumpTo} />

                {patch.chapters.map((chapter, index) => (
                    <PatchChapter key={chapter.id} chapter={chapter} number={index + 1} showNext={index < patch.chapters.length - 1} />
                ))}

                <section
                    id="redesign"
                    aria-labelledby="redesign-title"
                    className={cn(
                        "mp-redesign relative scroll-mt-32 border-t-3 border-[#1A1418] pt-21.5 pb-24 text-[#FAF6F0]",
                        "bg-(--mp-rd-bg) bg-[radial-gradient(rgba(255,255,255,.05)_1.2px,transparent_1.6px)] bg-size-[19px_19px]",
                        SECTION_PAD,
                    )}
                >
                    <BandNumber number={patch.chapters.length + 1} className="bg-[#FF3399] shadow-[inset_0_3px_0_rgba(255,255,255,.55),3px_4px_0_#FF8AC4]" />

                    <div className="mx-auto flex max-w-280 flex-col gap-16">
                        <div className="mp-rv flex items-center gap-8 @max-[641px]:flex-col @max-[641px]:items-start">
                            <div className="grid flex-none place-items-center size-33 @max-[641px]:size-24 rounded-full -rotate-4 border-3 border-[#FAF6F0] bg-[#2F2B2F] shadow-[6px_6px_0_0_#FF8AC4]">
                                <svg className="size-11 @max-[641px]:size-9" viewBox="0 0 24 24" fill="none" stroke="#FF8AC4" strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                                    <path d={ICONS.columns} />
                                </svg>
                            </div>

                            <div className="flex min-w-0 flex-col gap-2.5">
                                <span className="flex flex-wrap items-center gap-2.5">
                                    <span className="px-2.75 py-1.25 rounded-lg border-2 border-[#FAF6F0] bg-[#FF3399] -rotate-2 font-bold text-xs leading-none tracking-[.12em] text-[#1A1418]">
                                        REDESIGN
                                    </span>
                                    <span lang="ko" className="font-korean font-bold text-[13px] leading-none text-[#FF8AC4]">리디자인</span>
                                </span>
                                <span className="font-caveat font-bold text-[34px] leading-none text-[#FF8AC4]">Same game,</span>
                                <h2
                                    id="redesign-title"
                                    className="mp-rd-title puff-ink m-0 pr-2 pb-3 pl-0.5 -rotate-2 font-bold text-8xl leading-[.95] text-white @max-[901px]:text-[72px] @max-[641px]:text-[52px]"
                                >
                                    a whole new look
                                </h2>
                                <p className="m-0 max-w-140 font-medium text-base leading-[1.55] text-pretty text-[#E6DCE1]">
                                    Most pages were rebuilt in the new Puff Pop style: cream paper, ink outlines and puffy pink. Drag the handle to compare.
                                </p>
                            </div>
                        </div>

                        {REDESIGN.map((row, index) => {
                            const right = index % 2 === 1;

                            return (
                                <div
                                    key={row.k}
                                    className={cn(
                                        "mp-rv grid items-center",
                                        row.wide
                                            ? "grid-cols-1 gap-5.5"
                                            : right
                                                ? "grid-cols-[minmax(0,1.22fr)_minmax(0,.78fr)] gap-11"
                                                : "grid-cols-[minmax(0,.78fr)_minmax(0,1.22fr)] gap-11",
                                        "@max-[641px]:grid-cols-1 @max-[641px]:gap-5",
                                    )}
                                >
                                    <div className={cn("flex flex-col gap-2.5", right && !row.wide && "order-2 @max-[641px]:order-0")}>
                                        <span className="flex items-center gap-2.5">
                                            <span className="grid place-items-center size-10 rounded-full border-[2.5px] border-[#1A1418] bg-[#FF8AC4] shadow-[inset_0_2px_0_rgba(255,255,255,.55),2px_3px_0_#FAF6F0] font-bold text-[15px] leading-none text-[#1A1418]">
                                                {String(index + 1).padStart(2, "0")}
                                            </span>
                                            <span lang="ko" className="font-korean font-bold text-[13px] leading-none text-[#FF8AC4]">{row.ko}</span>
                                        </span>
                                        <h3 className="m-0 font-bold text-[30px] leading-[1.1] text-balance">{row.k}</h3>
                                        <p className="m-0 max-w-110 font-medium text-[15.5px] leading-[1.55] text-pretty text-[#E6DCE1]">{row.p}</p>
                                    </div>

                                    <div className="min-w-0">
                                        <CompareSlider row={row} />
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                </section>

                {patch.medium.map((section) => (
                    <section
                        key={section.id}
                        id={section.id}
                        aria-labelledby={`${section.id}-title`}
                        className={cn("relative scroll-mt-32 border-t-3 border-[#1A1418] pt-20 pb-21", SECTION_PAD)}
                    >
                        <div className="mx-auto flex max-w-280 flex-col gap-10">
                            <div className="mp-rv flex flex-col items-center gap-2 text-center">
                                <span className="font-caveat font-bold text-[32px] leading-none text-(--group)">{section.lead}</span>
                                <h2
                                    id={`${section.id}-title`}
                                    className={cn("puff-ink m-0 pr-1.5 pb-2.5 pl-0.5 rotate-[-1.5deg] font-bold leading-none text-balance text-white text-shadow-(--puff-title)", H2_SIZE)}
                                >
                                    {section.title}
                                </h2>
                                <span lang="ko" className="font-korean font-bold text-[13px] leading-none text-(--muted)">{section.ko}</span>
                            </div>

                            <div className="grid grid-cols-3 gap-6 @max-[641px]:grid-cols-1">
                                {section.cards.map((card, index) => (
                                    <article
                                        key={card.t}
                                        className={cn(
                                            "mp-rv flex flex-col gap-3.5 pt-3 px-3 pb-5 rounded-[23px]",
                                            "border-2 border-(--ink) bg-(--face) text-(--face-ink) shadow-[5px_5px_0_0_#FF8AC4,5px_5px_0_2px_var(--ink)]",
                                            "will-change-transform transition-[translate,rotate] duration-420 ease-(--ease-pop) hover:-translate-y-1 hover:rotate-0",
                                            index % 2 === 0 ? "rotate-[-.6deg]" : "rotate-[.6deg]",
                                        )}
                                    >
                                        <div className="aspect-4/3 overflow-hidden rounded-[15px] border-2 border-[#1A1418] bg-[#DCD6D2]">
                                            <img src={patchImage(card.img)} alt="" width={500} height={375} loading="lazy" decoding="async" className="block size-full object-cover" />
                                        </div>
                                        <h3 className="m-0 px-1.5 font-bold text-[22px] leading-[1.15]">{card.t}</h3>
                                        <p className="m-0 px-1.5 font-medium text-[15px] leading-[1.55] text-pretty text-(--muted)">{card.p}</p>
                                    </article>
                                ))}
                            </div>
                        </div>
                    </section>
                ))}

                {patch.more.length > 0 && (
                    <section id="more" aria-labelledby="more-title" className={cn("relative scroll-mt-32 border-t-3 border-[#1A1418] bg-(--panel) pt-20 pb-21", SECTION_PAD)}>
                        <div className="mx-auto flex max-w-280 flex-col gap-11">
                            <div
                                className={cn(
                                    "mp-rv grid grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)] items-center gap-7 p-7 rounded-[28px] rotate-[-.6deg] @max-[641px]:grid-cols-1",
                                    "border-[2.5px] border-[#1A1418] bg-(--face) text-(--face-ink) shadow-[7px_7px_0_0_#FF8AC4,7px_7px_0_2.5px_#1A1418]",
                                )}
                            >
                                <div className="flex flex-col gap-2.5">
                                    <span className="self-start px-3 py-1.5 rounded-[9px] -rotate-3 border-2 border-[#1A1418] bg-[#FFD64F] shadow-[inset_0_2px_0_rgba(255,255,255,.55),2px_2.5px_0_#1A1418] font-bold text-xs leading-none tracking-[.12em] text-[#1A1418]">
                                        AND THERE&apos;S MORE
                                    </span>
                                    <h2 id="more-title" className={cn("puff-ink m-0 pr-1.5 pb-2.5 pl-0.5 font-bold leading-none text-white text-shadow-(--puff-title)", H2_SIZE)}>
                                        More features
                                    </h2>
                                    <p className="m-0 font-medium text-base leading-[1.55] text-(--muted)">Smaller changes that make every day a little better.</p>
                                </div>
                                <div className="aspect-16/10 overflow-hidden rounded-[18px] rotate-2 border-2 border-[#1A1418] bg-[#DCD6D2] shadow-[4px_5px_0_#1A1418]">
                                    <img src={patchImage("/images/idols/joy.webp")} alt="" width={500} height={312} loading="lazy" decoding="async" className="block size-full object-cover" />
                                </div>
                            </div>

                            {patch.more.map((group) => (
                                <div key={group.t} className="mp-rv flex flex-col gap-4.5">
                                    <div className="flex items-baseline gap-2.5 pb-2.5 border-b-2 border-dashed border-(--rule)">
                                        <h3 className="m-0 font-bold text-2xl leading-none">{group.t}</h3>
                                        <span lang="ko" className="font-korean font-bold text-[13px] leading-none text-(--group)">{group.ko}</span>
                                    </div>
                                    <div className="grid grid-cols-3 gap-x-7 gap-y-5.5 @max-[641px]:grid-cols-1">
                                        {group.items.map((item) => (
                                            <div key={item.t} className="flex flex-col gap-1.5">
                                                <span className="font-bold text-[17px] leading-tight">{item.t}</span>
                                                <span className="font-medium text-[14.5px] leading-[1.55] text-pretty text-(--muted)">{item.p}</span>
                                            </div>
                                        ))}
                                    </div>
                                </div>
                            ))}
                        </div>
                    </section>
                )}

                <section id="notes" aria-labelledby="notes-title" className={cn("relative scroll-mt-32 border-t-3 border-[#1A1418] pt-20 pb-21", SECTION_PAD)}>
                    <div className="mx-auto flex max-w-215 flex-col gap-8.5">
                        <div className="mp-rv flex flex-col gap-2">
                            <span lang="ko" className="font-korean font-bold text-[13px] leading-none text-(--group)">패치 노트</span>
                            <h2 id="notes-title" className={cn("puff-ink m-0 self-start pr-1.5 pb-2.5 pl-0.5 rotate-[-1.5deg] font-bold leading-none text-white text-shadow-(--puff-title)", H2_SIZE)}>
                                Additional update notes
                            </h2>
                        </div>

                        {patch.notes.map((group) => (
                            <div key={group.t} className="mp-rv flex flex-col gap-3">
                                <div className="flex items-baseline gap-2.5">
                                    <h3 className="m-0 font-semibold text-[13px] leading-none tracking-[.16em] uppercase text-(--muted)">{group.t}</h3>
                                    <span lang="ko" className="font-korean font-bold text-xs leading-none text-(--group)">{group.ko}</span>
                                </div>
                                <ul className="m-0 flex list-none flex-col gap-2.5 p-0">
                                    {group.lines.map((line) => (
                                        <li
                                            key={line.txt}
                                            className={cn("grid grid-cols-[78px_minmax(0,1fr)] items-baseline gap-3 text-[15.5px] leading-normal", line.bold ? "font-bold" : "font-medium")}
                                        >
                                            <span
                                                style={{ background: NOTE_TAG_COLORS[line.tag] }}
                                                className="justify-self-start px-2 pt-1 pb-1.25 rounded-lg border-2 border-[#1A1418] shadow-[inset_0_2px_0_rgba(255,255,255,.55),2px_2.5px_0_#1A1418] font-bold text-[10.5px] leading-none tracking-[.08em] text-[#1A1418]"
                                            >
                                                {line.tag}
                                            </span>
                                            <span className="text-pretty">{line.txt}</span>
                                        </li>
                                    ))}
                                </ul>
                            </div>
                        ))}

                        <p className="m-0 font-medium text-[15.5px] leading-normal text-(--muted)">And many other small changes...</p>
                    </div>
                </section>

                <section className={cn("pb-16", SECTION_PAD)}>
                    <div
                        className={cn(
                            "mp-rv mx-auto flex max-w-215 flex-col items-center gap-4 py-11 px-6 text-center rounded-[23px]",
                            "border-2 border-(--ink) bg-(--face) text-(--face-ink) shadow-[5px_5px_0_0_#FF8AC4,5px_5px_0_2px_var(--ink)]",
                        )}
                    >
                        <span className="font-caveat font-bold text-[34px] leading-[1.1] text-(--group) -rotate-2">A new idol arrives at midnight</span>
                        <h2 className={cn("puff-ink m-0 pr-1.5 pb-2.5 pl-0.5 rotate-[-1.5deg] font-bold leading-[1.05] text-white text-shadow-(--puff-title)", H2_SIZE)}>
                            See you there!
                        </h2>
                        <div className="flex flex-wrap justify-center gap-2.5">
                            <PressLink to="/" variant="cta" size="lg">Play now</PressLink>
                            <PressLink to="/changelog" size="lg" className="px-5.5 text-[15px]">Changelog</PressLink>
                            <PressLink to="/blog" size="lg" className="px-5.5 text-[15px]">Blog</PressLink>
                        </div>
                    </div>
                </section>

                <div className={cn("mx-auto flex max-w-280 flex-wrap justify-between gap-3 pt-4 pb-8 border-t-[1.5px] border-(--rule) font-medium text-xs text-(--muted)", SECTION_PAD)}>
                    <span>{`KpopIt · Major Patch ${MAJOR_PATCH.version} · ${MAJOR_PATCH.name}`}</span>
                    <span>Made by a fan, for fans</span>
                </div>
            </div>
        </>
    );
};

export default MajorPatch;
