import { lazy, Suspense, useEffect, useState, type ComponentType } from "react";
import { useLocation } from "react-router";
import { NOTICES } from "../../content/notices";
import { useHydrated } from "../../hooks/useHydrated";
import { closeNotice, currentNotice, isNoticeClosed, latestNotice, newYorkToday, type Notice, type NoticeFormat } from "../../utils/notices";
import NoticeBar from "./NoticeBar";

export interface NoticeProps {
    notice: Notice;
    onClose: () => void;
}

const LOOKS: Record<NoticeFormat, ComponentType<NoticeProps>> = {
    // Its code and pictures load only for the visits that show it.
    popup: lazy(() => import("./NoticeDialog")),
    bar: NoticeBar,
};

const LATEST_BAR = latestNotice(NOTICES, "bar");

/** True once the page has finished loading (only rendered after hydration, so document is there). */
const usePageLoaded = () => {
    const [loaded, setLoaded] = useState(() => document.readyState === "complete");

    useEffect(() => {
        if (loaded) return;

        const onLoad = () => setLoaded(true);
        window.addEventListener("load", onLoad, { once: true });
        return () => window.removeEventListener("load", onLoad);
    }, [loaded]);

    return loaded;
};

/** The current notice of one format, until the visitor closes it. */
const OpenNotice = ({ format }: { format: NoticeFormat }) => {
    const { pathname } = useLocation();
    const [notice, setNotice] = useState(() => currentNotice(NOTICES, format, newYorkToday()));
    const isOnItsPage = pathname === notice?.href;
    const pageLoaded = usePageLoaded();

    // Whoever is already on the page it announces has seen the news.
    useEffect(() => {
        if (notice && isOnItsPage) closeNotice(notice.id);
    }, [notice, isOnItsPage]);

    if (!notice || isOnItsPage || isNoticeClosed(notice.id)) return null;

    // The popup's photos and font would compete with the page's own: they start once it has loaded.
    if (format === "popup" && !pageLoaded) return null;

    const close = () => {
        closeNotice(notice.id);
        setNotice(null);
    };

    const Look = LOOKS[format];

    return (
        <Suspense fallback={null}>
            <Look notice={notice} onClose={close} />
        </Suspense>
    );
};

/** The bar as the prerendered HTML carries it, so it takes its place from the first paint. The date
 *  and the closed ones are only known in the browser: noticeInitScript hides it there. */
const PrerenderedBar = () => {
    const { pathname } = useLocation();

    if (!LATEST_BAR || pathname === LATEST_BAR.href) return null;

    return (
        <div className="in-data-[notice-bar=off]:hidden">
            <NoticeBar notice={LATEST_BAR} onClose={() => {}} />
        </div>
    );
};

/** The site-wide notices, each shown until the visitor closes it, once and for all. */
const GlobalNotices = () => {
    if (!useHydrated()) return <PrerenderedBar />;

    return (
        <>
            <OpenNotice format="bar" />
            <OpenNotice format="popup" />
        </>
    );
};

export default GlobalNotices;
