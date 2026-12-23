import type { Notice } from "../utils/notices";

// Notices live in content/notices/*.md (see content/README.md), rendered like the blog's posts.
const notices = import.meta.glob<Notice>("/content/notices/*.md", { query: "?notice", import: "default", eager: true });

export const NOTICES = Object.values(notices);
