import type { ReactNode } from "react";
import { spriteUrl } from "../../features/inkit/sprites.ts";
import { cn } from "../../lib/utils";
import { GuideCard, Heading } from "./HowToPlayParts";
import InkItReplay from "./InkItReplay";
import {
    BOOST_START, EXACT_NUMBERS, QUICK_TIPS, boostLabel, hintCards, howToSteps, inkBars, inkFacts, spendCards, spendIntro, toolCards,
} from "./inkItGuideData.ts";
import pencilLayerUrl from "../../assets/imgs/how-to-play/inkit-demo-pencil.webp";
import penLayerUrl from "../../assets/imgs/how-to-play/inkit-demo-pen.webp";
import photoUrl from "../../assets/imgs/how-to-play/inkit-demo-photo.webp";

const LAYER_PREVIEW = { pencil: pencilLayerUrl, pen: penLayerUrl, paint: photoUrl };

const INNER_CARD = "rounded-[18px] border-2 border-(--ink) bg-(--chip) shadow-[2px_3px_0_var(--ctl-off),var(--in)]";

const BLACK_BADGE = "rounded-full bg-[#1A1418] font-bold text-[11px] text-white shadow-[2px_2px_0_#FF3399]";

const FACT_LOOKS = ["bg-(--chip) text-(--chip-ink)", "bg-[#FFE3F1] text-[#1A1418]", "bg-[#FF8AC4] text-[#1A1418]"];

/** A card's heading with its one-line introduction under it. */
const CardHead = ({ number, title, children }: { number: number; title: string; children: ReactNode }) => {
    return (
        <div className="flex flex-col gap-2">
            <Heading number={number}>{title}</Heading>
            <span className="text-[15px] leading-normal text-pretty">{children}</span>
        </div>
    );
};

// The InkIt cards share the other tabs' card, with InkIt's own breakpoint for the padding (640px).
const CARD_PADDING = "@max-[641px]:p-4.5";

