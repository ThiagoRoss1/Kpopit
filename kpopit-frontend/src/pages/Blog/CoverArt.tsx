import type { ReactNode } from "react";
import PatchBanner from "../../components/PatchBanner/PatchBanner";
import type { Post, PostCover } from "../../utils/posts";
import { cn } from "../../lib/utils";

interface CoverArtProps {
    post: Post;
    /** Alt text; left out where the post's title sits right next to the cover. */
    alt?: string;
    /** Above the fold: load right away. */
    eager?: boolean;
    /** Extra classes for an image cover (the cards' hover zoom). */
    className?: string;
}

const DRAWN_COVERS: Record<PostCover, (eager: boolean) => ReactNode> = {
    "patch-banner": (eager) => <PatchBanner variant="cover" eager={eager} />,
};

/** What fills a post's cover frame: its drawn cover when it names one, its image otherwise. */
const CoverArt = ({ post, alt = "", eager = false, className }: CoverArtProps) => {
    if (post.cover) return DRAWN_COVERS[post.cover](eager);

    return (
        <img
            draggable={false}
            src={post.image}
            alt={alt}
            loading={eager ? "eager" : "lazy"}
            className={cn("block size-full object-cover", className)}
        />
    );
};

export default CoverArt;
