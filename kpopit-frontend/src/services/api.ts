import axios from 'axios';
import type { AddIdolRequest, CompleteGuessTrafficRequest, RestoreSessionResponse, PixelatedGameData, PixelatedGuessPayload, AlbumSearchResult, AlbumsPageItem, AlbumPageData, CalendarDayData, CalendarMode, CalendarTimeline, InkItCalendarDay, InkItDay, InkItGuessResult } from '../interfaces/gameInterfaces';
import type { CollectionAlbumGroup, CollectionListItem } from '../interfaces/albumInterfaces';
import type { MeResponse, UpdateProfilePayload } from '../interfaces/authInterfaces';
import type { BiasGroupData, IdolXpState, PourResult, ProfileHistory, ProfileSettings, ProfileStats, PublicProfile } from '../interfaces/playerInterfaces';
import { decryptToken } from '../utils/tokenEncryption';
import { setAccessToken, getAccessToken, clearAccessToken } from './tokenStore';
import { CLOSED_NOTICES_KEY } from "../utils/notices";
import { safeReload } from '../utils/safeReload';
import { GAME_DAY_CHANGED_EVENT } from '../contexts/game_day_context';
import { isSessionRejected } from '../utils/authErrors';
// Api instance with base URL
const api = axios.create({
    baseURL: import.meta.env.DEV ? '/api' : `${import.meta.env.VITE_API_URL}/api`,
    withCredentials: true,
    timeout: 15000,
});

// Game modes
const MODES: Record<string, number> = {
    "classic": 1,
    "blurry": 2,
    "pixelated": 3,
    "inkit": 4
};

// Response interceptor to handle invalid user token globally
api.interceptors.response.use(
    (response) => response,
    async (error) => {
        const original = error.config;

        const isAuthRoute = original.url?.includes('/auth/login') ||
                            original.url?.includes('/auth/register') ||
                            original.url?.includes('/auth/claim') || 
                            original.url?.includes('/auth/refresh');

        if (error.response?.status === 401 && !original._retry && !isAuthRoute) {
            original._retry = true;
            try {
                const data = await refreshToken();
                setAccessToken(data.access_token);
                original.headers['Authorization'] = `Bearer ${data.access_token}`;
                return api(original);
            } catch (refreshError) {
                // Only a rejected session ends it. A network error, timeout or 5xx on refresh
                // keeps the token and the session: this request fails, the next 401 retries.
                if (isSessionRejected(refreshError)) {
                    const hadToken = !!getAccessToken();
                    clearAccessToken();
                    if (hadToken) safeReload();
                }
            }
        }
        if (error.response?.status === 400) {
            if (error.response?.data?.error === 'Invalid user token') {
                console.warn("Invalid user token detected. Removing from localStorage.");
                const session = localStorage.getItem("kpopit_session");
                const wasAuth = localStorage.getItem("kpopit_was_authenticated");
                const closedNotices = localStorage.getItem(CLOSED_NOTICES_KEY);
                localStorage.clear();
                if (closedNotices) localStorage.setItem(CLOSED_NOTICES_KEY, closedNotices);
                if (session) localStorage.setItem("kpopit_session", session);
                if (wasAuth) localStorage.setItem("kpopit_was_authenticated", wasAuth);

                safeReload();
            }

            else if (error.response?.data?.error === 'Game date mismatch') {
                // The day changed mid-game: the game page swaps to the new day without a reload.
                window.dispatchEvent(new Event(GAME_DAY_CHANGED_EVENT));
            }
        }
        return Promise.reject(error);
    }
);

api.interceptors.request.use(
    (config) => {
        const token = getAccessToken();
        const isRefreshRoute = config.url?.includes('/auth/refresh');

        if (token && !isRefreshRoute) {
            config.headers['Authorization'] = `Bearer ${token}`;
        }

        if (!config.url?.includes('/auth')) {
            const activeMode = localStorage.getItem("kpopit_gamemode") || "classic";

            const modeId = MODES[activeMode] || MODES["classic"];

            config.params = {
                gamemode_id: modeId,
                ...config.params
            };
        }
        return config;
    }, (error) => {
        return Promise.reject(error);
    });

