import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { filesOfPart } from '../../e2e/parts.mjs';

const specs = fs.readdirSync(new URL('../../e2e', import.meta.url)).filter((file) => file.endsWith('.spec.ts'));

test('the four E2E parts run every spec exactly once, a new one included', () => {
    const files = [...specs, 'a-new-page.spec.ts'];
    const parts = ['1/4', '2/4', '3/4', '4/4'].map((part) => filesOfPart(files, part));

    assert.deepEqual(parts.flat().sort(), files.sort());
    assert.ok(parts.every((part) => part.length > 0));
});

test('an invalid E2E part stops the run instead of skipping files', () => {
    for (const part of ['0/4', '5/4', '1', 'x/4', '']) assert.throws(() => filesOfPart(specs, part), /Invalid part/);
});
