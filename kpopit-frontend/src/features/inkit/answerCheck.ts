import type { InkItAnswerCheck } from "../../interfaces/gameInterfaces.ts";

/** Whether `idolId` is the day's answer, from the payload's salted hash (inkit_service.py
 *  answer_check). It only speeds up what the player sees: the server decides every guess.
 *  Null when it can't tell here (no check sent, or no Web Crypto on a plain http address). */
export const isAnswer = async (check: InkItAnswerCheck | null | undefined, idolId: number): Promise<boolean | null> => {
    if (!check || !globalThis.crypto?.subtle) return null;

    const bytes = new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(`${check.salt}:${idolId}`)));
    const hash = Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");

    return hash === check.hash;
};
