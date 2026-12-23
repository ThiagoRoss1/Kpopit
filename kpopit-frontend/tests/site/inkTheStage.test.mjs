import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { BALANCE } from '../../src/features/inkit/config.ts';
import { CHAPTERS, NOTES, patchSections, visiblePatch } from '../../src/pages/MajorPatches/InkTheStage/inkTheStageData.ts';
import { CHANGELOG } from '../../src/content/changelog.ts';

const ANSWER_LINE = "Today's answer can no longer be read from the site's network traffic.";

test('the page shows only shipped items and no empty chapter, section or group', () => {
    const patch = visiblePatch();
    const shown = [
        ...patch.chapters.flatMap((chapter) => [chapter, ...chapter.stops]),
        ...patch.medium.flatMap((section) => [section, ...section.cards]),
        ...patch.more.flatMap((group) => group.items),
        ...patch.notes.flatMap((group) => group.lines),
    ];
    assert.ok(shown.every((item) => item.ship === 'yes'));
    for (const chapter of patch.chapters) assert.ok(chapter.stops.length > 0);
    for (const group of patch.notes) assert.ok(group.lines.length > 0);
    assert.ok(!patch.notes.flatMap((group) => group.lines).some((line) => line.txt === ANSWER_LINE));
});

test('the answer line stays in the data as planned until every mode keeps the answer server-side', () => {
    const security = NOTES.find((group) => group.t === 'Security');
    assert.equal(security.lines.find((line) => line.txt === ANSWER_LINE).ship, 'planned');
    assert.equal(security.lines[0].txt, 'Your player ID no longer appears in page addresses.');
});

test('the InkIt tools line reads its rounds from the InkIt config', () => {
    const tools = CHAPTERS.find((chapter) => chapter.id === 'inkit').stops.find((stop) => stop.t === 'New tools as you guess');
    assert.match(tools.p, new RegExp(`pen unlocks at round ${BALANCE.tools.pen.unlockRound} and paint at round ${BALANCE.tools.paint.unlockRound}\\.`));
});

test('the section nav lists every chapter, the redesign, More and the notes once', () => {
    const sections = patchSections(visiblePatch());
    const ids = sections.map((section) => section.id);
    assert.equal(new Set(ids).size, ids.length);
    for (const id of ['inkit', 'xp', 'calendar', 'profile', 'redesign', 'draw', 'follows', 'pages', 'more', 'notes']) assert.ok(ids.includes(id), id);
    assert.equal(ids.at(-1), 'notes');
});

test('the 2.0 changelog entry links to the patch page and to an existing post', () => {
    const entry = CHANGELOG.find((item) => item.page?.to === '/ink-the-stage');
    assert.ok(entry);
    assert.ok(fs.existsSync(new URL(`../../content/blog/${entry.post}.md`, import.meta.url)));
});
