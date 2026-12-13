import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';

/** Holds a key down for a while, like a player walking. */
async function walk(page: Page, key: string, ms: number) {
  await page.keyboard.down(key);
  await page.waitForTimeout(ms);
  await page.keyboard.up(key);
}

test('a new reader creates a character, reads in the cabin, finishes a quest and levels up', async ({
  page,
}) => {
  await page.goto('./');

  // 1. Create a character
  const creator = page.getByRole('dialog', { name: 'Create your traveler' });
  await expect(creator).toBeVisible();
  await page.getByRole('button', { name: 'Start your journey' }).click();
  await expect(
    page.getByText('Choose a name so the villagers know what to call you.'),
  ).toBeVisible();
  await page.getByLabel('Your name').fill('Juniper');
  await page.getByRole('radio', { name: 'Long braid' }).check();
  await page.getByRole('button', { name: 'Start your journey' }).click();
  await expect(creator).toBeHidden();

  // Olive the owl says hello; Escape closes the conversation
  const owl = page.getByRole('dialog', { name: 'Olive the Owl' });
  await expect(owl).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(owl).toBeHidden();

  // 2. Walk to the cabin door (just north of where you start) and go in
  await walk(page, 'w', 150);
  await expect(
    page.getByRole('status').filter({ hasText: 'Press E to enter My Cabin' }),
  ).toBeVisible();
  await page.keyboard.press('e');
  await page.waitForTimeout(600);

  // 3. Walk to the desk and log 80 pages of the book on it
  await walk(page, 'w', 1050);
  await expect(page.getByText('Press E to read at your desk')).toBeVisible();
  await page.keyboard.press('e');
  const desk = page.getByRole('dialog', { name: 'My Cabin · Your desk' });
  await expect(desk).toBeVisible();
  await desk.getByLabel('Pages read').fill('80');
  await desk.getByRole('button', { name: 'Log pages' }).click();
  await expect(desk.getByText('Page 168 of 260')).toBeVisible();
  await desk.getByRole('button', { name: 'Back to the village' }).click();
  // Wait until the window has really closed before using game keys again
  await expect(desk).toBeHidden();
  await expect(page.getByText('Press E to enter My Cabin')).toBeVisible();

  // 4. The daily quest is done: claim it in the quest log
  await page.keyboard.press('j');
  const log = page.getByRole('dialog', { name: 'Quest log' });
  await expect(log).toBeVisible();
  await log.getByRole('button', { name: 'Claim reward' }).first().click();

  // 5. 80 XP from pages + 25 XP from the quest = level 2
  const levelUp = page.getByRole('dialog', { name: 'Level up!' });
  await expect(levelUp).toBeVisible();
  await expect(levelUp.getByText('Lakeside is open.')).toBeVisible();
  await expect(levelUp.getByRole('link', { name: /Project Gutenberg/ })).toHaveAttribute(
    'href',
    'https://www.gutenberg.org/ebooks/11',
  );
  await levelUp.getByRole('button', { name: 'Keep reading' }).click();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('region', { name: 'Your progress' })).toContainText('2');

  // The progress is saved: after a reload there is no character creator, and Alice is on the list
  await page.reload();
  await expect(page.getByRole('dialog', { name: 'Create your traveler' })).toBeHidden();
  await page.goto('./simple.html');
  await expect(page.locator('#list')).toContainText("Alice's Adventures in Wonderland");
});

test('the game and the simple page have no automatic accessibility violations', async ({
  page,
}) => {
  await page.goto('./');
  await page.getByLabel('Your name').fill('Wren');
  await page.getByRole('button', { name: 'Start your journey' }).click();
  await page.keyboard.press('Escape');
  const game = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa']).analyze();
  expect(game.violations).toEqual([]);

  await page.goto('./simple.html');
  await expect(
    page.getByRole('heading', { name: 'Your reading, without the village' }),
  ).toBeVisible();
  const simple = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa']).analyze();
  expect(simple.violations).toEqual([]);
});

test('the first Tab stop skips the village', async ({ page }) => {
  await page.goto('./');
  await page.getByLabel('Your name').fill('Rowan');
  await page.getByRole('button', { name: 'Start your journey' }).click();
  await page.keyboard.press('Escape');
  await page.waitForTimeout(1500); // let the save finish before reloading
  await page.reload();
  await page.keyboard.press('Tab');
  await expect(
    page.getByRole('link', { name: 'Skip the village: use the simple page' }),
  ).toBeFocused();
});
