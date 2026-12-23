import { expect, test, type Page } from '@playwright/test';

const apiBaseUrl = process.env.CIRCLE_E2E_API_URL || 'http://127.0.0.1:3305';
const SLOW_RESPONSE_MS = 3_000;
/** Must stay well below SLOW_RESPONSE_MS: the card has to move before the server answers. */
const IMMEDIATE_MS = 1_000;

function column(page: Page, name: string) {
   return page
      .getByRole('region', { name: 'Issues board' })
      .locator('div.flex-shrink-0')
      .filter({ has: page.getByText(name, { exact: true }) });
}

function card(page: Page, columnName: string, identifier: string) {
   return column(page, columnName).locator(`[data-issue-selection-id="${identifier}"]`);
}

test.beforeEach(async ({ page, request }) => {
   const sessionResponse = await request.get(`${apiBaseUrl}/circle/api/__e2e/session`);
   expect(sessionResponse.ok()).toBeTruthy();
   const session = await sessionResponse.json();
   await page.context().addCookies([
      {
         name: 'accessToken',
         value: encodeURIComponent(session.token),
         url: 'http://127.0.0.1:3001',
      },
      {
         name: 'currentUser',
         value: encodeURIComponent(JSON.stringify(session.user)),
         url: 'http://127.0.0.1:3001',
      },
   ]);
   await page.addInitScript(() => {
      localStorage.setItem(
         'view-storage',
         JSON.stringify({ state: { viewType: 'grid' }, version: 0 })
      );
      localStorage.setItem(
         'display-settings',
         JSON.stringify({ state: { grouping: 'status', showEmptyColumns: true }, version: 0 })
      );
   });
   await page.goto('/e2e/issue-bulk');
});

// The database is shared with the other specs, so put every card back.
test.afterEach(async ({ request }) => {
   const { token } = await (await request.get(`${apiBaseUrl}/circle/api/__e2e/session`)).json();
   for (const identifier of ['ENG-1', 'ENG-2', 'ENG-3', 'ENG-4']) {
      const response = await request.patch(`${apiBaseUrl}/circle/api/issues/${identifier}`, {
         headers: { Authorization: `Bearer ${token}` },
         data: { statusId: 'status-todo', projectId: null },
      });
      expect(response.ok()).toBeTruthy();
   }
});

test('moves a card that is dropped on top of another card', async ({ page }) => {
   await card(page, 'Todo', 'ENG-1').dragTo(column(page, 'In Progress'));
   await expect(card(page, 'In Progress', 'ENG-1')).toBeVisible();

   const persisted = page.waitForResponse(
      (response) => response.request().method() === 'PATCH' && response.url().endsWith('issue-2')
   );
   await card(page, 'Todo', 'ENG-2').dragTo(card(page, 'In Progress', 'ENG-1'));

   expect((await persisted).ok()).toBeTruthy();
   await expect(card(page, 'In Progress', 'ENG-2')).toBeVisible();
   await expect(card(page, 'Todo', 'ENG-2')).toHaveCount(0);
});

test('clears the project when a card is dropped on the No project column', async ({
   page,
   request,
}) => {
   const { token } = await (await request.get(`${apiBaseUrl}/circle/api/__e2e/session`)).json();
   const assigned = await request.patch(`${apiBaseUrl}/circle/api/issues/ENG-1`, {
      headers: { Authorization: `Bearer ${token}` },
      data: { projectId: 'project-test' },
   });
   expect(assigned.ok()).toBeTruthy();
   await page.addInitScript(() => {
      localStorage.setItem(
         'display-settings',
         JSON.stringify({ state: { grouping: 'project', showEmptyColumns: true }, version: 0 })
      );
   });
   await page.reload();

   const inNoProject = card(page, 'No project', 'ENG-1');
   await expect(card(page, 'No project', 'ENG-2')).toBeVisible();
   await expect(inNoProject).toHaveCount(0);
   const persisted = page.waitForResponse((response) => response.request().method() === 'PATCH');
   await page
      .locator('[data-issue-selection-id="ENG-1"]')
      .dragTo(card(page, 'No project', 'ENG-2'));

   expect((await persisted).ok()).toBeTruthy();
   await page.reload();
   await expect(inNoProject).toBeVisible();
});

