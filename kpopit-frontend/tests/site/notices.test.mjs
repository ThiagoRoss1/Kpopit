import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { loadNotice } from '../../src/utils/markdown.ts';
import { closeNotice, currentNotice, isNoticeClosed, newYorkToday } from '../../src/utils/notices.ts';

const FOLDER = new URL('../../content/notices/', import.meta.url);
const FIELDS = { title: 'Hello', until: '2027-01-31', button: 'Open', href: '/blog' };
const source = (fields) => `---\n${Object.entries(fields).map(([key, value]) => `${key}: ${value}`).join('\n')}\n---\nSome **text** <b>raw</b>`;

test('every notice file in the repo is valid', () => {
    for (const name of fs.readdirSync(FOLDER)) {
        assert.ok(loadNotice(name, fs.readFileSync(new URL(name, FOLDER), 'utf8')).html);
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
    assert.throws(() => loadNotice('a.md', source({ ...FIELDS, until: 'soon' })), /YYYY-MM-DD/);
    assert.throws(() => loadNotice('a.md', source({ ...FIELDS, href: 'https://other.example' })), /site path/);
    assert.throws(() => loadNotice('a.md', source({ ...FIELDS, cover: 'nope' })), /cover must be one of/);
    assert.throws(() => loadNotice('a.md', source({ ...FIELDS, image: 'https://other.example/x.png' })), /image/);
});

test('the newest notice shows through its last day in New York, then the next newest', () => {
    const older = { id: '2026-12-a', until: '2027-02-28' };
    const newer = { id: '2027-01-b', until: '2027-01-31' };

    assert.equal(currentNotice([older, newer], '2027-01-31'), newer);
    assert.equal(currentNotice([older, newer], '2027-02-01'), older);
    assert.equal(currentNotice([older, newer], '2027-03-01'), null);
    assert.equal(newYorkToday(new Date('2027-02-01T04:59:00Z')), '2027-01-31');
    assert.equal(newYorkToday(new Date('2027-02-01T05:00:00Z')), '2027-02-01');
});

test('closing a notice hides that one only, even with storage blocked', () => {
    // Node has no localStorage here: the reads and writes throw, as in a browser that blocks it.
    closeNotice('2026-12-a');
    assert.equal(isNoticeClosed('2026-12-a'), true);
    assert.equal(isNoticeClosed('2027-01-b'), false);
});
