import { test, expect, ipHeader } from './support/fixtures';
import { holdGuess, openGame, searchInput, serverDate, idolsList, albumsList, escapeRe } from './support/game';
import { dailyPick, ensurePastPick } from './support/db';

const CALENDAR_ON = { CALENDAR_ENABLED: 'true' };
const minusDays = (iso: string, n: number) => {
  const d = new Date(`${iso}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() - n);
  return d.toISOString().slice(0, 10);
};

test.beforeAll(async ({ backend }) => {
  await backend.restart(0, CALENDAR_ON);
});
test.afterAll(async ({ backend }) => {
  await backend.restart(0, {});
});

test.describe('calendar @mobile', () => {
  const gameMetadata = [
    ['classic', 'Classic', 'KpopIt Classic - K-pop Idol Guessing Game'],
    ['blurry', 'Blurry', 'KpopIt Blurry - K-pop Idol Image Guessing Game'],
    ['pixelated', 'Pixelated', 'KpopIt Pixelated - K-pop Album Cover Guessing Game'],
  ] as const;

  for (const [mode, name, liveTitle] of gameMetadata) {
    test(`${name} previews a past guess and waits for confirmation before victory`, async ({ page }) => {
      await openGame(page, mode);
      const today = await serverDate(page, mode);
      const yesterday = minusDays(today, 1);
      await ensurePastPick(mode, yesterday, today);
      const id = await dailyPick(mode, yesterday);
      const entry = mode === 'pixelated'
        ? (await albumsList(page)).find((album) => album.id === id)!
        : (await idolsList(page)).find((idol) => idol.id === id)!;
      await page.goto(`/${mode}?date=${yesterday}`);

      const input = searchInput(page, mode);
      const send = async () => {
        if ('artist_name' in entry) {
          await input.fill(entry.artist_name);
          const exact = new RegExp(`^\\s*${escapeRe(entry.artist_name)}\\s*\\(${escapeRe(entry.active_group || 'Soloist')}\\)\\s*$`);
          await page.locator('li').filter({ hasText: exact }).first().click();
        } else {
          await input.fill(entry.name);
          await page.locator('li').filter({ has: page.getByText(entry.name, { exact: true }) })
            .filter({ has: page.getByText(entry.group_name, { exact: true }) }).first().click();
        }
        await input.press('Enter');
      };

      const row = page.locator(`a[href^="/${mode === 'pixelated' ? 'albums' : 'idols'}/${id}/"]`).first();
      const victory = page.getByText('Back to the calendar', { exact: true });
      const endpoint = `**/api/calendar/${mode}/${yesterday}/guess**`;
      const pending = await holdGuess(page, endpoint);
      await send();
      await expect(row).toBeVisible();
      await expect(victory).toHaveCount(0);
      await pending.release(true);
      await expect(page.getByText("That guess didn't go through. Try again.")).toBeVisible();
      await expect(row).toHaveCount(0);

      await page.route(endpoint, async (route) => {
        await new Promise((resolve) => setTimeout(resolve, 1500));
        await route.continue({ headers: { ...route.request().headers(), ...ipHeader() } });
      }, { times: 1 });
      await send();
      await expect(victory.first()).toBeVisible({ timeout: 30_000 });
    });

    test(`${name} indexes the live game and labels a past calendar day`, async ({ page }) => {
      const canonical = page.locator('head link[rel="canonical"]');
      const robots = page.locator('head meta[name="robots"]');
      const description = page.locator('head meta[name="description"]');
      const canonicalUrl = `https://kpopit.net/${mode}`;

      await openGame(page, mode);
      await expect(page).toHaveTitle(liveTitle);
      await expect(canonical).toHaveAttribute('href', canonicalUrl);
      await expect(robots).toHaveAttribute('content', 'index, follow');

      const today = await serverDate(page, mode);
      const yesterday = minusDays(today, 1);
      await ensurePastPick(mode, yesterday, today);

      const response = page.waitForResponse((reply) =>
        new URL(reply.url()).pathname === `/api/calendar/${mode}/${yesterday}` && reply.request().method() === 'GET');
      await page.goto(`/${mode}?date=${yesterday}`);
      const day = await response;
      expect(day.ok()).toBeTruthy();
      const { day_number: dayNumber } = await day.json();
      expect(dayNumber).toBeGreaterThan(0);

      await expect(page).toHaveTitle(`${name} · Day ${dayNumber} – KpopIt`);
      await expect(canonical).toHaveAttribute('href', canonicalUrl);
      await expect(robots).toHaveAttribute('content', 'noindex, follow');
      await expect(description).toHaveAttribute('content', `Play a past ${name} challenge from the KpopIt calendar.`);

      await page.goBack();
      await expect(page).toHaveTitle(liveTitle);
      await expect(robots).toHaveAttribute('content', 'index, follow');
    });
  }

  test('month view selects a day into the URL and its panel links to the past game', async ({ page, consoleErrors }) => {
    await openGame(page, 'classic');
    const today = await serverDate(page, 'classic');
    const yesterday = minusDays(today, 1);
    await ensurePastPick('classic', yesterday, today);

    await page.goto('/calendar');
    await expect(page.getByRole('heading', { name: 'Calendar', level: 1 })).toBeVisible();
    await expect(page.getByRole('tab', { name: 'Classic' })).toHaveAttribute('aria-selected', 'true');
    // Today's panel sends the player to the live game.
    await expect(page.getByRole('link', { name: 'Go to Classic' }).first()).toHaveAttribute('href', '/classic');

    // On the 1st of a month yesterday sits in the previous month's grid.
    if (yesterday.slice(0, 7) !== today.slice(0, 7)) await page.locator('button[aria-label="Previous month"]:visible').first().click();
    await page.locator(`button[data-date="${yesterday}"]:visible`).click();
    await expect(page).toHaveURL(new RegExp(`mode=classic&date=${yesterday}`));
    const play = page.getByRole('link', { name: /^Play Day \d+$/ }).first();
    await expect(play).toHaveAttribute('href', `/classic?date=${yesterday}`);
    expect(consoleErrors.list).toEqual([]);
  });

  test('timeline view lists days and flips its order', async ({ page }) => {
    await page.goto('/calendar');
    await page.getByRole('tab', { name: 'Timeline' }).click();
    await expect(page.getByRole('button', { name: /^Day 1, / })).toBeVisible();
    await page.getByRole('button', { name: 'From Day 1' }).click();
    await expect(page.getByRole('button', { name: 'From Day 1' })).toHaveAttribute('aria-pressed', 'true');
    await expect(page.getByRole('button', { name: /^Day \d+, / }).first()).toHaveAccessibleName(/^Day 1, /);
  });

  test('a deep link opens that mode and day', async ({ page }) => {
    await openGame(page, 'blurry');
    const today = await serverDate(page, 'blurry');
    const yesterday = minusDays(today, 1);
    await ensurePastPick('blurry', yesterday, today);
    await page.goto(`/calendar?mode=blurry&date=${yesterday}`);
    await expect(page.getByRole('tab', { name: 'Blurry' })).toHaveAttribute('aria-selected', 'true');
    await expect(page.getByRole('link', { name: /^Play Day \d+$/ }).first()).toHaveAttribute('href', `/blurry?date=${yesterday}`);
  });

  test("yesterday's locked pill opens the calendar on that day, and a calendar win shows there", async ({ page }) => {
    test.setTimeout(120_000);
    await openGame(page, 'classic');
    const today = await serverDate(page, 'classic');
    const yesterday = minusDays(today, 1);
    await ensurePastPick('classic', yesterday, today);
    await page.reload();

    const pill = page.getByRole('link', { name: 'Play yesterday in the calendar' });
    await expect(pill).toHaveAttribute('href', `/calendar?mode=classic&date=${yesterday}`);
    await pill.click();
    await expect(page).toHaveURL(new RegExp(`/calendar\\?mode=classic&date=${yesterday}`));

    await page.getByRole('link', { name: /^Play Day \d+$/ }).first().click();
    await expect(page).toHaveURL(new RegExp(`/classic\\?date=${yesterday}`));
    const answerId = await dailyPick('classic', yesterday);
    const idol = (await idolsList(page)).find((i) => i.id === answerId)!;
    const input = searchInput(page, 'classic');
    await input.fill(idol.artist_name);
    await page.locator('li').filter({ hasText: idol.artist_name }).first().click();
    const response = page.waitForResponse((r) => r.url().includes(`/api/calendar/classic/${yesterday}/guess`) && r.request().method() === 'POST');
    await input.press('Enter');
    expect((await response).ok()).toBeTruthy();
    await expect(page.getByText("This day's idol was")).toBeVisible();

    await page.getByRole('link', { name: 'Back to the calendar' }).click();
    await expect(page.getByText(/^Played from the calendar · /).filter({ visible: true }).first()).toBeVisible();
  });

  test("today's date in ?date= opens the live game", async ({ page }) => {
    for (const [mode, , liveTitle] of gameMetadata) {
      await openGame(page, mode);
      const today = await serverDate(page, mode);
      await page.goto(`/${mode}?date=${today}`);
      await expect(page).toHaveURL(new RegExp(`/${mode}$`));
      await expect(page).toHaveTitle(liveTitle);
    }
  });

  test('a malformed ?date= falls back to today', async ({ page }) => {
    await page.goto('/calendar?date=2026-11-0x');
    await expect(page.getByRole('link', { name: 'Go to Classic' }).first()).toBeVisible();
    await expect(page.getByText(/NaN|undefined/)).toHaveCount(0);
  });

  test("another month's grid keeps a day in the Tab order", async ({ page }) => {
    await page.goto('/calendar');
    const previous = page.locator('button[aria-label="Previous month"]:visible').first();
    test.skip(await previous.isDisabled(), 'only one month of challenges');
    await previous.click();
    await expect(page.locator('[role="group"]:visible [data-date][tabindex="0"]')).toHaveCount(1);
  });

  test('the month picker closes on Escape, outside clicks and its opener', async ({ page }) => {
    await page.goto('/calendar');
    const opener = page.locator('button[aria-haspopup="dialog"]:visible').first();
    const picker = page.getByRole('dialog', { name: 'Jump to a month...' });

    // From the keyboard, Escape hands focus back to the opener.
    await opener.focus();
    await page.keyboard.press('Enter');
    await expect(picker).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(picker).toBeHidden();
    await expect(opener).toBeFocused();

    await opener.click();
    await expect(picker).toBeVisible();
    await page.getByRole('heading', { name: 'Calendar', level: 1 }).click();
    await expect(picker).toBeHidden();

    await opener.click();
    await expect(picker).toBeVisible();
    await opener.click();
    await expect(picker).toBeHidden();
  });
});
