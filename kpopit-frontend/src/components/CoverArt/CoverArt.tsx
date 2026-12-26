import type { ReactNode } from "react";
import FirstYearCover from "../FirstYearCover/FirstYearCover";
import PatchBanner from "../PatchBanner/PatchBanner";
import type { PostCover } from "../../utils/posts";
import { cn } from "../../lib/utils";

interface CoverArtProps {
    /** Drawn by a component; wins over the image. */
    cover?: PostCover;
    image?: string;
    /** Alt text; left out where the title sits right next to the cover. */
    alt?: string;
    /** Above the fold: load right away. */
    eager?: boolean;
    /** Extra classes for an image cover (the cards' hover zoom). */
    className?: string;
}

const DRAWN_COVERS: Record<PostCover, (eager: boolean) => ReactNode> = {
    "patch-banner": (eager) => <PatchBanner variant="cover" eager={eager} />,
    "first-year": () => <FirstYearCover />,
};

/** What fills the cover frame of a post or a notice: its drawn cover when it names one, its image otherwise. */
const CoverArt = ({ cover, image, alt = "", eager = false, className }: CoverArtProps) => {
    if (cover) return DRAWN_COVERS[cover](eager);

    return (
        <img
            draggable={false}
            src={image}
            alt={alt}
            loading={eager ? "eager" : "lazy"}
            className={cn("block size-full object-cover", className)}
        />
    );
};

export default CoverArt;
