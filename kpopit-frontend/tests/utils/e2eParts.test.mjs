import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { PARTS, filesOfPart } from '../../e2e/parts.mjs';

const specs = fs.readdirSync(new URL('../../e2e', import.meta.url)).filter((file) => file.endsWith('.spec.ts'));
const workflow = fs.readFileSync(new URL('../../../.github/workflows/ci.yml', import.meta.url), 'utf8');

test('the E2E parts run every spec exactly once, a new one included', () => {
    const files = [...specs, 'a-new-page.spec.ts'];
    const parts = Object.keys(PARTS).map((part) => filesOfPart(files, part));

    assert.deepEqual(parts.flat().sort(), files.sort());
});

test('every spec named in a part exists and is named once', () => {
    const named = Object.values(PARTS).flat().map((spec) => `${spec}.spec.ts`);

    assert.equal(new Set(named).size, named.length);
    assert.deepEqual(named.filter((file) => !specs.includes(file)), []);
});

test('CI runs every part', () => {
    const inWorkflow = [...workflow.matchAll(/- part: (\S+)/g)].map((match) => match[1]);

    assert.deepEqual(inWorkflow.sort(), Object.keys(PARTS).sort());
});

test('an invalid E2E part stops the run instead of skipping files', () => {
    for (const part of ['1/4', 'game', 'toString', '']) assert.throws(() => filesOfPart(specs, part), /Invalid part/);
});
