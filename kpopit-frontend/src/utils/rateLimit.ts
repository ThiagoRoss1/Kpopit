import { isAxiosError } from "axios";

export const RATE_LIMIT_MESSAGE = "Whoa, that's fast! Wait a few seconds and try again.";

/** True when the API refused the request for going over its rate limit (429). */
export const isRateLimited = (error: unknown): boolean => isAxiosError(error) && error.response?.status === 429;
