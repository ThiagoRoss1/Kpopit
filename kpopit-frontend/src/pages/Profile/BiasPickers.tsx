import { useState, type ReactNode } from "react";
import { Heart } from "lucide-react";
import HScrollRow from "../../components/HScrollRow/HScrollRow";
import SearchField from "../../components/ListFilters/SearchField";
import { Pill, PressButton } from "../../components/buttons/PressButton";
import { cn } from "../../lib/utils";
import BiasPhoto from "./BiasPhoto";
import { ModeDot } from "./ProfilePanes";
import { isSoloist, type BiasOptions, type GroupOption, type IdolOption } from "./biasOptions";

// The shared list search, as the dialog's full-width pill.
const SEARCH = cn(
    "flex-none max-w-none min-w-0 h-12 rounded-full shadow-[2px_3px_0_var(--ctl-off),var(--in)]",
    "@max-[580px]:flex-none @max-[580px]:h-12 @max-[580px]:mb-0",
);

const SCROLL_AREA = "pp-bar flex-1 min-h-40 overflow-y-auto overscroll-contain -mr-2 -ml-1 pt-2 pr-2 pb-2.5 pl-1";

type GroupFilter = number | "all" | "soloists";

interface PickerProps<Option> {
    options: BiasOptions;
    selectedId: number | null;
    /** The selected one tapped again clears the slot (null). */
    onPick: (option: Option | null) => void;
}

export const IdolPicker = ({ options, selectedId, onPick }: PickerProps<IdolOption>) => {
    const [search, setSearch] = useState("");
    const [filter, setFilter] = useState<GroupFilter>("all");

    const query = search.trim().toLowerCase();
    const members = typeof filter === "number" ? new Set(options.groups.find((group) => group.id === filter)?.idolIds) : null;
    const shown = options.idols.filter((idol) =>
        (!query || idol.searchText.includes(query))
        && (!members || members.has(idol.id))
        && (filter !== "soloists" || isSoloist(idol)));

    const chips: { id: GroupFilter; label: string; color: string }[] = [
        { id: "all", label: "All", color: "#FFFDFA" },
        ...options.groups.filter((group) => group.idolIds.length > 0).map((group) => ({ id: group.id, label: group.name, color: group.color })),
        { id: "soloists", label: "Soloists", color: "#FFFDFA" },
    ];

    return (
        <>
            <SearchField value={search} onChange={setSearch} placeholder="Search idols or groups" label="Search idols or groups" className={SEARCH} />

            <PickerState options={options} isEmpty={shown.length === 0}>
                <HScrollRow role="group" aria-label="Filter by group" className="flex-none gap-2 -mx-0.5 -mt-1 -mb-1.5 pt-1 px-0.5 pb-2">
                    {chips.map(({ id, label, color }) => (
                        <Pill
                            key={id}
                            active={filter === id}
                            onClick={() => setFilter(id)}
                            className={cn("flex-none gap-1.75 h-8.5 pl-2 pr-3.25 text-[13px]", filter === id && "[--pp-in:var(--in-pink)]")}
                        >
                            <ModeDot color={color} />
                            {label}
                        </Pill>
                    ))}
                </HScrollRow>

                {shown.length > 0 && (
                    // A new filter starts from the top.
                    <div key={String(filter)} className={cn(SCROLL_AREA, "grid content-start grid-cols-[repeat(auto-fill,minmax(min(104px,30%),1fr))] gap-x-3 gap-y-3.5")}>
                        {shown.map((idol) => (
                            <IdolCard key={idol.id} idol={idol} isSelected={idol.id === selectedId} onPick={onPick} />
                        ))}
                    </div>
                )}
            </PickerState>
        </>
    );
};

const IdolCard = ({ idol, isSelected, onPick }: { idol: IdolOption; isSelected: boolean; onPick: (idol: IdolOption | null) => void }) => {
    return (
        <button
            type="button"
            aria-pressed={isSelected}
            aria-label={idol.groupName ? `${idol.name}, ${idol.groupName}` : idol.name}
            onClick={() => onPick(isSelected ? null : idol)}
            className={cn(
                "pp-focus relative flex flex-col gap-1.5 min-w-0 pt-1.5 px-1.5 pb-2 rounded-2xl border-2 border-(--ink) text-left text-(--chip-ink) cursor-pointer",
                // Short and without a bounce: a slow last pixel left the bottom edge blurred, which read as a flicker.
                "transition-[translate,box-shadow] duration-200 ease-(--ease-settle) will-change-transform",
                "hover:-translate-y-0.5 active:translate-x-0.5 active:translate-y-0.75 active:duration-160",
                // Firefox: no lift, only the ground changes (the photo and its corners glitched while it moved).
                "firefox:hover:not-active:translate-none firefox:hover:bg-(--chip-hover)",
                isSelected
                    ? "bg-(--chip-hover) shadow-[3px_4px_0_0_#FF8AC4,3px_4px_0_2px_var(--ink)] active:shadow-[0_0_0_0_#FF8AC4,0_0_0_2px_var(--ink)]"
                    : "bg-(--chip) shadow-[2px_3px_0_var(--ctl-off),var(--in)] active:shadow-[0_0_0_var(--ctl-off),var(--in)]",
            )}
        >
            <span className="block box-border aspect-square overflow-hidden rounded-[11px] border-2 border-[#1A1418] bg-[#1A1418]">
                <BiasPhoto src={idol.image} name={idol.name} className="object-[50%_12%]" letterClass="text-3xl" />
            </span>
            <span className="-my-0.5 px-0.5 py-0.5 font-bold text-[13.5px] leading-[1.15] truncate">{idol.name}</span>
            {idol.groupName && <span className="-my-0.75 px-0.5 py-0.75 font-semibold text-[11px] leading-none text-(--muted) truncate">{idol.groupName}</span>}

            {isSelected && (
                <span aria-hidden className="absolute -top-2 -right-2 grid place-items-center box-border size-6 rounded-full border-2 border-[#1A1418] bg-neon-pink">
                    <Heart size={11} strokeWidth={2.6} fill="#FFFDFA" color="#1A1418" />
                </span>
            )}
        </button>
    );
};

