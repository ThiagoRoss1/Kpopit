import { Fragment, useCallback, useEffect, useMemo, useState, type ReactNode } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { GAME_DAY_CHANGED_EVENT, GameDayContext } from "../contexts/game_day_context";
import { useResetTimer } from "../hooks/useResetTimer";

// The day a game page last switched to. Pages key their daily cache by it, so a page opened again
// after leaving must start from it: a fresh null read the cache entry from before the switch.
let lastDay: string | null = null;

// Keys the mode page by its game day: a new day remounts it instead of reloading the document.
export default function GameDayProvider({ children }: { children: ReactNode }) {
    const [day, setDay] = useState<string | null>(() => lastDay);
    // Another mode may have moved the day already: the count still remounts a page that just cleared its storage.
    const [resets, setResets] = useState(0);
    const queryClient = useQueryClient();

    const onNewDay = useCallback((serverDate: string) => {
        lastDay = serverDate;
        setDay(serverDate);
        setResets((count) => count + 1);
    }, []);
    // Refetching the page's data is enough: a new server_date sends the page through onNewDay.
    const refreshDay = useCallback(() => {
        void queryClient.invalidateQueries();
    }, [queryClient]);

    // Midnight, kept running for as long as a game page is open (not only while a card shows it).
    useResetTimer({ day, onZero: refreshDay });

    useEffect(() => {
        window.addEventListener(GAME_DAY_CHANGED_EVENT, refreshDay);
        return () => window.removeEventListener(GAME_DAY_CHANGED_EVENT, refreshDay);
    }, [refreshDay]);

    const value = useMemo(() => ({ day, onNewDay, refreshDay }), [day, onNewDay, refreshDay]);

    return (
        <GameDayContext.Provider value={value}>
            <Fragment key={`${day ?? "first"}#${resets}`}>{children}</Fragment>
        </GameDayContext.Provider>
    );
}
