import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { loadNotice } from '../../src/utils/markdown.ts';
import { closeNotice, currentNotice, isNoticeClosed, newTagInitScript, newYorkToday, noticeInitScript } from '../../src/utils/notices.ts';

const FOLDER = new URL('../../content/notices/', import.meta.url);
const FIELDS = { format: 'popup', title: 'Hello', until: '2027-01-31', button: 'Open', href: '/blog' };
const source = (fields) => `---\n${Object.entries(fields).map(([key, value]) => `${key}: ${value}`).join('\n')}\n---\nSome **text** <b>raw</b>`;

test('every notice file in the repo is valid', () => {
    for (const name of fs.readdirSync(FOLDER)) {
        const notice = loadNotice(name, fs.readFileSync(new URL(name, FOLDER), 'utf8'));
        // Only a pop-up has a text; loadNotice rejects one in a bar.
        assert.equal(notice.html !== '', notice.format === 'popup', name);
    }
});

test('a notice needs its fields, a real date and a link inside the site', () => {
    const notice = loadNotice('content/notices/2027-01-hello.md', source(FIELDS));
    assert.equal(notice.id, '2027-01-hello');
    assert.equal(notice.html, '<p>Some <strong>text</strong> &lt;b&gt;raw&lt;/b&gt;</p>');

    for (const key of Object.keys(FIELDS)) {
        const { [key]: _, ...rest } = FIELDS;
        assert.throws(() => loadNotice('a.md', source(rest)), new RegExp(`"${key}"`));
    }
    assert.throws(() => loadNotice('a.md', source({ ...FIELDS, format: 'big' })), /format must be one of/);
    assert.throws(() => loadNotice('a.md', source({ ...FIELDS, format: 'bar' })), /only its title and button/);
    assert.throws(() => loadNotice('a.md', source({ ...FIELDS, until: 'soon' })), /YYYY-MM-DD/);
    assert.throws(() => loadNotice('a.md', source({ ...FIELDS, href: 'https://other.example' })), /site path/);
    assert.throws(() => loadNotice('a.md', source({ ...FIELDS, cover: 'nope' })), /cover must be one of/);
    assert.throws(() => loadNotice('a.md', source({ ...FIELDS, image: 'https://other.example/x.png' })), /image/);
});

test('each format shows its newest notice through its last day in New York, then the next newest', () => {
    const older = { id: '2026-12-a', format: 'popup', until: '2027-02-28' };
    const newer = { id: '2027-01-b', format: 'popup', until: '2027-01-31' };
    const bar = { id: '2027-01-c', format: 'bar', until: '2027-01-31' };
    const all = [older, bar, newer];

    assert.equal(currentNotice(all, 'popup', '2027-01-31'), newer);
    assert.equal(currentNotice(all, 'bar', '2027-01-31'), bar);
    assert.equal(currentNotice(all, 'popup', '2027-02-01'), older);
    assert.equal(currentNotice(all, 'popup', '2027-03-01'), null);
    assert.equal(newYorkToday(new Date('2027-02-01T04:59:00Z')), '2027-01-31');
    assert.equal(newYorkToday(new Date('2027-02-01T05:00:00Z')), '2027-02-01');
});

test('closing a notice hides that one only, even with storage blocked', () => {
    // Node has no localStorage here: the reads and writes throw, as in a browser that blocks it.
    closeNotice('2026-12-a');
    assert.equal(isNoticeClosed('2026-12-a'), true);
    assert.equal(isNoticeClosed('2027-01-b'), false);
});

test('closing a second notice keeps the first one closed, and the head script hides only a closed or ended bar', () => {
    const stored = new Map();
    globalThis.localStorage = { getItem: (key) => stored.get(key) ?? null, setItem: (key, value) => stored.set(key, value) };
    const hides = (notice) => {
        const document = { documentElement: { dataset: {} } };
        new Function('document', noticeInitScript(notice))(document);
        return document.documentElement.dataset.noticeBar === 'off';
    };

    try {
        closeNotice('first');
        closeNotice('second');
        assert.deepEqual([...stored.values()], ['first,second']);
        assert.equal(hides({ id: 'first', until: '9999-12-31' }), true);
        assert.equal(hides({ id: 'third', until: '9999-12-31' }), false);
        assert.equal(hides({ id: 'third', until: '2020-01-01' }), true);
    } finally {
        delete globalThis.localStorage;
    }
});

test("the home page's NEW tag and the About menu's patch row end with the notice, and are off without one", () => {
    const hides = (notice) => {
        const document = { documentElement: { dataset: {} } };
        new Function('document', newTagInitScript(notice))(document);
        return document.documentElement.dataset.inkitNew === 'off';
    };

    assert.equal(hides({ until: '9999-12-31' }), false);
    assert.equal(hides({ until: '2020-01-01' }), true);
    assert.equal(hides(undefined), true);
});
