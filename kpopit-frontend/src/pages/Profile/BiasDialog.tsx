import { useEffect, useRef, useState, type ReactNode } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { isAxiosError } from "axios";
import { ChevronLeft, Heart, Plus, X } from "lucide-react";
import { KoreanTag } from "../../components/PageShell/PuffTitle";
import { PressButton } from "../../components/buttons/PressButton";
import { useAuth } from "../../hooks/useAuth";
import { cn } from "../../lib/utils";
import { updateProfileSettings } from "../../services/api";
import BiasPhoto from "./BiasPhoto";
import { GroupPicker, IdolPicker } from "./BiasPickers";
import { useBiasOptions, type BiasDraft } from "./biasOptions";
import { PINK_PRESS } from "./profileData";
import "./profile.css";

type Step = "card" | "idol" | "group";

const STEPS: Record<Step, { title: string; korean: string }> = {
    card: { title: "Your bias", korean: "최애" },
    idol: { title: "Pick your bias", korean: "최애" },
    group: { title: "Pick a group", korean: "최애 그룹" },
};

const errorMessage = (error: unknown) => (isAxiosError<{ error?: string }>(error) && error.response?.data?.error) || "Couldn't save your bias. Try again.";

interface BiasDialogProps {
    saved: BiasDraft;
    onClose: () => void;
    /** After a save, with the toast's message. */
    onSaved: (message: string) => void;
}

/** Bias card with an idol and a group picker, in a native modal dialog (focus trap, Escape). Mount it
 *  to open it. Nothing is saved until Save or Remove; closing any other way drops the draft. */
