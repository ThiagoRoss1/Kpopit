import type { ReactNode } from "react";
import { Heart, Plus } from "lucide-react";
import IntentLink from "../../components/Links/IntentLink";
import { cn } from "../../lib/utils";
import { buildIdolSlug } from "../../utils/formatters";
import type { PublicProfile } from "../../interfaces/playerInterfaces";
import BiasPhoto from "./BiasPhoto";
import { biasOfProfile, type BiasSlot } from "./biasOptions";
import { PINK_PRESS } from "./profileData";

type VisibleProfile = Extract<PublicProfile, { is_private: false }>;

const PILL = cn(
    "pp-focus inline-flex items-center box-border h-13 max-w-full pl-1.5 pr-4.5 rounded-full no-underline text-left cursor-pointer",
    PINK_PRESS,
    "hover:bg-(--chip-hover)",
);

const PROMPT = cn(
    "pp-focus group/prompt inline-flex items-center box-border h-13 rounded-full border-2 border-dashed border-(--muted)",
    "font-bold whitespace-nowrap cursor-pointer",
    "transition-[translate,border-color,color] duration-450 ease-(--ease-bounce) will-change-transform",
    "hover:-translate-y-0.5 hover:border-(--ink)",
    "firefox:duration-200 firefox:hover:not-active:translate-none",
    "active:translate-x-px active:translate-y-0.5 active:duration-160",
);

interface BiasPillsProps {
    profile: VisibleProfile;
    onEdit: (slot: BiasSlot) => void;
}

/** The bias in the profile header: the owner's pills and prompts open the dialog, a visitor's are links. */
const BiasPills = ({ profile, onEdit }: BiasPillsProps) => {
    const { idol, group } = biasOfProfile(profile);

    if (!idol && !group) {
        if (!profile.is_owner) return null;

        return (
            <button id="bias-idol" type="button" onClick={() => onEdit("idol")} className={cn(PROMPT, "gap-2.5 pl-2 pr-4.5 bg-(--panel) text-[15px] text-(--text)")}>
                <span aria-hidden className="grid place-items-center box-border size-8.5 rounded-full border-2 border-[#1A1418] bg-[#FF8AC4]">
                    <Heart size={16} strokeWidth={2.6} fill="#FFFDFA" color="#1A1418" />
                </span>
                Pick your bias
            </button>
        );
    }

    return (
        <>
            {idol ? (
                <BiasPill
                    id="bias-idol"
                    label={profile.is_owner ? `Your bias: ${idol.name}. Change` : `Bias: ${idol.name}`}
                    href={profile.is_owner ? null : `/idols/${idol.id}/${buildIdolSlug(idol.name, idol.groupName)}`}
                    onEdit={() => onEdit("idol")}
                    kind="Bias"
                    name={idol.name}
                    className="gap-3"
                >
                    <span className="relative flex-none">
                        <span className="block box-border size-9.5 overflow-hidden rounded-full border-2 border-[#1A1418] bg-[#1A1418]">
                            <BiasPhoto src={idol.image} name={idol.name} className="object-[50%_10%]" />
                        </span>
                        <span aria-hidden className="absolute -right-1.5 -bottom-1 grid place-items-center box-border size-5 rounded-full border-2 border-[#1A1418] bg-neon-pink">
                            <Heart size={10} strokeWidth={2.6} fill="#FFFDFA" color="#1A1418" />
                        </span>
                    </span>
                </BiasPill>
            ) : profile.is_owner && <AddPrompt id="bias-idol" label="Add your bias" onClick={() => onEdit("idol")} />}

            {group ? (
                <BiasPill
                    id="bias-group"
                    label={profile.is_owner ? `Your bias group: ${group.name}. Change` : `Bias group: ${group.name}`}
                    // A group nobody is listed under any more is searched by name, which finds its past members.
                    href={profile.is_owner ? null : `/idols?${profile.bias_group?.in_catalogue ? "group" : "q"}=${encodeURIComponent(group.name)}`}
                    onEdit={() => onEdit("group")}
                    kind="Group"
                    name={group.name}
                    className="gap-2.75"
                >
                    <span className="flex-none block box-border w-14.5 h-9.5 overflow-hidden rounded-full border-2 border-[#1A1418] bg-[#1A1418]">
                        <BiasPhoto src={group.image} name={group.name} className="object-[50%_22%]" />
                    </span>
                </BiasPill>
            ) : profile.is_owner && <AddPrompt id="bias-group" label="Add your group" onClick={() => onEdit("group")} />}
        </>
    );
};

interface BiasPillProps {
    id: string;
    label: string;
    href: string | null;
    onEdit: () => void;
    kind: string;
    name: string;
    className: string;
    children: ReactNode;
}

const BiasPill = ({ id, label, href, onEdit, kind, name, className, children }: BiasPillProps) => {
    const content = (
        <>
            {children}
            <span className="flex flex-col gap-1 min-w-0">
                <span className="font-semibold text-xs leading-none text-(--muted)">{kind}</span>
                {/* truncate clips: the pad (pulled back by the margin) leaves room for g and y. */}
                <span className="-my-1 py-1 font-bold text-[15px] leading-none truncate">{name}</span>
            </span>
        </>
    );

    if (href) return <IntentLink id={id} to={href} aria-label={label} className={cn(PILL, className)}>{content}</IntentLink>;
    return <button id={id} type="button" aria-label={label} onClick={onEdit} className={cn(PILL, className)}>{content}</button>;
};

const AddPrompt = ({ id, label, onClick }: { id: string; label: string; onClick: () => void }) => {
    return (
        <button id={id} type="button" onClick={onClick} className={cn(PROMPT, "gap-2.25 pl-1.75 pr-4 bg-transparent text-sm text-(--muted) hover:text-(--text)")}>
            <span
                aria-hidden
                className="grid place-items-center box-border size-8.5 rounded-full border-2 border-dashed border-(--muted) transition-[border-color] duration-300 group-hover/prompt:border-(--ink)"
            >
                <Plus size={14} strokeWidth={3} />
            </span>
            {label}
        </button>
    );
};

export default BiasPills;