// Routes keyed by the anonymous token take it in this header, never in the URL.
const userTokenHeader = (token: string | null) => (token ? { 'X-User-Token': token } : {});

// Get daily idol game data endpoint
export const getDailyIdol = async () => {
    const encrypted = localStorage.getItem('userToken');
    const token = encrypted ? await decryptToken(encrypted) : null;
    const response = await api.get('/game/classic/daily-idol', {
        headers: token ? { 'Authorization': token } : {}
    });
    return response.data;
};

export const getGuessIdol = async (payload: CompleteGuessTrafficRequest) => {
    const response = await api.post('/game/classic/guess', payload);
    if (import.meta.env.DEV) {
    console.log("Answer received from API /guess:", response.data);
    };
    return response.data;
};

export const getAllIdols = async () => {
    const response = await api.get('/idols-list');
    return response.data;
};

// With the calendar on, yesterday's answer is only sent to players who finished that day, so the
// request identifies the player (a logged-in Bearer token still wins).
const anonymousAuthHeader = async () => {
    const encrypted = localStorage.getItem('userToken');
    const token = encrypted ? await decryptToken(encrypted) : null;
    return token ? { 'Authorization': token } : {};
};

// Export yesterday's idol data
export const getYesterdaysIdol = async () => {
    const response = await api.get('/store-yesterdays-idol', { headers: await anonymousAuthHeader() });
    return response.data;
};

// Export yesterday's album data
export const getYesterdaysAlbum = async () => {
    const response = await api.get('/store-yesterdays-album', { headers: await anonymousAuthHeader() });
    return response.data;
}

export const getResetTimer = async () => {
    const response = await api.get('/reset-timer');
    return response.data;
};

export const getGameModesCount = async (): Promise<{ gamemodes_count: number }> => {
    const response = await api.get('/gamemodes-count');
    return response.data;
};

// Get user token
export const getUserToken = async () => {
    const response = await api.post('/user/init');
    return response.data;
}

export const getUserStats = async (user_token: string, gamemode_id?: number) => {
    const response = await api.get('/stats', {
        params: gamemode_id !== undefined ? { gamemode_id } : undefined,
        headers: userTokenHeader(user_token),
    });
    return response.data;
}

export const addNewIdol = async (idolData: AddIdolRequest) => {
    const response = await api.post('/admin/add-idol', idolData);
    return response.data;
}

export const getDailyUserCount = async () => {
    const response = await api.get('/daily-users-count');
    return response.data;
}

export const getUserPosition = async (user_token: string) => {
    const response = await api.get('/daily-rank', { headers: userTokenHeader(user_token) });
    return response.data;
}

export const addGeneratedCodes = async (user_token: string) => {
    const response = await api.post('/generate-transfer-code', {}, { headers: userTokenHeader(user_token) });
    return response.data;
}

export const redeemTransferCode = async (code: string) => {
    const response = await api.post('/transfer-data', { code });
    return response.data;
}

export const saveGameState = async (gameState: object) => {
    const encrypted = localStorage.getItem("userToken");
    const token = encrypted ? await decryptToken(encrypted) : null;

    return api.post('/game-state', { game_state: gameState }, { headers: userTokenHeader(token) });
}

// Logged in: the interceptor's Bearer token wins. Anonymous: the UUID identifies the player.
export const restoreSession = async (anonymousToken?: string): Promise<RestoreSessionResponse> => {
    const response = await api.get('/game/restore-session', {
        headers: anonymousToken ? { 'Authorization': anonymousToken } : {}
    });
    return response.data;
}

export const getActiveTransferCode = async (user_token: string) => {
    const response = await api.get('/get-active-transfer-code', { headers: userTokenHeader(user_token) });
    return response.data;
}

// Blurry game APIs
export const getBlurryDailyIdol = async () => {
    const encrypted = localStorage.getItem('userToken');
    const token = encrypted ? await decryptToken(encrypted) : null;
    const response = await api.get('/game/blurry/daily-idol', {
        headers: token ? { 'Authorization': token } : {}
    });
    return response.data;
}

export const getBlurryGuessIdol = async (payload: CompleteGuessTrafficRequest) => {
    const response = await api.post('/game/blurry/guess', payload);
    if (import.meta.env.DEV) {
        console.log("Answer received from API /blurry/guess:", response.data);
    };
    return response.data;
}

