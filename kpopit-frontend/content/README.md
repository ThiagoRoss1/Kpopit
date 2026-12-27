# Blog posts

Site notices are [at the end](#notices).

One Markdown file per post in `content/blog/`, named `YYYY-MM-DD-slug.md`. (The changelog is typed data in
`src/data/changelog.ts`, not Markdown.)
The file name minus `.md` is the slug. Posts are rendered at build time (`marked`, via the
`markdownPosts` plugin in `vite.config.ts`); no Markdown code ships to the browser.

## Frontmatter

```
---
title: Your daily game now follows you
date: 2026-10-23
description: One or two sentences for the list and link previews.
image: cdn:/images/albums/summer_magic.webp
imageAlt: What the thumbnail shows
tag: Update
pinned: false
---
```

All fields are required except `pinned` (default `false`), `ko` (a Korean sticker under the post's title) and `cover`. `tag` is one of `Update`, `Dev log`, `Thoughts`,
`News`. `pinned: true` puts the post in the blog's Pinned block (the latest post is always the big card).
Read time is computed from the body (words / 200, rounded up).

`cover` swaps the thumbnail for a cover drawn by a component, by its key (`POST_COVERS` in
`src/utils/posts.ts`, drawn in `src/components/CoverArt/CoverArt.tsx`). `patch-banner` is the Major Patch page's own
banner, so it changes with the page; `first-year` is the first anniversary's. `image` is still required: link previews can only show a file.

`image` is the thumbnail and the post's `og:image` (made absolute with
`SITE_URL`). Lines starting with `#` in the frontmatter are comments.

## Images

- Prefer the image bucket (`VITE_IMAGE_BUCKET_URL`): write `cdn:/images/...`, the same paths the game
  uses (e.g. `cdn:/images/albums/summer_magic.webp`, `cdn:/images/idols/winter.webp`), so nothing is
  copied into the repo.
- An image that isn't on the bucket can go in `public/blog/<slug>/`, referenced as `/blog/<slug>/file.png`
  (the build fails if the thumbnail file is missing). A 1200×630 thumbnail suits link previews.
- Screenshots: write the size and, if you want one, the caption as the title,
  `![What it shows](/blog/<slug>/file.webp "1200x800 The caption.")`. The image is framed, fills the column (never
  past its own width, so a small GIF stays small) and keeps its space while it loads. It is not a link.
- Several screenshots in one paragraph (no blank line between them) become a row of the same height.
- Any other image source is shown as its alt text.

## Markdown

Headings (`#` renders as h2: the page title is the h1), paragraphs, ordered/unordered lists, bold,
italic, inline code and code blocks, links (`https://` or site paths only), images, blockquotes and
tables. Raw HTML is escaped and shown as text. A paragraph that is only a link renders as a button; one that is
only an image renders as a figure captioned with its alt text.

Two drawn blocks, written as fenced code (`src/utils/postBlocks.ts`):

- ```` ```months ````: a list by month, one `Feb | What happened, with [links](/blog)` per line.
- ```` ```christmas ````: a card under Christmas lights, three lines: title, text, handwritten sign-off.

The `2026-10-23-your-day-follows-you` post is a **placeholder** with a sample thumbnail from the design references; replace both before publishing.

# Notices

Site-wide messages, one file per notice in `content/notices/`, named `YYYY-MM-slug.md`.
`VITE_GLOBAL_NOTICE=true` at build time turns notices on. Each visitor sees a notice until they close it or open
its page, then never again in that browser.

`format` picks how it looks:

- `popup`: in the middle of the screen, for big news. Takes a text and an optional picture.
- `bar`: one line under the navbar, for everything else. Only the title and the button.

```
---
format: popup
title: Ink the Stage is here
until: 2027-01-31
button: See Ink the Stage
href: /ink-the-stage
cover: patch-banner
---

A short text in Markdown.
```

```
---
format: bar
title: KpopIt turns one today!
until: 2026-12-31
button: Read the post
href: /blog/2026-12-26-slug
---
```

The newest notice of each format that hasn't ended shows, so a bar and a pop-up can run together. `until` is the
last day it shows (New York). `href` is the page the button opens; the notice never shows there. The pop-up's
picture is `cover` (as in a post) or `image` (same rules as a post's images). Closed notices are remembered by
file name: don't rename a file that is live.
