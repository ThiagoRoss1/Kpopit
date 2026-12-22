import { useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import { authError } from "../services/api";
import { useAuth } from "./useAuth";
import { useEmailLinkToken } from "./useEmailLinkToken";

export type EmailLinkStatus = "loading" | "success" | "error";

type Messages = { missing: string; failed: string };

// The pages behind email links (verify, confirm change, revert) spend their one-time token once.
// React Query shares the request between StrictMode's two mounts and never repeats it.
export function useEmailLinkAction<T>(name: string, action: (token: string) => Promise<T>, messages: Messages) {
    const { isAuthenticated, refreshAuth } = useAuth();
    const { token, clear } = useEmailLinkToken(name);

    const query = useQuery({
        queryKey: ["emailLink", name, token],
        queryFn: async () => {
            const data = await action(token as string);
            if (isAuthenticated) await refreshAuth();
            return data ?? null;
        },
        enabled: !!token,
        retry: false,
        staleTime: Infinity,
        gcTime: Infinity,
        refetchOnMount: false,
        refetchOnWindowFocus: false,
        refetchOnReconnect: false,
    });

    // Spent (or refused) once: a reload after this shows the missing-link state, not a second try.
    const settled = query.isSuccess || query.isError;
    useEffect(() => {
        if (settled) clear();
    }, [settled, clear]);

    const status: EmailLinkStatus = !token ? "error" : query.isPending ? "loading" : query.isError ? "error" : "success";
    const errorMessage = !token
        ? messages.missing
        : query.isError
            ? (authError(query.error) ? query.error.response.data.error : messages.failed)
            : null;

    return { status, errorMessage, data: query.data };
}