const InkItGuide = () => {
    const exact = EXACT_NUMBERS;
    const bars = inkBars(exact);

    return (
        <>
            <GuideCard index={0} className={cn("gap-5.5", CARD_PADDING)}>
                <Heading number={1}>HOW TO PLAY</Heading>

                <div className="grid grid-cols-[330px_minmax(0,1fr)] @max-[641px]:grid-cols-1 items-center gap-9">
                    <InkItReplay exact={exact} />

                    {/* Centred against the sheet: the column is at least the sheet's height. */}
                    <ol className="flex flex-col justify-center gap-4 self-start min-h-82.5 @max-[641px]:min-h-0 m-0 p-0 list-none">
                        {howToSteps(exact).map((step, index) => (
                            <li key={step.lead} className="flex items-start gap-3">
                                <span aria-hidden className="grid place-items-center flex-none size-6.5 rounded-full bg-(--chip-hover) font-bold text-[13px] text-(--group)">
                                    {index + 1}
                                </span>
                                <span className="pt-0.75 text-[15px] leading-[1.55] text-pretty"><b>{step.lead}</b> {step.text}</span>
                            </li>
                        ))}
                    </ol>
                </div>
            </GuideCard>

            <GuideCard index={1} className={CARD_PADDING}>
                <CardHead number={2} title="TOOLS">
                    Each tool reveals a different layer of the photo. Where you use a newer tool, it replaces the older ones.
                </CardHead>

                <div className="grid grid-cols-3 @max-[641px]:grid-cols-1 gap-3.5">
                    {toolCards(exact).map((card) => (
                        <div key={card.tool} className={cn("flex flex-col gap-3 pt-2.5 px-2.5 pb-4", INNER_CARD)}>
                            <div className="relative aspect-4/3 overflow-hidden rounded-xl border-2 border-[#1A1418] bg-[#FFFDFA]">
                                <img
                                    draggable={false}
                                    src={LAYER_PREVIEW[card.tool]}
                                    alt={`The ${card.name} layer of the demo photo`}
                                    className="block size-full object-cover object-[50%_30%]"
                                />

                                <span
                                    className={cn(
                                        "absolute bottom-2 left-2 grid place-items-center size-11.5 rounded-[13px]",
                                        "border-2 border-[#1A1418] bg-[#FFE3F1] shadow-[0_3px_0_0_#FF8AC4,0_3px_0_2px_#1A1418]",
                                        card.tilt,
                                    )}
                                >
                                    <img draggable={false} src={spriteUrl(card.tool)} alt="" className="size-8 [image-rendering:pixelated]" />
                                </span>
                            </div>

                            <div className="flex items-center justify-between gap-2 px-1.5">
                                <span className="font-bold text-[17px] leading-none">{card.name}</span>
                                <span className={cn("px-2 py-0.75", BLACK_BADGE)}>{card.unlock}</span>
                            </div>

                            <span className="px-1.5 text-sm leading-normal text-(--muted) text-pretty">{card.reveal}</span>

                            <div className="flex items-center gap-2.5 mx-1.5 pt-2.5 border-t-2 border-dashed border-(--rule)">
                                <span aria-hidden className="flex-none rounded-full bg-(--chip-ink) opacity-85" style={{ width: card.dotSize, height: card.dotSize }} />
                                <span className="font-semibold text-[13px]">{card.brush}</span>
                                <span className="ml-auto font-bold text-[13px] text-(--group)">{card.cost}</span>
                            </div>
                        </div>
                    ))}
                </div>
            </GuideCard>

            <GuideCard index={2} className={CARD_PADDING}>
                <CardHead number={3} title="INK">
                    All three tools share one ink tank. It refills at the start of every round and grows as the rounds go on.
                </CardHead>

                <div className="grid grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)] @max-[641px]:grid-cols-1 items-end gap-6.5">
                    <div className="flex flex-col gap-2">
                        <div className="relative flex items-end gap-2 h-54 pt-11 @max-[641px]:h-42.5 @max-[641px]:pt-2.5">
                            <span
                                aria-hidden
                                style={{ left: `${(BOOST_START * 100).toFixed(2)}%` }}
                                className="absolute top-0 right-0 flex flex-col items-center gap-1 @max-[641px]:hidden"
                            >
                                <span className="px-2.25 py-1 rounded-full border-2 border-[#1A1418] bg-[#FF3399] shadow-[2px_2px_0_#1A1418] font-bold text-[11px] leading-none text-[#1A1418] whitespace-nowrap -rotate-3">
                                    {boostLabel(exact)}
                                </span>
                                <span className="self-stretch h-2 mx-1.5 rounded-t-md border-2 border-b-0 border-(--ink)" />
                            </span>

                            {bars.map((bar) => (
                                <div key={bar.key} className="flex flex-1 flex-col items-center gap-1.25 min-w-0">
                                    <span className={cn("font-bold text-[10px] text-(--muted) whitespace-nowrap", !bar.value && "opacity-0", !bar.keepsNumber && "@max-[641px]:hidden")}>
                                        {bar.value || "0"}
                                    </span>
                                    <span
                                        style={{ height: bar.height }}
                                        className={cn(
                                            "w-full rounded-[7px_7px_3px_3px] border-2 border-(--ink)",
                                            bar.isCap ? "border-dashed bg-[repeating-linear-gradient(45deg,#FF3399_0_6px,#FF8AC4_6px_12px)]" : bar.boosted ? "bg-[#FF3399]" : "bg-[#FF8AC4]",
                                        )}
                                    />
                                    <span className="font-bold text-[11px]">{bar.label}</span>
                                </div>
                            ))}
                        </div>

                        <span className="font-semibold text-[11px] tracking-[.08em] text-(--muted)">ROUND</span>
                    </div>

                    <div className="flex flex-col gap-2.5">
                        {inkFacts(exact).map((fact, index) => (
                            <div key={fact.title} className={cn("flex items-center gap-3 py-3 px-3.5 rounded-2xl border-2 border-(--ink) shadow-[2px_3px_0_var(--ctl-off)]", FACT_LOOKS[index])}>
                                <span className="flex-none min-w-16 py-1.75 px-2 rounded-[10px] border-2 border-[#1A1418] bg-[#FFFDFA] font-bold text-[15px] leading-none text-center text-[#1A1418] -rotate-3">
                                    {fact.big}
                                </span>

                                <div className="flex flex-col gap-0.5 min-w-0">
                                    <span className="font-bold text-[14.5px] leading-tight">{fact.title}</span>
                                    <span className="text-[13px] leading-[1.45] opacity-85 text-pretty">{fact.text}</span>
                                </div>
                            </div>
                        ))}
                    </div>
                </div>
            </GuideCard>

            <GuideCard index={3} className={CARD_PADDING}>
                <CardHead number={4} title="HOW INK IS SPENT">{spendIntro(exact)}</CardHead>

                <div className="grid grid-cols-2 @max-[641px]:grid-cols-1 gap-3.5">
                    {spendCards(exact).map((card) => (
                        <div key={card.title} className={cn("flex flex-col gap-1.5 p-4", INNER_CARD)}>
                            <span className="flex items-center gap-2">
                                <span aria-hidden className={cn("size-2.5 rounded-full border-2 border-[#1A1418]", card.dot)} />
                                <span className="font-bold text-[15.5px]">{card.title}</span>
                            </span>
                            <span className="text-[13.5px] leading-[1.55] text-(--muted) text-pretty">{card.text}</span>
                        </div>
                    ))}
                </div>

                <div className="flex flex-wrap items-center gap-x-2.5 gap-y-2 py-3.5 px-4 rounded-2xl border-2 border-dashed border-(--rule)">
                    <span className="mr-1 font-caveat font-bold text-2xl leading-none text-(--group) -rotate-2">Quick tips:</span>
                    {QUICK_TIPS.map((tip) => (
                        <span key={tip} className="px-2.75 py-1.5 rounded-full border-2 border-[#1A1418] bg-[#FFE3F1] font-semibold text-[13px] leading-[1.2] text-[#1A1418]">
                            {tip}
                        </span>
                    ))}
                </div>
            </GuideCard>

            <GuideCard index={4} className={cn("gap-4", CARD_PADDING)}>
                <CardHead number={5} title="HINTS">Two hints unlock as the rounds go on.</CardHead>

                <div className="grid grid-cols-[repeat(auto-fit,minmax(240px,1fr))] gap-3.5">
                    {hintCards(exact).map((hint) => (
                        <div key={hint.title} className={cn("flex flex-col gap-2 p-4", INNER_CARD)}>
                            <div className="flex items-center justify-between gap-2.5">
                                <span className="font-bold text-base">{hint.title}</span>
                                <span className={cn("px-2.25 py-1 rotate-5", BLACK_BADGE)}>{hint.when}</span>
                            </div>
                            <span className="text-sm leading-[1.55] text-(--muted) text-pretty">{hint.text}</span>
                        </div>
                    ))}
                </div>
            </GuideCard>
        </>
    );
};

export default InkItGuide;
