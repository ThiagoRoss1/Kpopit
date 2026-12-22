import { useSearchParams } from "react-router";
import PageShell from "../../components/PageShell/PageShell";
import { Pill, PressLink } from "../../components/buttons/PressButton";
import PageMeta from "../../components/Seo/PageMeta";
import { cn } from "../../lib/utils";
import { useFeatures } from "../../hooks/useFeatures";
import { useHydrated } from "../../hooks/useHydrated";
import useResetTimer from "../../hooks/useResetTimer";
import { HOW_TO_PLAY } from "../../content/howToPlay";
import { MODE_NAMES, availableModes, parseMode, type HowToMode } from "./howToPlayData";
import { INKIT_INTRO } from "./inkItGuideData";
import ClassicGuide from "./ClassicGuide";
import BlurryGuide from "./BlurryGuide";
import PixelatedGuide from "./PixelatedGuide";
import InkItGuide from "./InkItGuide";
import "./howToPlay.css";

const HowToPlay = () => {
    const hydrated = useHydrated();
    const [params, setParams] = useSearchParams();
    const { features } = useFeatures();
    const modes = availableModes(features.inkit);

    // Prerendered as Classic; ?mode= switches once the page is live (InkIt only while its flag is on).
    const mode: HowToMode = hydrated ? parseMode(params.get("mode"), modes) : "classic";
    const intro = mode === "inkit" ? INKIT_INTRO : HOW_TO_PLAY[mode].intro;
    // A fourth tab (InkIt) needs the compact tabs on wider phones too.
    const hasFourTabs = modes.length > 3;
    const { timeRemaining, formattedTime } = useResetTimer({ day: null });

    const pickMode = (next: HowToMode) =>
        setParams((current) => {
            if (next === "classic") current.delete("mode");
            else current.set("mode", next);
            return current;
        }, { replace: true, preventScrollReset: true });

    return (
        <>
            <PageMeta
                title="How to play KpopIt: Classic, Blurry and Pixelated rules"
                description="How each KpopIt mode works: tile colours and arrows in Classic, the blurred photo in Blurry, the pixelated album cover in Pixelated, and when hints unlock."
                path="/how-to-play"
            />

            <PageShell header={{ title: "How to play", korean: "게임 방법", koreanLength: "long", subtitle: intro }} width="max-w-220">
                <div className="pp-enter [--pp-delay:140ms] flex flex-col items-center gap-4 mt-6 mb-8.5">
                    <div role="tablist" aria-label="Game mode" className={cn("flex justify-center gap-2", hasFourTabs ? "@max-[421px]:gap-1.5" : "@max-[360px]:gap-1.5")}>
                        {modes.map((option) => (
                            <Pill
                                key={option}
                                role="tab"
                                aria-selected={mode === option}
                                active={mode === option}
                                onClick={() => pickMode(option)}
                                className={cn(
                                    "h-11 px-5 font-bold text-[15px]",
                                    hasFourTabs ? "@max-[421px]:px-3.25 @max-[421px]:text-sm" : "@max-[360px]:px-3.25 @max-[360px]:text-sm",
                                )}
                            >
                                {MODE_NAMES[option]}
                            </Pill>
                        ))}
                    </div>

                    <div className="flex flex-col items-center gap-1.25 pt-2.25 px-5.5 pb-2.5 rounded-[20px] border-2 border-dashed border-(--rule) text-center text-(--muted)">
                        <div className="flex items-center gap-2.5 whitespace-nowrap">
                            <span className="font-semibold text-[13px]">{mode === "pixelated" ? "Next album in" : "Next idol in"}</span>
                            <span aria-label="Time left" className="inline-flex font-bold text-[19px] leading-none text-(--text) tabular-nums">
                                {timeRemaining === null ? "--:--:--" : formattedTime}
                            </span>
                        </div>

                        <span className="font-medium text-xs whitespace-nowrap">Midnight at UTC-5 (EST)</span>
                    </div>
                </div>

                <div key={mode} className="flex flex-col gap-6.5">
                    {mode === "classic" && <ClassicGuide />}
                    {mode === "blurry" && <BlurryGuide />}
                    {mode === "pixelated" && <PixelatedGuide />}
                    {mode === "inkit" && <InkItGuide />}

                    <div className="flex flex-wrap items-center justify-center gap-4 mt-3">
                        <span className="font-caveat font-bold text-[28px] text-(--group) -rotate-2">Good luck and have fun!</span>
                        <PressLink to={`/${mode}`} variant="cta" size="lg">{`Play ${MODE_NAMES[mode]}`}</PressLink>
                    </div>
                </div>
            </PageShell>
        </>
    );
};

export default HowToPlay;
