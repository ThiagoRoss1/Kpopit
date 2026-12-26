import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { isAllowedImage, loadPost, loadPosts, parseFrontmatter, readMinutes, renderMarkdown } from '../../src/utils/markdown.ts';
import { postImageUrl } from '../../src/utils/posts.ts';

const FRONTEND = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const BLOG = path.join(FRONTEND, 'content/blog');
const BUCKET = 'https://images.example.com';

const post = (fields, body = 'Body text') =>
    `---\n${Object.entries(fields).map(([k, v]) => `${k}: ${v}`).join('\n')}\n---\n${body}`;
const FIELDS = {
    title: '"Hello"', date: '2026-10-23', description: 'A post',
    image: '/blog/hello/thumb.png', imageAlt: 'A thumbnail', tag: 'Dev log',
};

test('frontmatter gives title, date, description, image, imageAlt, tag and pinned; the rest is the body', () => {
    const { data, body } = parseFrontmatter(post(FIELDS));
    assert.deepEqual(data, {
        title: 'Hello', date: '2026-10-23', description: 'A post', image: '/blog/hello/thumb.png', imageAlt: 'A thumbnail',
        tag: 'Dev log', pinned: false,
    });
    assert.equal(body, 'Body text');
});

test('a post without a required field, with a bad date or a foreign thumbnail is rejected', () => {
    assert.throws(() => parseFrontmatter('no frontmatter'), /frontmatter/);
    for (const key of Object.keys(FIELDS)) {
        const { [key]: _, ...rest } = FIELDS;
        assert.throws(() => parseFrontmatter(post(rest)), new RegExp(`"${key}"`));
    }
    assert.throws(() => parseFrontmatter(post({ ...FIELDS, date: '23/10' })), /YYYY-MM-DD/);
    assert.throws(() => parseFrontmatter(post({ ...FIELDS, image: 'https://other.example/x.png' }), { imageOrigin: BUCKET }), /image/);
    assert.equal(parseFrontmatter(post({ ...FIELDS, image: `${BUCKET}/x.png` }), { imageOrigin: BUCKET }).data.image, `${BUCKET}/x.png`);
});

test('a post can name a drawn cover and still keeps its image for link previews', () => {
    const { data } = parseFrontmatter(post({ ...FIELDS, cover: 'patch-banner' }));
    assert.equal(data.cover, 'patch-banner');
    assert.equal(data.image, '/blog/hello/thumb.png');
    assert.throws(() => parseFrontmatter(post({ ...FIELDS, cover: 'nope' })), /cover must be one of/);
});

test('tag must be a known one and pinned must be true or false (default false)', () => {
    for (const tag of ['Update', 'Dev log', 'Thoughts', 'News']) assert.equal(parseFrontmatter(post({ ...FIELDS, tag })).data.tag, tag);
    assert.throws(() => parseFrontmatter(post({ ...FIELDS, tag: 'update' })), /tag must be one of/);
    assert.throws(() => parseFrontmatter(post({ ...FIELDS, tag: 'Gossip' })), /tag must be one of/);
    assert.equal(parseFrontmatter(post({ ...FIELDS, pinned: 'true' })).data.pinned, true);
    assert.equal(parseFrontmatter(post({ ...FIELDS, pinned: 'false' })).data.pinned, false);
    assert.throws(() => parseFrontmatter(post({ ...FIELDS, pinned: 'yes' })), /pinned must be true or false/);
});

test('read time is words / 200 rounded up, at least a minute, ignoring Markdown syntax and URLs', () => {
    assert.equal(readMinutes('one two'), 1);
    assert.equal(readMinutes(Array(200).fill('word').join(' ')), 1);
    assert.equal(readMinutes(Array(201).fill('word').join(' ')), 2);
    assert.equal(readMinutes(`## ${Array(399).fill('w').join(' ')} [link](https://example.com/a/very/long/url)`), 2);
    assert.equal(loadPost('/content/blog/x.md', post(FIELDS, Array(450).fill('w').join(' '))).readMinutes, 3);
});

test('images are allowed only from site paths or the image bucket', () => {
    assert.ok(isAllowedImage('/blog/a/b.png'));
    assert.ok(isAllowedImage(`${BUCKET}/a.png`, BUCKET));
    for (const src of ['//evil.example/a.png', '/\\evil.example/a.png', 'https://evil.example/a.png',
        `${BUCKET}.evil.example/a.png`, 'javascript:alert(1)', 'data:image/png;base64,AAAA', 'blog/a.png']) {
        assert.ok(!isAllowedImage(src, BUCKET), src);
    }
    assert.ok(!isAllowedImage(`${BUCKET}/a.png`), 'no bucket configured');

    const html = renderMarkdown(`![ok](/blog/a/b.png) ![cdn](${BUCKET}/c.png) ![nope](https://evil.example/x.png)`, { imageOrigin: BUCKET });
    assert.match(html, /<img src="\/blog\/a\/b.png" alt="ok"/);
    assert.match(html, /<img src="https:\/\/images.example.com\/c.png" alt="cdn"/);
    assert.ok(!html.includes('evil.example'));
    assert.match(html, / nope<\/p>$/);
});

test('raw HTML in a post is escaped and unsafe links stay text', () => {
    const html = renderMarkdown('<script>alert(1)</script>\n\nHi <img src=x onerror=alert(1)> [x](javascript:alert(1)) [y](http://plain.example)\n\n<div>block</div>');
    for (const raw of ['<script>', '<img src=x', '<div>', 'href="javascript', 'href="http://']) assert.ok(!html.includes(raw), raw);
    assert.ok(html.includes('&lt;script&gt;'));
    assert.ok(html.includes('&lt;div&gt;block&lt;/div&gt;'));
});