const BiasDialog = ({ saved, onClose, onSaved }: BiasDialogProps) => {
    const dialogRef = useRef<HTMLDialogElement | null>(null);
    const titleRef = useRef<HTMLHeadingElement | null>(null);
    const pressedOn = useRef<EventTarget | null>(null);
    const [step, setStep] = useState<Step>("card");
    const [draft, setDraft] = useState<BiasDraft>(saved);

    const options = useBiasOptions(true);
    const queryClient = useQueryClient();
    const { refetchUser } = useAuth();

    const save = useMutation({
        mutationFn: ({ idol, group }: BiasDraft) => updateProfileSettings({ bias_idol_id: idol?.id ?? null, bias_group_id: group?.id ?? null }),
        onSuccess: async (_, { idol, group }) => {
            await Promise.all([refetchUser(), queryClient.invalidateQueries({ queryKey: ["publicProfile"] })]);
            onSaved(idol || group ? "Bias saved" : "Bias removed");
        },
    });

    // Closing waits for this render, when the page behind already has the new pill to give the focus to.
    useEffect(() => {
        if (save.isSuccess) dialogRef.current?.close();
    }, [save.isSuccess]);

    useEffect(() => {
        const dialog = dialogRef.current;
        if (dialog && !dialog.open) dialog.showModal();
    }, []);

    // Each step is read from its title, and no button opens with a focus ring.
    useEffect(() => {
        titleRef.current?.focus({ preventScroll: true });
    }, [step]);

    useEffect(() => {
        const { overflow, paddingRight } = document.body.style;
        const scrollbar = window.innerWidth - document.documentElement.clientWidth;

        // The scrollbar's width stays taken, so the page behind doesn't shift.
        document.body.style.overflow = "hidden";
        document.body.style.paddingRight = `${scrollbar}px`;

        return () => {
            document.body.style.overflow = overflow;
            document.body.style.paddingRight = paddingRight;
        };
    }, []);

    const close = () => dialogRef.current?.close();
    const pick = (change: Partial<BiasDraft>) => {
        setDraft((current) => ({ ...current, ...change }));
        setStep("card");
    };

    const { title, korean } = STEPS[step];
    const hasDraft = Boolean(draft.idol || draft.group);
    const hasSaved = Boolean(saved.idol || saved.group);

    // Offered when it would change something; a soloist has no group to offer.
    const idolGroupId = options.idols.find((idol) => idol.id === draft.idol?.id)?.groupId;
    const suggestion = options.groups.find((group) => group.id === idolGroupId && group.id !== draft.group?.id);
    const groupSize = options.groups.find((group) => group.id === draft.group?.id)?.idolIds.length;

    return (
        <dialog
            ref={dialogRef}
            aria-labelledby="bias-title"
            onClose={onClose}
            // Only a click that starts and ends outside the card closes it, not a text selection dragged out.
            onMouseDown={(event) => { pressedOn.current = event.target; }}
            onClick={(event) => {
                if (event.target === event.currentTarget && pressedOn.current === event.currentTarget) close();
            }}
            className={cn(
                "pp-root @container fixed inset-0 box-border size-full max-w-none max-h-none m-0 p-0 overflow-hidden border-0 bg-transparent",
                "backdrop:bg-[rgba(26,20,24,.42)] backdrop:backdrop-blur-[3px] backdrop:animate-[imgIn_.28s_ease_backwards]",
            )}
        >
            <div
                className={cn(
                    "pp-bar absolute inset-0 m-auto box-border flex flex-col gap-4",
                    "w-[calc(100%-48px)] max-h-[min(760px,100dvh-48px)] pt-4.5 px-5 pb-5 overflow-y-auto overscroll-contain",
                    // The pickers keep one height, so the dialog stays still while a search shortens the list.
                    step === "card" ? "max-w-140 h-fit" : "max-w-170 h-[min(760px,100dvh-48px)] @max-[581px]:h-[88dvh]",
                    "rounded-[23px] border-2 border-(--ink) bg-(--face) text-(--face-ink)",
                    "shadow-[5px_6px_0_0_#FF8AC4,5px_6px_0_2px_var(--ink)]",
                    "animate-[biasCardIn_.45s_var(--ease-settle)_backwards]",
                    "@max-[581px]:top-auto @max-[581px]:m-0",
                    "@max-[581px]:w-full @max-[581px]:max-w-none @max-[581px]:max-h-[88dvh] @max-[581px]:pt-3.5 @max-[581px]:px-3.5 @max-[581px]:pb-4.5",
                    "@max-[581px]:rounded-b-none @max-[581px]:shadow-[0_-4px_0_0_#FF8AC4,0_-4px_0_2px_var(--ink)]",
                    "@max-[581px]:animate-[biasSheetIn_.45s_var(--ease-settle)_backwards]",
                )}
            >
                <span aria-hidden className="hidden @max-[581px]:block flex-none w-11 h-1.25 -mt-1 -mb-1.5 mx-auto rounded-full bg-(--rule)" />

                {/* The round buttons paint last (z-1): their hover redrew the tilted Korean tag, and it blurred. */}
                <div className="flex flex-none items-center gap-2.5">
                    {step !== "card" && (
                        <PressButton aria-label="Back" className="z-1 flex-none size-10 p-0" onClick={() => setStep("card")}>
                            <ChevronLeft size={16} strokeWidth={3} />
                        </PressButton>
                    )}

                    <div className="flex flex-1 items-center gap-2.5 min-w-0">
                        <h2 ref={titleRef} id="bias-title" tabIndex={-1} className="m-0 font-bold text-[22px] leading-[1.15] outline-none">{title}</h2>
                        <KoreanTag>{korean}</KoreanTag>
                    </div>

                    <PressButton aria-label="Close" className="z-1 flex-none size-10 p-0" onClick={close}>
                        <X size={14} strokeWidth={3} />
                    </PressButton>
                </div>

                {step === "idol" && <IdolPicker options={options} selectedId={draft.idol?.id ?? null} onPick={(idol) => pick({ idol })} />}
                {step === "group" && <GroupPicker options={options} selectedId={draft.group?.id ?? null} onPick={(group) => pick({ group })} />}

                {step === "card" && (
                    <>
                        <p className="m-0 -mt-1.5 font-medium text-sm/[1.45] text-(--muted)">Your idol and your group. Pick one or both, tap one to change it.</p>

                        <div className="grid flex-none grid-cols-2 @max-[581px]:grid-cols-1 gap-4">
                            <Slot
                                kind="Bias · Idol"
                                label={draft.idol ? `Bias: ${draft.idol.name}. Change` : "Pick an idol"}
                                isPicked={draft.idol !== null}
                                onClick={() => setStep("idol")}
                                photo={draft.idol && (
                                    <>
                                        <BiasPhoto src={draft.idol.image} name={draft.idol.name} className="object-[50%_12%]" letterClass="text-6xl" />
                                        {draft.idol.groupName && (
                                            <span
                                                className={cn(
                                                    "absolute left-2 bottom-2 px-2.25 py-1.25 rounded-[9px] -rotate-4 border-2 border-[#1A1418]",
                                                    "bg-[#FF8AC4] shadow-[2px_2px_0_#1A1418] font-bold text-xs leading-none text-[#1A1418]",
                                                )}
                                            >
                                                {draft.idol.groupName}
                                            </span>
                                        )}
                                    </>
                                )}
                                empty={(
                                    <>
                                        <span className="grid place-items-center box-border size-10.5 rounded-full border-2 border-[#1A1418] bg-[#FF8AC4]">
                                            <Heart size={18} strokeWidth={2.6} fill="#FFFDFA" color="#1A1418" />
                                        </span>
                                        Pick an idol
                                    </>
                                )}
                                name={draft.idol?.name ?? "Nobody yet"}
                            />

                            <Slot
                                kind="Bias · Group"
                                label={draft.group ? `Bias group: ${draft.group.name}. Change` : "Pick a group"}
                                isPicked={draft.group !== null}
                                onClick={() => setStep("group")}
                                photo={draft.group && <BiasPhoto src={draft.group.image} name={draft.group.name} className="object-[50%_22%]" letterClass="text-6xl" />}
                                empty={(
                                    <>
                                        <span className="grid place-items-center box-border size-10.5 rounded-full border-2 border-[#1A1418] bg-[#FFD64F]">
                                            <Plus size={16} strokeWidth={3.4} color="#1A1418" />
                                        </span>
                                        Pick a group
                                    </>
                                )}
                                name={draft.group?.name ?? "No group yet"}
                                note={groupSize === undefined ? undefined : `${groupSize} in KpopIt`}
                            />
                        </div>

                        {suggestion && (
                            <PressButton className="flex-none self-start max-w-full h-9 pl-2 pr-3.5 text-[13px]" onClick={() => pick({ group: suggestion })}>
                                <span
                                    aria-hidden
                                    className="grid flex-none place-items-center box-border size-5 rounded-full border-2 border-[#1A1418] text-[10px] leading-none text-[#1A1418]"
                                    style={{ background: suggestion.color }}
                                >
                                    {suggestion.name.charAt(0).toUpperCase()}
                                </span>
                                <span className="-my-1 py-1 truncate">Use {suggestion.name} as my group</span>
                            </PressButton>
                        )}

                        {save.isError && <p role="alert" className="m-0 font-semibold text-sm text-(--group)">{errorMessage(save.error)}</p>}

                        <div className="flex flex-none flex-wrap items-center gap-2.5 pt-3 border-t-2 border-dashed border-(--rule)">
                            {(hasDraft || hasSaved) && (
                                <button
                                    type="button"
                                    disabled={save.isPending}
                                    onClick={() => save.mutate({ idol: null, group: null })}
                                    className={cn(
                                        "pp-focus min-h-11 px-0.5 border-0 bg-transparent cursor-pointer disabled:cursor-not-allowed",
                                        "font-bold text-[13px] text-(--muted) underline underline-offset-3 transition-colors duration-300 hover:text-(--face-ink)",
                                    )}
                                >
                                    Remove my bias
                                </button>
                            )}

                            <div className="flex gap-2.5 ml-auto">
                                <PressButton className="h-11 font-semibold" onClick={close}>Cancel</PressButton>
                                <PressButton
                                    variant="cta"
                                    className="h-11 px-5 text-[15px] [--ctl-off:#1A1418]"
                                    disabled={save.isPending || !(hasDraft || hasSaved)}
                                    onClick={() => save.mutate(draft)}
                                >
                                    {save.isPending ? "Saving..." : "Save"}
                                </PressButton>
                            </div>
                        </div>
                    </>
                )}
            </div>
        </dialog>
    );
};

