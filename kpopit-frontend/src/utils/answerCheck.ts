import type { AnswerCheck } from "../interfaces/gameInterfaces.ts";

/** Whether `guessId` is the day's answer, from the payload's salted hash (inkit_service.py
 *  answer_check). It only speeds up what the player sees: the server decides every guess.
 *  Null when it can't tell here (no check sent, or no Web Crypto on a plain http address). */
export const isAnswer = async (check: AnswerCheck | null | undefined, guessId: number): Promise<boolean | null> => {
    if (typeof check?.salt !== "string" || !/^[a-f0-9]{32}$/.test(check.salt)
        || typeof check.hash !== "string" || !/^[a-f0-9]{64}$/.test(check.hash)) return null;

    try {
        if (!globalThis.crypto?.subtle) return null;

        const bytes = new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(`${check.salt}:${guessId}`)));
        const hash = Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");

        return hash === check.hash;
    } catch {
        // A rejected digest must never prevent the server from receiving the guess.
        return null;
    }
};