export const getPixelatedDailyAlbum = async (): Promise<PixelatedGameData> => {
    const encrypted = localStorage.getItem('userToken');
    const token = encrypted ? await decryptToken(encrypted) : null;
    const response = await api.get('/game/pixelated/daily-album', {
        headers: token ? { 'Authorization': token } : {}
    });
    return response.data;
}

export const getPixelatedGuessAlbum = async (payload: PixelatedGuessPayload) => {
    const response = await api.post('/game/pixelated/guess', payload);
    if (import.meta.env.DEV) {
        console.log("Answer received from API /pixelated/guess:", response.data);
    };
    return response.data;
}

// InkIt game APIs. The day carries the caller's own game, so every call identifies the player.
const inkitHeaders = async (): Promise<Record<string, string>> => {
    const encrypted = localStorage.getItem('userToken');
    const token = encrypted ? await decryptToken(encrypted) : null;
    return token && !getAccessToken() ? { 'Authorization': token } : {};
};

export const getInkItDaily = async (): Promise<InkItDay> => {
    const response = await api.get('/game/inkit/daily', { headers: await inkitHeaders() });
    return response.data;
};

export const getInkItCalendarDay = async (date: string): Promise<InkItCalendarDay> => {
    const response = await api.get(`/calendar/inkit/${date}`, { headers: await inkitHeaders() });
    return response.data;
};

/** One guess with the drawing it was made with; `date` plays a past calendar day. */
export const postInkItGuess = async (
    guessedIdolId: number, gameDate: string, draft: string | null, calendarDate: string | null,
): Promise<InkItGuessResult> => {
    const body = { guessed_idol_id: guessedIdolId, game_date: gameDate, ...(draft ? { draft } : {}) };
    const url = calendarDate ? `/calendar/inkit/${calendarDate}/guess` : '/game/inkit/guess';
    const response = await api.post(url, body, { headers: await inkitHeaders() });
    return response.data;
};

export const postInkItHint = async (gameDate: string): Promise<{ hint_ink_guess: number }> => {
    const response = await api.post('/game/inkit/hint', { game_date: gameDate }, { headers: await inkitHeaders() });
    return response.data;
};

/** Emergency only: the photo path of the caller's game on `gameDate`, when a layer can't be loaded. */
export const postInkItFallbackPhoto = async (gameDate: string): Promise<{ photo: string; version: string }> => {
    const response = await api.post('/game/inkit/fallback-photo', { date: gameDate }, { headers: await inkitHeaders() });
    return response.data;
};

/** Development only (null in production builds): a stored InkIt file's bytes through the API, since
 *  the hashed copies only exist in the bucket once uploaded. */
export const inkitDevFileUrl = import.meta.env.DEV
    ? (path: string) => `${api.defaults.baseURL}/game/inkit/dev/file?path=${encodeURIComponent(path)}`
    : null;

const collectionAuthHeaders = async () => {
    const encrypted = localStorage.getItem('userToken');
    const token = encrypted ? await decryptToken(encrypted) : null;
    return token && !getAccessToken() ? { 'Authorization': token } : {};
};

export const getCollectionsList = async (): Promise<CollectionListItem[]> => {
    const response = await api.get('/collections/list', { headers: await collectionAuthHeaders() });
    return response.data;
};

export const getCollectionAlbum = async (collectionId: number = 1): Promise<CollectionAlbumGroup[]> => {
    const response = await api.get(`/collections/album/${collectionId}`, { headers: await collectionAuthHeaders() });
    return response.data;
};

export const getAllAlbums = async (): Promise<AlbumSearchResult[]> => {
    const response = await api.get('/game/pixelated/albums-list');
    return response.data;
}

// Get user session analytics data
export const getUserAnalytics = async () => {
    const trafficData = {
        utm_source: new URLSearchParams(window.location.search).get('utm_source') || 'organic',
        referrer: document.referrer || 'direct'
    };

    const response = await api.post('/analytics', trafficData);
    return response.data;
}

// Get minimum idol data for idol page
export const getIdolsPage = async () => {
    const response = await api.get('/idols-page');
    return response.data;
}

