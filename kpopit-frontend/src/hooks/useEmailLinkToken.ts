import { useCallback, useEffect, useState } from "react";
import { useSearchParams } from "react-router";

const STORAGE_PREFIX = "kpopit_email_link_";

const readStored = (key: string): string | null => {
    try {
        return sessionStorage.getItem(key);
    } catch {
        return null;
    }
};

/**
 * The one-time token of an email-link page. It leaves the address bar right after it is read (so it
 * can't reach another site through the Referer or the history) and stays in this tab's
 * sessionStorage, so a reload before the token is used still works; `clear` drops it once used.
 */
export const useEmailLinkToken = (name: string) => {
    const key = STORAGE_PREFIX + name;
    const [searchParams, setSearchParams] = useSearchParams();
    const fromUrl = searchParams.get("token");
    const [token] = useState(() => fromUrl ?? readStored(key));

    useEffect(() => {
        if (!fromUrl) return;
        try {
            sessionStorage.setItem(key, fromUrl);
        } catch {
            // Storage blocked: the token still lives in memory until the page closes.
        }
        setSearchParams((params) => {
            params.delete("token");
            return params;
        }, { replace: true });
    }, [fromUrl, key, setSearchParams]);

    const clear = useCallback(() => {
        try {
            sessionStorage.removeItem(key);
        } catch {
            // Nothing stored.
        }
    }, [key]);

    return { token, clear };
};
