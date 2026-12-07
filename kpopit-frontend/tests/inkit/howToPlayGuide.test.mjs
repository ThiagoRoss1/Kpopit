import test from 'node:test';
import assert from 'node:assert/strict';
import { BALANCE } from '../../src/features/inkit/config.ts';
import { InkItSheet, inkForRound } from '../../src/features/inkit/engine.ts';
import {
    CHART_ROUNDS, REPLAY_ROUNDS, WIN_INK_SHARE, drawnSheet, hintCards, howToSteps, inkBars, inkFacts, spendCards,
    spendIntro, startRound, toolCards, toolForRound, unlockToast,
} from '../../src/pages/HowToPlay/inkItGuideData.ts';

const texts = (exact) => [
    ...howToSteps(exact).map((step) => step.text),
    ...inkFacts(exact).flatMap((fact) => [fact.big, fact.text]),
    spendIntro(exact),
    ...spendCards(exact).map((card) => card.text),
    ...hintCards(exact).map((card) => card.text),
    ...toolCards(exact).flatMap((card) => [card.brush, card.cost]),
].join(' ');

test('the copy quotes the InkIt config', () => {
    const copy = texts(true);
    const { mouse, touch } = BALANCE.input;

    for (const value of [
        inkForRound(1), BALANCE.lateInk.perRound, BALANCE.lateInk.max.toLocaleString('en-US'), BALANCE.drainPerSecond,
        `${mouse.maxSpeedCost}×`, `${touch.maxSpeedCost}×`, `${touch.holdGraceMs}ms`, `+${BALANCE.hint1.bonusInk}`,
        `round ${BALANCE.tools.pen.unlockRound}`, `round ${BALANCE.tools.paint.unlockRound}`,
    ]) {
        assert.ok(copy.includes(String(value)), `copy is missing ${value}`);
    }

    for (const card of toolCards(true)) {
        assert.ok(card.brush.includes(`(${BALANCE.tools[card.tool].radius})`));
        assert.equal(card.cost, `Ink ×${BALANCE.tools[card.tool].cost}`);
    }

    assert.deepEqual(hintCards(true).map((card) => card.when), [`Round ${BALANCE.hint1.fromRound}`, `Round ${BALANCE.hint2.fromRound}`]);
});

test('the wording without numbers drops every balance number (unlock rounds stay)', () => {
    assert.doesNotMatch(texts(false).replace(/round \d+/g, ''), /\d/);
});

test('the chart bars are the real tank per round, then the cap', () => {
    const bars = inkBars(true);

    assert.equal(bars.length, CHART_ROUNDS + 1);
    bars.slice(0, -1).forEach((bar, index) => assert.equal(bar.value, inkForRound(index + 1).toLocaleString('en-US')));
    assert.equal(bars.at(-1).value, `${BALANCE.lateInk.max / 1000}k`);
});

test('each replay round uses the tool the game selects and announces new tools', () => {
    for (let round = 1; round <= REPLAY_ROUNDS; round++) {
        const unlocked = Object.entries(BALANCE.tools).filter(([, tool]) => round >= tool.unlockRound).map(([id]) => id);
        assert.equal(toolForRound(round), unlocked.at(-1));
    }

    assert.equal(unlockToast(1), null);
    assert.equal(unlockToast(BALANCE.tools.pen.unlockRound), 'Pen unlocked!');
    assert.equal(unlockToast(BALANCE.tools.paint.unlockRound), 'Paint unlocked!');
});

test('every replay round ends because the engine ran out of ink, the last at the win share', () => {
    const sheet = new InkItSheet();

    for (let round = 1; round <= REPLAY_ROUNDS; round++) {
        const step = startRound(sheet, round);
        let frames = 0;
        let result;
        do { result = step(1000 / 60); frames++; } while (!result.done && frames < 10_000);

        assert.equal(sheet.inkMax, inkForRound(round), `round ${round} tank`);
        if (round < REPLAY_ROUNDS) assert.equal(sheet.inkLeft, 0, `round ${round} should end out of ink`);
        else assert.ok(Math.abs(sheet.inkLeft - sheet.inkMax * (1 - WIN_INK_SHARE)) < sheet.inkMax * 0.05);
        // About a second of drawing at the calm pace: long enough to follow, short enough to wait for.
        assert.ok(frames > 20 && frames < 200, `round ${round} took ${frames} frames`);
    }
});

test('an instant redraw matches the played rounds', () => {
    const played = new InkItSheet();
    for (let round = 1; round <= 3; round++) {
        const step = startRound(played, round);
        while (!step(1000 / 60).done);
    }

    const redrawn = drawnSheet(3);
    assert.deepEqual(redrawn.masks.pen, played.masks.pen);
    assert.deepEqual(redrawn.masks.pencil, played.masks.pencil);
    assert.equal(drawnSheet(REPLAY_ROUNDS).masks.paint[0], 1);
});
