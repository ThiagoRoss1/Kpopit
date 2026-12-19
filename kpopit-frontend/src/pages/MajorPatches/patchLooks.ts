import { cn } from "../../lib/utils";

// Tailwind looks shared by the patch page's sections.

/** Icon beside the title for as long as the title fits next to it, then above it. */
export const SECTION_HEAD = cn(
    "mp-rv flex items-center gap-8",
    "@max-[641px]:gap-6 @max-[481px]:flex-col @max-[481px]:items-start @max-[481px]:gap-7",
);