export const GroupPicker = ({ options, selectedId, onPick }: PickerProps<GroupOption>) => {
    const [search, setSearch] = useState("");
    const query = search.trim().toLowerCase();
    const shown = options.groups.filter((group) => !query || group.searchText.includes(query));

    return (
        <>
            <SearchField value={search} onChange={setSearch} placeholder="Search groups" label="Search groups" className={SEARCH} />

            <PickerState options={options} isEmpty={shown.length === 0}>
                {shown.length > 0 && (
                    <div className={cn(SCROLL_AREA, "flex flex-col gap-3.5")}>
                        {shown.map((group) => (
                            <GroupBanner key={group.id} group={group} isSelected={group.id === selectedId} onPick={onPick} />
                        ))}
                    </div>
                )}
            </PickerState>
        </>
    );
};

const GroupBanner = ({ group, isSelected, onPick }: { group: GroupOption; isSelected: boolean; onPick: (group: GroupOption | null) => void }) => {
    return (
        <button
            type="button"
            aria-pressed={isSelected}
            aria-label={group.name}
            onClick={() => onPick(isSelected ? null : group)}
            className={cn(
                "pp-focus group/banner relative flex-none block w-full h-28 p-0 rounded-[20px] border-2 border-(--ink) bg-(--ink) text-left text-[#1A1418] cursor-pointer",
                "transition-[translate,box-shadow] duration-450 ease-(--ease-bounce) will-change-transform",
                "active:translate-x-0.5 active:translate-y-0.75 active:duration-160",
                isSelected
                    ? "shadow-[3px_4px_0_0_#FF8AC4,3px_4px_0_2px_var(--ink)] active:shadow-[0_0_0_0_#FF8AC4,0_0_0_2px_var(--ink)]"
                    : "shadow-[2px_3px_0_var(--ctl-off)] active:shadow-[0_0_0_var(--ctl-off)]",
            )}
        >
            {/* Only the photo reacts to the hover, clipped on a layer of its own like the list cards. */}
            <span className="absolute inset-0 isolate overflow-hidden rounded-[18px] transform-gpu backface-hidden mask-[linear-gradient(#000,#000)]">
                <BiasPhoto
                    src={group.image}
                    name={group.name}
                    className="object-[50%_25%] transition-[scale] duration-750 ease-(--ease-settle) transform-gpu group-hover/banner:scale-105 firefox:group-hover/banner:scale-none"
                    letterClass="text-5xl"
                />
                <span
                    aria-hidden
                    className={cn(
                        "absolute inset-0 bg-[linear-gradient(90deg,rgba(26,20,24,.55),rgba(26,20,24,0)_55%)]",
                        // Firefox: the photo stays still, so a light pink tint shows the hover.
                        "firefox:transition-colors firefox:duration-200 firefox:group-hover/banner:bg-[rgba(255,51,153,.1)]",
                    )}
                />
            </span>

            <span className="absolute left-3.5 bottom-3 flex flex-col items-start gap-1.5 max-w-[calc(100%-28px)]">
                <span className="max-w-full puff-ink pb-1.5 pr-1.5 font-bold text-[26px] leading-none text-white text-shadow-(--puff-value) truncate">{group.name}</span>
                <span className="px-2 py-0.75 rounded-[7px] border-[1.5px] border-[#1A1418] bg-[#FFFDFA] font-bold text-[11px] leading-none">
                    {group.idolIds.length} in KpopIt
                </span>
            </span>

            {isSelected && (
                <span className="absolute top-3 right-3 flex items-center gap-1.5 py-1.25 pr-2.5 pl-1.25 rounded-full border-2 border-[#1A1418] bg-[#FF8AC4] font-bold text-xs leading-none">
                    <span aria-hidden className="grid place-items-center box-border size-5 rounded-full border-2 border-[#1A1418] bg-neon-pink">
                        <Heart size={10} strokeWidth={2.6} fill="#FFFDFA" color="#1A1418" />
                    </span>
                    Your group
                </span>
            )}
        </button>
    );
};

/** What a picker shows while its lists load, if they fail, and when nothing matches. */
const PickerState = ({ options, isEmpty, children }: { options: BiasOptions; isEmpty: boolean; children: ReactNode }) => {
    if (options.isError) {
        return (
            <div role="alert" className="flex flex-col items-center gap-3 py-10 font-medium text-sm text-(--muted)">
                Couldn't load the list.
                <PressButton onClick={options.retry}>Try again</PressButton>
            </div>
        );
    }
    if (!options.isReady) return <p role="status" className="m-0 py-10 font-medium text-sm text-center text-(--muted)">Loading...</p>;

    return (
        <>
            {children}
            {isEmpty && <p role="status" className="m-0 py-10 font-medium text-sm text-center text-(--muted)">No match. Try another name.</p>}
        </>
    );
};
