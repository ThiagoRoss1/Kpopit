import test from 'node:test';
import assert from 'node:assert/strict';
import { isAnswer } from '../../src/utils/answerCheck.ts';

// The same vector as the backend's test_answer_check_matches_the_frontend.
const CHECK = { salt: '00ff00ff00ff00ff00ff00ff00ff00ff', hash: 'ed28337ab634a1fa4fa83bac4225d36d2c836c90146bb054d28fe78735ea1025' };

test('only the answer matches the day\'s hash', async () => {
    assert.equal(await isAnswer(CHECK, 42), true);
    assert.equal(await isAnswer(CHECK, 4), false);
    assert.equal(await isAnswer(CHECK, 420), false);
});

test('without a check the page can\'t tell and waits for the server', async () => {
    assert.equal(await isAnswer(undefined, 42), null);
    assert.equal(await isAnswer(null, 42), null);
});

test('invalid checks and unavailable Web Crypto defer to the server', async (context) => {
    assert.equal(await isAnswer({ ...CHECK, salt: 'bad' }, 42), null);
    assert.equal(await isAnswer({ ...CHECK, hash: 'z'.repeat(64) }, 42), null);
    context.mock.getter(globalThis, 'crypto', () => undefined);
    assert.equal(await isAnswer(CHECK, 42), null);
});

test('a rejected digest still lets the guess reach the server', async (context) => {
    context.mock.method(crypto.subtle, 'digest', async () => { throw new Error('Unavailable'); });
    assert.equal(await isAnswer(CHECK, 42), null);
});