// Every group with its photo and idol ids, for the bias picker
export const getBiasGroups = async (): Promise<BiasGroupData[]> => {
    const response = await api.get('/idols-page/groups');
    return response.data;
}

// Optional features that are on (calendar, Idol XP, public profile, collection)
export const getFeatures = async (): Promise<unknown> => {
    const response = await api.get('/features');
    return response.data;
}

// Every published album, for /albums
export const getAlbumsPage = async (): Promise<AlbumsPageItem[]> => {
    const response = await api.get('/albums-page');
    return response.data;
}

// One album with its artist facts and the artist's other albums
export const getAlbumInfo = async (albumId: number): Promise<AlbumPageData> => {
    const response = await api.get(`/albums-page/${albumId}`);
    return response.data;
}

// The calendar answers for the player's own token (anonymous players included), like the daily routes.
const playerHeaders = async (): Promise<Record<string, string>> => {
    const encrypted = localStorage.getItem('userToken');
    const token = encrypted ? await decryptToken(encrypted) : null;
    return token ? { 'Authorization': token } : {};
};

export const getCalendarTimeline = async (): Promise<CalendarTimeline> => {
    const response = await api.get('/calendar/timeline', { headers: await playerHeaders() });
    return response.data;
};

export const getCalendarDay = async (mode: CalendarMode, date: string): Promise<CalendarDayData> => {
    const response = await api.get(`/calendar/${mode}/${date}`, { headers: await playerHeaders() });
    return response.data;
};

export const postCalendarGuess = async (mode: CalendarMode, date: string, guessedId: number) => {
    const body = mode === "pixelated" ? { guessed_album_id: guessedId } : { guessed_idol_id: guessedId };
    const response = await api.post(`/calendar/${mode}/${date}/guess`, body, { headers: await playerHeaders() });
    return response.data;
};

// Get entire idol data for a specific idol
export const getIdolInfo = async (idol_id: number) => {
    const response = await api.get(`/idols-page/${idol_id}`);
    return response.data;
}

// Register user account
export const registerUser = async (username: string, email: string | undefined, password: string) => {
    const response = await api.post('/auth/register', {
        username,
        email,
        password
    });
    return response.data;
}

export const claimUser = async (token: string, username: string, email: string | undefined, password: string) => {
    const response = await api.post('/auth/claim', {
        username,
        email,
        password
    },
        { headers: { 'Authorization': token} }
    );
    return response.data;
}

export const checkUsernameAvailability = async (username: string, signal?: AbortSignal): Promise<{ available: boolean }> => {
    const response = await api.get(`/auth/check-username/${encodeURIComponent(username)}`, { signal });
    return response.data;
}

export const loginUser = async (identifier: string, password: string, rememberMe: boolean) => {
    const response = await api.post('/auth/login', {
        identifier,
        password,
        remember_me: rememberMe
    });
    return response.data;
}

export const authError = (error: unknown): error is { response: { data: { error: string } } } => {
    return (
        typeof error === 'object' &&
        error !== null &&
        'response' in error &&
        typeof (error as { response: { data: { error: string } } }).response?.data?.error === "string"
    );
}

export const logoutUser = async () => {
    const response = await api.post('/auth/logout');
    return response.data;
}

const REFRESH_GRACE_MS = 5000;
let inFlightRefresh: Promise<{ access_token: string }> | null = null;
let lastSuccessfulRefreshAt = 0;

export const refreshToken = async (): Promise<{ access_token: string }> => {
    if (inFlightRefresh) return inFlightRefresh;

    if (Date.now() - lastSuccessfulRefreshAt < REFRESH_GRACE_MS) {
        const token = getAccessToken();
        if (token) return { access_token: token };
    }

    inFlightRefresh = (async () => {
        try {
            const response = await api.post('/auth/refresh', {}, { withCredentials: true });
            lastSuccessfulRefreshAt = Date.now();
            return response.data;
        } finally {
            inFlightRefresh = null;
        }
    })();

    return inFlightRefresh;
};

export const getMe = async (): Promise<MeResponse> => {
    const response = await api.get('/auth/me');
    return response.data;
}