test('headings, paragraphs, lists, marks, code, links, blockquotes and tables render', () => {
    const html = renderMarkdown([
        '# Title', '', 'Some **bold** and *it* `c<d>`', '', '- one', '- [two](/idols)', '', '1. first', '2. [site](https://x.com)',
        '', '> quoted', '', '```', '<tag>', '```', '', '| a | b |', '|---|---|', '| 1 | 2 |',
    ].join('\n'));
    for (const part of ['<h2>Title</h2>', '<strong>bold</strong>', '<em>it</em>', '<code>c&lt;d&gt;</code>',
        '<ul>', '<a href="/idols">two</a>', '<ol>', '<a href="https://x.com">site</a>', '<blockquote>',
        '<pre><code>&lt;tag&gt;', '<table>', '<th>a</th>', '<td>2</td>']) {
        assert.ok(html.includes(part), part);
    }
});

test('posts come newest first', () => {
    const posts = loadPosts({
        '/content/blog/a.md': post({ ...FIELDS, date: '2026-01-02' }),
        '/content/blog/b.md': post({ ...FIELDS, date: '2026-03-01' }),
        '/content/blog/c.md': post({ ...FIELDS, date: '2025-12-31' }),
    });
    assert.deepEqual(posts.map((p) => p.slug), ['b', 'a', 'c']);
});

test('the post thumbnail becomes an absolute og:image URL', () => {
    assert.equal(postImageUrl({ image: '/blog/a/t.png' }), 'https://kpopit.net/blog/a/t.png');
    assert.equal(postImageUrl({ image: `${BUCKET}/t.png` }), `${BUCKET}/t.png`);
});

test('the blog posts in the repo parse and their thumbnails exist', () => {
    const sources = Object.fromEntries(fs.readdirSync(BLOG).filter((f) => f.endsWith('.md'))
        .map((f) => [`/content/blog/${f}`, fs.readFileSync(path.join(BLOG, f), 'utf8')]));
    const posts = loadPosts(sources);
    assert.ok(posts.length >= 1);
    for (const p of posts) {
        assert.ok(p.title && p.description && p.imageAlt && p.html.includes('<'));
        // Bucket images (cdn:) stay bucket paths without a bucket URL; site images must exist.
        for (const [, src] of p.html.matchAll(/<img src="(\/blog\/[^"]+)"/g)) assert.ok(fs.existsSync(path.join(FRONTEND, 'public', src)), src);
        if (!p.image.startsWith('/images/')) assert.ok(fs.existsSync(path.join(FRONTEND, 'public', p.image)), p.image);
    }
});

test('cdn: images resolve to the image bucket, or stay bucket paths without one', () => {
    const md = '---\ntitle: T\ndate: 2026-01-01\ndescription: D\nimage: cdn:/images/albums/a.webp\nimageAlt: A\ntag: Update\n---\n\n![x](cdn:/images/albums/b.webp)\n';
    const withBucket = loadPost('/content/blog/2026-01-01-t.md', md, { imageOrigin: BUCKET });
    assert.equal(withBucket.image, `${BUCKET}/images/albums/a.webp`);
    assert.ok(withBucket.html.includes(`src="${BUCKET}/images/albums/b.webp"`));
    const noBucket = loadPost('/content/blog/2026-01-01-t.md', md);
    assert.equal(noBucket.image, '/images/albums/a.webp');
});

test('a paragraph that is only a link is a button, one that is only an image a captioned figure', () => {
    const html = renderMarkdown('[How it works](/how-to-play)\n\n![A cover](/blog/a/b.png)\n\nText with [a link](/faq).');
    assert.ok(html.includes('<p class="post-cta"><a href="/how-to-play">How it works<svg'));
    assert.ok(html.includes('<figure><img src="/blog/a/b.png" alt="A cover" loading="lazy" draggable="false"><figcaption>A cover</figcaption></figure>'));
    assert.ok(html.includes('<p>Text with <a href="/faq">a link</a>.</p>'));
});

test('an image with its size opens in a new tab, and several in one paragraph become a row', () => {
    const one = renderMarkdown('![Alt](/blog/a/w.webp "1200x800 A caption.")');
    assert.equal(one, '<figure><a class="post-shot pp-focus" href="/blog/a/w.webp" target="_blank" rel="noopener" draggable="false">'
        + '<img src="/blog/a/w.webp" alt="Alt" width="1200" height="800" loading="lazy" draggable="false"></a><figcaption>A caption.</figcaption></figure>');

    const row = renderMarkdown('![Wide](/blog/a/w.webp "1200x800")\n![Tall](/blog/a/t.webp "400x800")');
    assert.match(row, /^<div class="post-photos"><figure style="--ratio:1.500">.*<figure style="--ratio:0.500">.*<\/div>$/);
    assert.ok(!row.includes('figcaption'));

    const foreign = renderMarkdown('![a](/blog/a/w.webp "1200x800") ![b](https://evil.example/x.png "400x800")');
    assert.ok(!foreign.includes('post-photos') && !foreign.includes('evil.example'));
});

test('months and christmas blocks are drawn, still escape HTML, and fail on a bad line', () => {
    const months = renderMarkdown('```months\nFeb | [Blurry](/blog/x), <b>new</b>\n```');
    assert.ok(months.includes('<span class="post-month">Feb</span><span><a href="/blog/x">Blurry</a>, &lt;b&gt;new&lt;/b&gt;</span>'));
    assert.throws(() => renderMarkdown('```months\nno month\n```'), /Month \| text/);

    assert.match(renderMarkdown('```christmas\nHi\nText\nBye\n```'), /<h2>Hi<\/h2><p>Text<\/p><p class="post-sign-off">Bye<\/p>/);
    assert.throws(() => renderMarkdown('```christmas\nHi\n```'), /three lines/);
});
