// Markdown for the repo's own blog posts and notices, rendered with `marked` at build time only.
// Raw HTML in a post is escaped; links must be https or site paths; images must come from the
// site (/...) or the image bucket. Anything else is shown as plain text.
import { Marked, type Tokens } from "marked";
import { newestFirst, POST_COVERS, POST_TAGS, type Post, type PostCover, type PostFrontmatter, type PostTag } from "./posts.ts";
import { POST_BLOCKS } from "./postBlocks.ts";
import { NOTICE_FORMATS, type Notice, type NoticeFormat } from "./notices.ts";

export interface RenderOptions {
    /** Image bucket origin (VITE_IMAGE_BUCKET_URL's), the only allowed absolute image source. */
    imageOrigin?: string;
}

const escapeHtml = (value: string) =>
    value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");

const isSitePath = (url: string) => url.startsWith("/") && !url.startsWith("//") && !url.startsWith("/\\");

export function isAllowedImage(src: string, imageOrigin?: string): boolean {
    if (isSitePath(src)) return true;
    if (!imageOrigin) return false;
    try {
        return new URL(src).origin === new URL(imageOrigin).origin;
    } catch {
        return false;
    }
}

/** `cdn:/images/...` is a path on the image bucket (the album covers and idol photos the game uses):
 *  it becomes an absolute bucket URL, or a site path when the build has no bucket URL (tests). */
export const resolveImage = (src: string, imageOrigin?: string) =>
    src.startsWith("cdn:/") ? `${imageOrigin?.replace(/\/+$/, "") ?? ""}${src.slice(4)}` : src;

const CTA_ARROW = '<svg aria-hidden="true" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M7 17 17 7M8 7h9v9"/></svg>';

// A screenshot's title is its size and, optionally, its caption: "1200x800 The first page."
const SHOT_TITLE = /^(\d+)x(\d+)(?:\s+(.+))?$/;

const isAllowedLink = (href: string) => isSitePath(href) || /^https:\/\/[^/\\]/i.test(href);

const REQUIRED = ["title", "date", "description", "image", "imageAlt", "tag"] as const;
const WORDS_PER_MINUTE = 200;

/** Splits `---` frontmatter (key: value lines) from the body; throws on a missing required field. */
function splitFrontmatter(source: string, kind: "Post" | "Notice", required: readonly string[]): { fields: Record<string, string>; body: string } {
    const match = source.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n?([\s\S]*)$/);
    if (!match) throw new Error(`${kind} is missing its --- frontmatter block`);
    const fields: Record<string, string> = {};
    for (const line of match[1].split(/\r?\n/)) {
        const pair = line.match(/^(\w+):\s*(.*)$/);
        if (pair) fields[pair[1]] = pair[2].replace(/^["']|["']$/g, "").trim();
    }
    for (const key of required) {
        if (!fields[key]) throw new Error(`${kind} frontmatter is missing "${key}"`);
    }
    return { fields, body: match[2] };
}

function checkCover(cover: string | undefined, kind: "Post" | "Notice") {
    if (cover !== undefined && !POST_COVERS.includes(cover as PostCover)) {
        throw new Error(`${kind} cover must be one of ${POST_COVERS.join(", ")}: ${cover}`);
    }
}

/** A post's frontmatter and body; throws on a missing or invalid field. */
export function parseFrontmatter(source: string, options: RenderOptions = {}): { data: PostFrontmatter; body: string } {
    const { fields, body } = splitFrontmatter(source, "Post", REQUIRED);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(fields.date)) throw new Error("Post date must be YYYY-MM-DD");
    fields.image = resolveImage(fields.image, options.imageOrigin);
    if (!isAllowedImage(fields.image, options.imageOrigin)) {
        throw new Error(`Post image must be a site path (/blog/...) or on the image bucket: ${fields.image}`);
    }
    if (!POST_TAGS.includes(fields.tag as PostTag)) throw new Error(`Post tag must be one of ${POST_TAGS.join(", ")}: ${fields.tag}`);
    checkCover(fields.cover, "Post");
    if (fields.pinned !== undefined && fields.pinned !== "true" && fields.pinned !== "false") {
        throw new Error(`Post pinned must be true or false: ${fields.pinned}`);
    }
    const data = {
        ...Object.fromEntries(REQUIRED.map((key) => [key, fields[key]])),
        pinned: fields.pinned === "true",
        ...(fields.ko ? { ko: fields.ko } : {}),
        ...(fields.cover ? { cover: fields.cover } : {}),
    } as unknown as PostFrontmatter;
    return { data, body };
}

/** An image with its size, as a framed figure; null for any other image. */
function renderShot({ href: raw, title, text }: Tokens.Image, options: RenderOptions, inRow = false): string | null {
    const href = resolveImage(raw, options.imageOrigin);
    const match = title?.match(SHOT_TITLE);
    if (!match || !isAllowedImage(href, options.imageOrigin)) return null;
    const [, width, height, caption] = match;
    // In a row, each image takes a share of the width by its shape, so they all end up the same height.
    const ratio = inRow ? ` style="--ratio:${(Number(width) / Number(height)).toFixed(3)}"` : "";
    // Alone, it never grows past its own size: a small GIF stays small and sharp.
    const cap = inRow ? "" : ` style="max-width:${width}px"`;
    const img = `<img src="${escapeHtml(href)}" alt="${escapeHtml(text)}" width="${width}" height="${height}" loading="lazy" draggable="false">`;
    return `<figure${ratio}><div class="post-shot"${cap}>${img}</div>${caption ? `<figcaption>${escapeHtml(caption)}</figcaption>` : ""}</figure>`;
}

