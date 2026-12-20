import { Mail } from "lucide-react";
import BrandIcon from "../../components/BrandIcon/BrandIcon";
import PuffTitle from "../../components/PageShell/PuffTitle";
import { PressAnchor } from "../../components/buttons/PressButton";
import { CHANNELS } from "../../data/contact";
import { cn } from "../../lib/utils";

/** Replaces the whole site while VITE_MAINTENANCE_MODE is on. It renders outside the app's
 *  providers (app/root.tsx), so it must not use the router, the session or the API. */
const MaintenancePage = () => {
    return (
        <main
            className={cn(
                "relative isolate min-h-dvh flex flex-col items-center justify-center gap-5 px-5 py-10",
                "bg-(--ground) text-(--text) text-center",
            )}
        >
            {/* One page for every address: no canonical URL, so plain tags instead of PageMeta. */}
            <title>KpopIt · Back soon</title>
            <meta name="description" content="KpopIt is down for an update and will be back soon." />
            <meta name="robots" content="noindex" />

            <div aria-hidden className="absolute inset-0 -z-10 pointer-events-none bg-[radial-gradient(circle,var(--dot)_1.4px,transparent_1.8px)] bg-size-[19px_19px]" />

            <img
                src="/kpopit-icon-svg.svg"
                alt="KpopIt"
                width={112}
                height={112}
                draggable={false}
                className="pp-enter size-28 -rotate-4"
            />

            <PuffTitle className="pp-enter [--pp-delay:60ms] text-[52px] max-[580px]:text-[36px] max-[380px]:text-[31px]">We'll be right back</PuffTitle>

            <p className="pp-enter [--pp-delay:120ms] m-0 max-w-110 font-medium text-base/relaxed text-balance text-(--muted)">
                KpopIt is getting its biggest update yet. Your stats and streaks are safe.
            </p>

            <nav aria-label="Contact" className="pp-enter [--pp-delay:180ms] flex flex-wrap justify-center gap-3 mt-2">
                <PressAnchor href={CHANNELS.x.href} variant="chip">
                    <BrandIcon name="x" className="size-4 [&_path]:fill-current" />
                    {CHANNELS.x.label}
                </PressAnchor>

                <PressAnchor href={CHANNELS.discord.href} variant="chip">
                    <BrandIcon name="discord" className="size-4.5 [&_path]:fill-current" />
                    {CHANNELS.discord.label}
                </PressAnchor>

                <PressAnchor href={CHANNELS.email.href} target="_self" variant="chip">
                    <Mail aria-hidden className="size-4" strokeWidth={2.6} />
                    {CHANNELS.email.label}
                </PressAnchor>
            </nav>
        </main>
    );
};

export default MaintenancePage;