test('moves a dropped card immediately and keeps it there once persisted', async ({ page }) => {
   await expect(card(page, 'Todo', 'ENG-1')).toBeVisible();
   await page.route('**/issues/*', async (route) => {
      if (route.request().method() === 'PATCH') {
         await new Promise((resolve) => setTimeout(resolve, SLOW_RESPONSE_MS));
      }
      await route.continue();
   });

   const persisted = page.waitForResponse((response) => response.request().method() === 'PATCH');
   await card(page, 'Todo', 'ENG-1').dragTo(column(page, 'In Progress'));

   await expect(card(page, 'In Progress', 'ENG-1')).toBeVisible({ timeout: IMMEDIATE_MS });
   await expect(card(page, 'Todo', 'ENG-1')).toHaveCount(0);

   expect((await persisted).ok()).toBeTruthy();
   await page.reload();
   await expect(card(page, 'In Progress', 'ENG-1')).toBeVisible();
});

test('returns a dropped card to its column when the server rejects the move', async ({ page }) => {
   await expect(card(page, 'Todo', 'ENG-2')).toBeVisible();
   await page.route('**/issues/*', async (route) => {
      if (route.request().method() !== 'PATCH') return route.continue();
      await new Promise((resolve) => setTimeout(resolve, SLOW_RESPONSE_MS));
      await route.fulfill({
         status: 400,
         contentType: 'application/json',
         headers: {
            'access-control-allow-origin': 'http://127.0.0.1:3001',
            'access-control-allow-credentials': 'true',
         },
         body: JSON.stringify({ message: 'Move rejected' }),
      });
   });

   await card(page, 'Todo', 'ENG-2').dragTo(column(page, 'In Progress'));

   await expect(card(page, 'In Progress', 'ENG-2')).toBeVisible({ timeout: IMMEDIATE_MS });
   await expect(card(page, 'Todo', 'ENG-2')).toBeVisible();
   await expect(card(page, 'In Progress', 'ENG-2')).toHaveCount(0);
   await expect(page.getByText('Move rejected')).toBeVisible();
});

test('keeps both cards in place when two moves overlap', async ({ page }) => {
   await expect(card(page, 'Todo', 'ENG-3')).toBeVisible();
   await page.route('**/issues/*', async (route) => {
      if (route.request().method() === 'PATCH') {
         const isSecondMove = route.request().url().endsWith('issue-4');
         await new Promise((resolve) => setTimeout(resolve, isSecondMove ? SLOW_RESPONSE_MS : 500));
      }
      await route.continue();
   });
   const secondPersisted = page.waitForResponse(
      (response) => response.request().method() === 'PATCH' && response.url().endsWith('issue-4')
   );

   await card(page, 'Todo', 'ENG-3').dragTo(column(page, 'In Progress'));
   await card(page, 'Todo', 'ENG-4').dragTo(column(page, 'In Progress'));
   await expect(card(page, 'In Progress', 'ENG-4')).toBeVisible({ timeout: IMMEDIATE_MS });

   // The first move settles while the second is still in flight; its refetch must
   // not put the second card back in the old column.
   let returnedToTodo = false;
   let settled = false;
   void secondPersisted.then(() => (settled = true));
   while (!settled) {
      if ((await card(page, 'Todo', 'ENG-4').count()) > 0) returnedToTodo = true;
      await page.waitForTimeout(50);
   }
   expect(returnedToTodo).toBe(false);
   await expect(card(page, 'In Progress', 'ENG-3')).toBeVisible();
   await expect(card(page, 'In Progress', 'ENG-4')).toBeVisible();
});
