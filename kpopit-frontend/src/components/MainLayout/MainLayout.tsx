import { useEffect, useRef } from "react";
import { Outlet, useMatches } from "react-router";
import NavBar from "../NavBar/NavBar";
import Footer from "../Footer/Footer";
import { getUserAnalytics } from "../../services/api";
import GlobalNotices from "../GlobalNotices/GlobalNotices";
import { useFeatures } from "../../hooks/useFeatures";
import type { Features } from "../../utils/features";

const MainLayout = () => {
    const trackingStarted = useRef(false);

    useEffect(() => {
        if (trackingStarted.current || sessionStorage.getItem("kpopit_analytics_tracked")) return;
        trackingStarted.current = true;

        void getUserAnalytics()
            .then(() => {
                sessionStorage.setItem("kpopit_analytics_tracked", "true");
            })
            .catch(() => {
                // Navigation can interrupt this request. Leave the tab unmarked for the next load.
                trackingStarted.current = false;
            });
    }, []);

    // Puff Pop pages (route handle { puff: true }, or a feature flag's name for pages that are
    // Puff Pop only while it is on) paint their own ground and follow the saved theme; the older
    // pages keep their dark look with the navbar forced to night.
    const { features } = useFeatures();
    const matches = useMatches();
    const puff = matches.some((match) => {
        const flag = (match.handle as { puff?: boolean | keyof Features } | undefined)?.puff;
        return flag === true || (typeof flag === "string" && features[flag]);
    });
    // An old page with a light look (Pixelated) keeps the navbar in Day until it is redesigned.
    const navTheme = matches.map((match) => (match.handle as { navTheme?: "day" } | undefined)?.navTheme).find(Boolean);
    // A mode with its own ground pattern (InkIt's hatch) carries it under the footer too.
    const hatched = matches.some((match) => (match.handle as { ground?: "hatch" } | undefined)?.ground === "hatch");

    return (
        // The page ground (and its dots, or a mode's hatch) is painted once here, so it runs under the navbar and the
        // footer too; pages draw on top of it instead of painting their own.
        <div className={`relative isolate min-h-screen flex flex-col text-foreground selection:bg-pink-800 ${puff ? "bg-(--ground) transition-colors duration-300" : "bg-transparent"}`}>
            {puff && !hatched && <div aria-hidden className="absolute inset-0 -z-10 pointer-events-none bg-[radial-gradient(circle,var(--dot)_1.4px,transparent_1.8px)] bg-size-[19px_19px]" />}
            {puff && hatched && <div aria-hidden className="absolute inset-0 -z-10 pointer-events-none bg-[repeating-linear-gradient(-45deg,var(--hatch)_0_1.2px,transparent_1.2px_8px)]" />}
            <NavBar forceTheme={puff ? undefined : navTheme ?? "night"} />
            
            {import.meta.env.VITE_GLOBAL_NOTICE === "true" && <GlobalNotices />}

            <main className={puff ? "flex-1 w-full flex flex-col" : "flex-1 w-full px-2 sm:px-4 lg:px-4"}>
                <Outlet />
            </main>

            <Footer />
        </div>
    )
}

export default MainLayout;