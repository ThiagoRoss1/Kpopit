import { lazy, Suspense, useEffect, useState } from "react";
import { useLocation } from "react-router";
import { NOTICES } from "../../content/notices";
import { useHydrated } from "../../hooks/useHydrated";
import { closeNotice, currentNotice, isNoticeClosed, newYorkToday } from "../../utils/notices";

// Its code and pictures load only for the visits that show it.
const NoticeDialog = lazy(() => import("./NoticeDialog"));

const OpenNotice = () => {
    const { pathname } = useLocation();
    const [notice, setNotice] = useState(() => currentNotice(NOTICES, newYorkToday()));
    const isOnItsPage = pathname === notice?.href;

    // Whoever is already on the page it announces has seen the news.
    useEffect(() => {
        if (notice && isOnItsPage) closeNotice(notice.id);
    }, [notice, isOnItsPage]);

    if (!notice || isOnItsPage || isNoticeClosed(notice.id)) return null;

    const close = () => {
        closeNotice(notice.id);
        setNotice(null);
    };

    return (
        <Suspense fallback={null}>
            <NoticeDialog notice={notice} onClose={close} />
        </Suspense>
    );
};

/** The site-wide notice, once per visitor. Which one was closed is in the browser, so it waits for hydration. */
const GlobalNotices = () => (useHydrated() ? <OpenNotice /> : null);

export default GlobalNotices;