export function renderMarkdown(body: string, options: RenderOptions = {}): string {
    const marked: Marked = new Marked({
        gfm: true,
        async: false,
        renderer: {
            html: ({ text }) => escapeHtml(text),
            // A paragraph that is only a link is a button; one that is only an image, a figure whose
            // caption is the alt text.
            paragraph({ tokens }: Tokens.Paragraph) {
                const only = tokens.length === 1 ? tokens[0] : null;
                if (only?.type === "link" && isAllowedLink(only.href)) {
                    return `<p class="post-cta"><a href="${escapeHtml(only.href)}">${this.parser.parseInline(only.tokens ?? [])}${CTA_ARROW}</a></p>\n`;
                }
                // Only screenshots: one is a figure, several a row.
                const images = tokens.filter((token): token is Tokens.Image => token.type === "image");
                if (images.length && tokens.every((token) => token.type === "image" || !token.raw.trim())) {
                    const shots = images.map((image) => renderShot(image, options, images.length > 1));
                    if (shots.every((shot) => shot !== null)) {
                        return images.length > 1 ? `<div class="post-photos">${shots.join("")}</div>\n` : `${shots[0]}\n`;
                    }
                }
                if (only?.type === "image") {
                    const img = this.parser.parseInline(tokens);
                    if (!img.startsWith("<img")) return `<p>${img}</p>\n`;
                    return `<figure>${img}${only.text ? `<figcaption>${escapeHtml(only.text)}</figcaption>` : ""}</figure>\n`;
                }
                return `<p>${this.parser.parseInline(tokens)}</p>\n`;
            },
            // ```months and ```christmas are drawn blocks; any other code stays code.
            code({ text, lang }: Tokens.Code): string | false {
                const block = POST_BLOCKS[lang ?? ""];
                return block ? block(text, (markdown) => marked.parseInline(markdown) as string) : false;
            },
            // The page title is the h1, so a post's headings start at h2.
            heading({ tokens, depth }) {
                const level = Math.min(depth + 1, 6);
                return `<h${level}>${this.parser.parseInline(tokens)}</h${level}>\n`;
            },
            link({ href, title, tokens }: Tokens.Link) {
                const text = this.parser.parseInline(tokens);
                if (!isAllowedLink(href)) return text;
                return `<a href="${escapeHtml(href)}"${title ? ` title="${escapeHtml(title)}"` : ""}>${text}</a>`;
            },
            image({ href: raw, title, text }: Tokens.Image) {
                const href = resolveImage(raw, options.imageOrigin);
                if (!isAllowedImage(href, options.imageOrigin)) return escapeHtml(text);
                const titleAttr = title ? ` title="${escapeHtml(title)}"` : "";
                return `<img src="${escapeHtml(href)}" alt="${escapeHtml(text)}"${titleAttr} loading="lazy" draggable="false">`;
            },
        },
    });
    return (marked.parse(body) as string).trim();
}

/** Reading time from the Markdown body: words (link targets and syntax left out) / 200, rounded up. */
export function readMinutes(body: string): number {
    const text = body.replace(/```[\s\S]*?```/g, " ").replace(/!?\[([^\]]*)\]\([^)]*\)/g, "$1").replace(/[#>*_`|-]/g, " ");
    const words = text.split(/\s+/).filter(Boolean).length;
    return Math.max(1, Math.ceil(words / WORDS_PER_MINUTE));
}

/** Posts from `path → source` (the content/blog/*.md files), newest first. */
export function loadPosts(sources: Record<string, string>, options: RenderOptions = {}): Post[] {
    return newestFirst(Object.entries(sources).map(([path, source]) => loadPost(path, source, options)));
}

export function loadPost(path: string, source: string, options: RenderOptions = {}): Post {
    const { data, body } = parseFrontmatter(source, options);
    const slug = path.split("/").pop()!.replace(/\.md$/, "");
    return { ...data, slug, html: renderMarkdown(body, options), readMinutes: readMinutes(body) };
}

/** A notice (content/notices/*.md); throws on a missing or invalid field. */
export function loadNotice(path: string, source: string, options: RenderOptions = {}): Notice {
    const { fields, body } = splitFrontmatter(source, "Notice", ["format", "title", "until", "button", "href"]);
    if (!NOTICE_FORMATS.includes(fields.format as NoticeFormat)) {
        throw new Error(`Notice format must be one of ${NOTICE_FORMATS.join(", ")}: ${fields.format}`);
    }
    // A bar is one line: text or a picture written for it would silently never show.
    if (fields.format === "bar" && (body.trim() || fields.cover || fields.image)) {
        throw new Error("Notice with format bar has only its title and button: no text, cover or image");
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(fields.until)) throw new Error("Notice until must be YYYY-MM-DD");
    if (!isSitePath(fields.href)) throw new Error(`Notice href must be a site path: ${fields.href}`);
    checkCover(fields.cover, "Notice");
    const image = fields.image && resolveImage(fields.image, options.imageOrigin);
    if (image && !isAllowedImage(image, options.imageOrigin)) {
        throw new Error(`Notice image must be a site path or on the image bucket: ${image}`);
    }
    return {
        id: path.split("/").pop()!.replace(/\.md$/, ""),
        format: fields.format as NoticeFormat,
        title: fields.title,
        until: fields.until,
        button: fields.button,
        href: fields.href,
        ...(fields.cover ? { cover: fields.cover as PostCover } : {}),
        ...(image ? { image } : {}),
        html: renderMarkdown(body, options),
    };
}