export const forgotPassword = async (email: string) => {
    const response = await api.post('/auth/email/forgot-password', { email });
    return response.data;
}

export const resetPassword = async (token: string, password: string) => {
    const response = await api.post('/auth/email/reset-password', { token, password });
    return response.data;
}

export const sendVerificationEmail = async () => {
    const response = await api.post('/auth/email/send-verification-email');
    return response.data;
}

export const verifyEmail = async (token: string) => {
    const response = await api.post('/auth/email/verify-email', { token });
    return response.data;
}

export const updateProfile = async (payload: UpdateProfilePayload) => {
    const response = await api.patch('/user/profile', payload);
    return response.data;
}

export const uploadAvatarFile = async (blob: Blob) => {
    const formData = new FormData();
    formData.append('avatar', blob, 'avatar.png');
    if (import.meta.env.DEV) {
        console.log('[uploadAvatarFile] blob size:', blob.size, 'type:', blob.type);
        console.log('[uploadAvatarFile] formData avatar:', formData.get('avatar'));
    }
    const response = await api.post('/user/avatar', formData);
    return response.data;
}

export const setAvatarFromIdol = async (avatar_url: string) => {
    const response = await api.patch('/user/avatar', { avatar_url });
    return response.data;
}

export const changePassword = async (current_password: string, new_password: string, confirm_password: string) => {
    const response = await api.patch('/user/change-password', {
        current_password,
        new_password,
        confirm_password,
    });
    return response.data;
}

export const requestEmailChange = async (new_email: string, current_password: string) => {
    const response = await api.patch('/auth/email/request-email-change', { new_email, current_password });
    return response.data;
}

export const confirmEmailChange = async (token: string) => {
    const response = await api.post('/auth/email/confirm-email-change', { token });
    return response.data;
}

export const revertEmailChange = async (token: string) => {
    const response = await api.post('/auth/email/revert-email-change', { token });
    return response.data;
}
// The viewer's anonymous token rides along so the profile can tell which days they finished
// (anti-spoiler); a signed-in viewer is known from the JWT instead.
const viewerHeaders = async () => {
    const encrypted = localStorage.getItem('userToken');
    const token = encrypted ? await decryptToken(encrypted).catch(() => null) : null;
    return userTokenHeader(token);
};

export const getPublicProfile = async (username: string): Promise<PublicProfile> => {
    const response = await api.get(`/profile/${encodeURIComponent(username)}`, { headers: await viewerHeaders() });
    return response.data;
};

export const getProfileStats = async (username: string): Promise<ProfileStats> => {
    const response = await api.get(`/profile/${encodeURIComponent(username)}/stats`, { headers: await viewerHeaders() });
    return response.data;
};

export const getProfileHistory = async (username: string, mode: CalendarMode | null, offset: number): Promise<ProfileHistory> => {
    const response = await api.get(`/profile/${encodeURIComponent(username)}/history`, {
        headers: await viewerHeaders(),
        params: { offset, ...(mode ? { mode } : {}) },
    });
    return response.data;
};

export const getProfileSettings = async (): Promise<ProfileSettings> => {
    const response = await api.get('/user/profile/settings');
    return response.data;
};

export const updateProfileSettings = async (settings: Partial<ProfileSettings>): Promise<ProfileSettings> => {
    const response = await api.patch('/user/profile/settings', settings);
    return response.data;
};

export const requestAccountDeletion = async (current_password: string): Promise<{ deletion_scheduled_for: string }> => {
    const response = await api.post('/user/delete-account', { current_password });
    return response.data;
};

/** Accounts read their XP through the JWT; guests send their game token and only get the potion. */
export const getIdolXpState = async (asGuest: boolean): Promise<IdolXpState | Pick<IdolXpState, "potion">> => {
    const response = await api.get('/idol-xp/state', asGuest ? { headers: await playerHeaders() } : {});
    return response.data;
};

export const selectXpIdol = async (idol_id: number) => {
    const response = await api.post('/idol-xp/select', { idol_id });
    return response.data;
};

export const pourPotion = async (idol_id: number): Promise<PourResult> => {
    const response = await api.post('/idol-xp/pour', { idol_id });
    return response.data;
};
