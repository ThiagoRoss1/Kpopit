// The drawn parts of a post, written in Markdown as fenced blocks (see content/README.md) and turned into HTML
// at build time only. Styled in src/pages/Blog/blog.css.

type RenderInline = (markdown: string) => string;

// Where each bulb hangs on the wire (viewBox units), its lean in degrees and its color.
const BULBS = [
    { x: 5, y: 2.6, lean: -8, color: "#FF8AC4" },
    { x: 17, y: 6.1, lean: 4, color: "#FFD64F" },
    { x: 29, y: 4.4, lean: 8, color: "#5EE8AA" },
    { x: 41, y: 4.7, lean: -8, color: "#FF926B" },
    { x: 50, y: 5.9, lean: 0, color: "#FF8AC4" },
    { x: 59, y: 4.7, lean: 8, color: "#FFD64F" },
    { x: 71, y: 4.4, lean: -8, color: "#5EE8AA" },
    { x: 83, y: 6.1, lean: -4, color: "#FF926B" },
    { x: 95, y: 2.6, lean: 8, color: "#FF8AC4" },
];

const LIGHTS = [
    '<svg class="post-lights" aria-hidden="true" viewBox="0 0 100 14">',
    '<path class="post-wire" d="M-1 0 Q17 11.5 35 2.5 Q50 9 65 2.5 Q83 11.5 101 0"/>',
    ...BULBS.map(({ x, y, lean, color }, index) => [
        `<g transform="translate(${x} ${y}) rotate(${lean})">`,
        `<path d="M0 .9 C2.7 1.2 2.5 4.6 0 6.6 C-2.5 4.6 -2.7 1.2 0 .9Z" fill="${color}" stroke="#1A1418" stroke-width=".5" stroke-linejoin="round"/>`,
        `<path class="post-glint" d="M-1 2.3 Q-1.2 3.3 -.7 4.1" style="animation-delay:${(-(index * 0.7) % 2.8).toFixed(1)}s"/>`,
        '<rect x="-1" y="-.5" width="2" height="1.8" rx=".5" fill="#1A1418"/></g>',
    ].join("")),
    "</svg>",
].join("");

/** One line per month: `Feb | what happened`. */
function months(text: string, renderInline: RenderInline): string {
    const items = text.trim().split("\n").map((line) => {
        const [month, ...rest] = line.split("|");
        if (!rest.length) throw new Error(`A months line must be "Month | text": ${line}`);
        return `<li><span class="post-month">${renderInline(month.trim())}</span><span>${renderInline(rest.join("|").trim())}</span></li>`;
    });
    return `<ul class="post-months">${items.join("")}</ul>\n`;
}

/** A card under Christmas lights: its title, its text and its handwritten last line, one per line. */
function christmas(text: string, renderInline: RenderInline): string {
    const lines = text.trim().split("\n");
    if (lines.length !== 3) throw new Error("A christmas block has three lines: title, text and sign-off");
    const [title, message, signOff] = lines.map((line) => renderInline(line.trim()));
    return `<section class="post-christmas"><div>${LIGHTS}<h2>${title}</h2><p>${message}</p><p class="post-sign-off">${signOff}</p></div></section>\n`;
}

export const POST_BLOCKS: Record<string, (text: string, renderInline: RenderInline) => string> = { months, christmas };
