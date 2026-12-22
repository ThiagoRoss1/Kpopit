import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { getBiasGroups } from "../../services/api";
import { resolveCdnUrl } from "../../utils/imageUrl";
import { idolsListQuery, SOLOIST } from "../Idols/idolsData";
import type { PublicProfile } from "../../interfaces/playerInterfaces";

export interface BiasIdol {
    id: number;
    name: string;
    image: string | null;
    groupName: string | null;
}

export interface BiasGroup {
    id: number;
    name: string;
    image: string | null;
}

export interface BiasDraft {
    idol: BiasIdol | null;
    group: BiasGroup | null;
}

export interface IdolOption extends BiasIdol {
    groupId: number | null;
    /** Lower-case name and every group they were in, for the search. */
    searchText: string;
}

export interface GroupOption extends BiasGroup {
    idolIds: number[];
    color: string;
    searchText: string;
}

export type BiasSlot = "idol" | "group";

/** The control that opened the dialog, or the one that took its place once the bias changed. */
export const focusBiasControl = (slot: BiasSlot) => {
    (document.getElementById(`bias-${slot}`) ?? document.getElementById("bias-idol"))?.focus();
};

const STALE_MS = 1000 * 60 * 60 * 4;

// The pickers' group dots, in turn.
const GROUP_COLORS = ["#FF8AC4", "#FFD64F", "#5EE8AA", "#FF926B", "#FFD1E8"];

type VisibleProfile = Extract<PublicProfile, { is_private: false }>;

/** The bias a profile answer carries. */
export const biasOfProfile = ({ bias_idol: idol, bias_group: group }: VisibleProfile): BiasDraft => ({
    idol: idol && { id: idol.id, name: idol.artist_name, image: resolveCdnUrl(idol.image_path, idol.image_version), groupName: idol.group_name },
    group: group && { id: group.id, name: group.name, image: resolveCdnUrl(group.image_path, group.image_version) },
});

/** Published idols, and every group (disbanded ones too) with the idols who are or were in it. */
export const useBiasOptions = (enabled: boolean) => {
    const idolsQuery = useQuery({ ...idolsListQuery, refetchOnWindowFocus: false, enabled });
    const groupsQuery = useQuery({
        queryKey: ["biasGroups"],
        queryFn: getBiasGroups,
        staleTime: STALE_MS,
        refetchOnWindowFocus: false,
        enabled,
    });

    const idols = useMemo<IdolOption[]>(() => (idolsQuery.data ?? [])
        .filter((idol) => idol.is_published)
        .map((idol) => ({
            id: idol.id,
            name: idol.artist_name,
            image: resolveCdnUrl(idol.image_path, idol.image_version),
            groupId: idol.group_id,
            groupName: idol.group_name,
            searchText: `${idol.artist_name} ${idol.all_groups ?? ""}`.toLowerCase(),
        }))
        .sort((first, second) => first.name.localeCompare(second.name)), [idolsQuery.data]);

    const groups = useMemo<GroupOption[]>(() => {
        const nameOf = new Map(idols.map((idol) => [idol.id, idol.name]));

        return (groupsQuery.data ?? []).map((group, index) => ({
            id: group.id,
            name: group.name,
            image: resolveCdnUrl(group.image_path, group.image_version),
            idolIds: group.idol_ids,
            color: GROUP_COLORS[index % GROUP_COLORS.length],
            searchText: [group.name, ...group.idol_ids.map((id) => nameOf.get(id) ?? "")].join(" ").toLowerCase(),
        }));
    }, [groupsQuery.data, idols]);

    return {
        idols,
        groups,
        isReady: idolsQuery.isSuccess && groupsQuery.isSuccess,
        isError: idolsQuery.isError || groupsQuery.isError,
        retry: () => {
            if (idolsQuery.isError) void idolsQuery.refetch();
            if (groupsQuery.isError) void groupsQuery.refetch();
        },
    };
};

export type BiasOptions = ReturnType<typeof useBiasOptions>;

export const isSoloist = (idol: IdolOption) => idol.groupName === null || idol.groupName === SOLOIST;
