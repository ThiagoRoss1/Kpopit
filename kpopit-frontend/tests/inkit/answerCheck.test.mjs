import test from 'node:test';
import assert from 'node:assert/strict';
import { isAnswer } from '../../src/features/inkit/answerCheck.ts';

// The same vector as the backend's test_answer_check_matches_the_frontend.
const CHECK = { salt: '00ff', hash: 'a4818b44675e4485803cf94abb357f54cc0eb68812eaa513af32aed9cc73d2a7' };

test('only the answer matches the day\'s hash', async () => {
    assert.equal(await isAnswer(CHECK, 42), true);
    assert.equal(await isAnswer(CHECK, 4), false);
    assert.equal(await isAnswer(CHECK, 420), false);
});

test('without a check the page can\'t tell and waits for the server', async () => {
    assert.equal(await isAnswer(undefined, 42), null);
    assert.equal(await isAnswer(null, 42), null);
});