interface SlotProps {
    kind: string;
    label: string;
    isPicked: boolean;
    onClick: () => void;
    photo: ReactNode;
    empty: ReactNode;
    name: string;
    note?: string;
}

/** One half of the card: a button with the photo of what is picked, or a dashed panel asking for it. */
const Slot = ({ kind, label, isPicked, onClick, photo, empty, name, note }: SlotProps) => {
    return (
        <button
            type="button"
            aria-label={label}
            onClick={onClick}
            className={cn("pp-focus flex flex-col gap-2.5 min-w-0 p-3 rounded-[20px] text-left cursor-pointer", PINK_PRESS)}
        >
            <span className="flex items-center justify-between gap-2 leading-none">
                <span className="font-bold text-[11px] uppercase tracking-[.14em] text-(--group)">{kind}</span>
                <span className="font-bold text-xs text-(--muted) underline underline-offset-3">{isPicked ? "Change" : "Pick"}</span>
            </span>

            <span
                className={cn(
                    "relative box-border h-49 @max-[581px]:h-33 overflow-hidden rounded-[14px] border-2",
                    isPicked
                        ? "block border-[#1A1418] bg-[#1A1418]"
                        : "flex flex-col items-center justify-center gap-2.5 border-dashed border-(--muted) bg-(--panel) font-bold text-[15px]",
                )}
            >
                {isPicked ? photo : empty}
            </span>

            <span className="flex items-baseline gap-2 min-w-0">
                <span className={cn("-my-1 py-1 truncate", isPicked ? "font-bold text-xl/[1.1]" : "font-semibold text-sm text-(--muted)")}>{name}</span>
                {note && <span className="flex-none font-semibold text-xs text-(--muted)">{note}</span>}
            </span>
        </button>
    );
};

export default BiasDialog;
