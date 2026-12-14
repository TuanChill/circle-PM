import { expect, test } from '@playwright/test';

const apiBaseUrl = process.env.CIRCLE_E2E_API_URL || 'http://127.0.0.1:3305';

test('selects issues in the list and persists bulk priority and assignee updates through the API', async ({
   page,
   request,
}) => {
   const sessionResponse = await request.get(`${apiBaseUrl}/circle/api/__e2e/session`);
   expect(sessionResponse.ok()).toBeTruthy();
   const session = (await sessionResponse.json()) as {
      token: string;
      user: { id: string; email: string; name: string; role: string };
   };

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

   await page.goto('/e2e/issue-bulk');
   const issueOne = page.getByRole('checkbox', { name: 'Select ENG-1' });
   const issueTwo = page.getByRole('checkbox', { name: 'Select ENG-2' });
   await expect(issueOne).toBeVisible();
   await expect(issueTwo).toBeVisible();

   await issueOne.click();
   await issueTwo.click();

   const toolbar = page.getByRole('toolbar', { name: 'Selected issue actions' });
   await expect(toolbar).toContainText('2 selected');
   await toolbar.getByRole('button', { name: /Set priority/ }).click();

   const firstUpdate = page.waitForResponse(
      (response) =>
         response.request().method() === 'PATCH' && response.url().endsWith('/issues/ENG-1')
   );
   const secondUpdate = page.waitForResponse(
      (response) =>
         response.request().method() === 'PATCH' && response.url().endsWith('/issues/ENG-2')
   );
   await page.getByRole('option', { name: 'Urgent' }).click();
   const responses = await Promise.all([firstUpdate, secondUpdate]);
   expect(responses.every((response) => response.ok())).toBeTruthy();

   await expect(toolbar).toBeHidden();
   const persistedResponse = await request.get(
      `${apiBaseUrl}/circle/api/issues?teamId=team-test&workspaceId=workspace-test`,
      { headers: { Authorization: `Bearer ${session.token}` } }
   );
   expect(persistedResponse.ok()).toBeTruthy();
   const persistedIssues = (await persistedResponse.json()) as Array<{
      identifier: string;
      priority: { id: string };
   }>;
   expect(
      persistedIssues
         .filter((issue) => ['ENG-1', 'ENG-2'].includes(issue.identifier))
         .map((issue) => [issue.identifier, issue.priority.id])
         .sort((left, right) => left[0].localeCompare(right[0]))
   ).toEqual([
      ['ENG-1', 'urgent'],
      ['ENG-2', 'urgent'],
   ]);

   await issueOne.click();
   await issueTwo.click();
   await toolbar.getByRole('button', { name: /Set assignee/ }).click();
   const firstAssignment = page.waitForResponse(
      (response) =>
         response.request().method() === 'PATCH' && response.url().endsWith('/issues/ENG-1')
   );
   const secondAssignment = page.waitForResponse(
      (response) =>
         response.request().method() === 'PATCH' && response.url().endsWith('/issues/ENG-2')
   );
   await page.getByRole('option', { name: 'Workspace Only' }).click();
   const assignmentResponses = await Promise.all([firstAssignment, secondAssignment]);
   expect(assignmentResponses.every((response) => response.ok())).toBeTruthy();
   await expect(toolbar).toBeHidden();

   const assignedResponse = await request.get(
      `${apiBaseUrl}/circle/api/issues?teamId=team-test&workspaceId=workspace-test`,
      { headers: { Authorization: `Bearer ${session.token}` } }
   );
   expect(assignedResponse.ok()).toBeTruthy();
   const assignedIssues = (await assignedResponse.json()) as Array<{
      identifier: string;
      assignee: { id: string } | null;
   }>;
   expect(
      assignedIssues
         .filter((issue) => ['ENG-1', 'ENG-2'].includes(issue.identifier))
         .map((issue) => [issue.identifier, issue.assignee?.id ?? null] as const)
         .sort((left, right) => left[0].localeCompare(right[0]))
   ).toEqual([
      ['ENG-1', 'member-workspace-only'],
      ['ENG-2', 'member-workspace-only'],
   ]);

   await issueOne.click();
   await issueTwo.click();
   await toolbar.getByRole('button', { name: /Set assignee/ }).click();
   const firstUnassignment = page.waitForResponse(
      (response) =>
         response.request().method() === 'PATCH' && response.url().endsWith('/issues/ENG-1')
   );
   const secondUnassignment = page.waitForResponse(
      (response) =>
         response.request().method() === 'PATCH' && response.url().endsWith('/issues/ENG-2')
   );
   await page.getByRole('option', { name: 'No assignee' }).click();
   const unassignmentResponses = await Promise.all([firstUnassignment, secondUnassignment]);
   expect(unassignmentResponses.every((response) => response.ok())).toBeTruthy();
   await expect(toolbar).toBeHidden();

   const unassignedResponse = await request.get(
      `${apiBaseUrl}/circle/api/issues?teamId=team-test&workspaceId=workspace-test`,
      { headers: { Authorization: `Bearer ${session.token}` } }
   );
   expect(unassignedResponse.ok()).toBeTruthy();
   const unassignedIssues = (await unassignedResponse.json()) as Array<{
      identifier: string;
      assignee: { id: string } | null;
   }>;
   expect(
      unassignedIssues
         .filter((issue) => ['ENG-1', 'ENG-2'].includes(issue.identifier))
         .map((issue) => [issue.identifier, issue.assignee?.id ?? null] as const)
         .sort((left, right) => left[0].localeCompare(right[0]))
   ).toEqual([
      ['ENG-1', null],
      ['ENG-2', null],
   ]);
});

test('filters persisted issue lists by estimate and keeps zero distinct from unestimated', async ({
   page,
   request,
}) => {
   const sessionResponse = await request.get(`${apiBaseUrl}/circle/api/__e2e/session`);
   expect(sessionResponse.ok()).toBeTruthy();
   const session = (await sessionResponse.json()) as {
      token: string;
      user: { id: string; email: string; name: string; role: string };
   };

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

   await page.goto('/e2e/issue-bulk');
   const selectIssue = (identifier: string) =>
      page.getByRole('checkbox', { name: `Select ${identifier}` });
   await expect(selectIssue('ENG-1')).toBeVisible();
   await expect(selectIssue('ENG-2')).toBeVisible();
   await expect(selectIssue('ENG-3')).toBeVisible();
   await expect(selectIssue('ENG-4')).toBeVisible();

   await page.getByRole('button', { name: 'Filter' }).click();
   await page.getByPlaceholder('Search...').fill('Estimate');
   await page.getByRole('option', { name: 'Estimate' }).click();
   const estimateInput = page.locator('input[type="number"]').last();

   const estimatedIssuesResponse = page.waitForResponse((response) => {
      const url = new URL(response.url());
      return (
         response.request().method() === 'GET' &&
         url.pathname.endsWith('/circle/api/issues') &&
         url.searchParams.has('advancedFilters')
      );
   });
   await estimateInput.fill('3');
   const estimateResponse = await estimatedIssuesResponse;
   expect(estimateResponse.ok()).toBeTruthy();
   const estimateMatches = (await estimateResponse.json()) as Array<{ identifier: string }>;
   expect(estimateMatches.map((issue) => issue.identifier)).toEqual(['ENG-1']);
   await expect(selectIssue('ENG-1')).toBeVisible();
   await expect(selectIssue('ENG-2')).toBeHidden();
   await expect(selectIssue('ENG-3')).toBeHidden();
   await expect(selectIssue('ENG-4')).toBeHidden();

   await page.getByRole('button', { name: '3', exact: true }).click();
   const zeroEstimateInput = page.locator('input[type="number"]').last();
   const zeroEstimateResponse = page.waitForResponse((response) => {
      const url = new URL(response.url());
      const filters = url.searchParams.get('advancedFilters');
      return (
         response.request().method() === 'GET' &&
         url.pathname.endsWith('/circle/api/issues') &&
         filters?.includes('"values":[0]') === true
      );
   });
   await zeroEstimateInput.fill('0');
   const zeroResponse = await zeroEstimateResponse;
   expect(zeroResponse.ok()).toBeTruthy();
   const zeroMatches = (await zeroResponse.json()) as Array<{ identifier: string }>;
   expect(zeroMatches.map((issue) => issue.identifier)).toEqual(['ENG-4']);
   await expect(selectIssue('ENG-4')).toBeVisible();
   await expect(selectIssue('ENG-3')).toBeHidden();

   const persistedResponse = await request.get(
      `${apiBaseUrl}/circle/api/issues?teamId=team-test&workspaceId=workspace-test`,
      { headers: { Authorization: `Bearer ${session.token}` } }
   );
   expect(persistedResponse.ok()).toBeTruthy();
   const persistedIssues = (await persistedResponse.json()) as Array<{
      identifier: string;
      estimate: number | null;
   }>;
   expect(
      persistedIssues
         .filter((issue) => ['ENG-1', 'ENG-2', 'ENG-3', 'ENG-4'].includes(issue.identifier))
         .map((issue) => [issue.identifier, issue.estimate] as const)
         .sort((left, right) => left[0].localeCompare(right[0]))
   ).toEqual([
      ['ENG-1', 3],
      ['ENG-2', 5],
      ['ENG-3', null],
      ['ENG-4', 0],
   ]);
});

test('regroups and reorders persisted issues from the Display menu', async ({ page, request }) => {
   const sessionResponse = await request.get(`${apiBaseUrl}/circle/api/__e2e/session`);
   expect(sessionResponse.ok()).toBeTruthy();
   const session = (await sessionResponse.json()) as {
      token: string;
      user: { id: string; email: string; name: string; role: string };
   };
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

   await page.goto('/e2e/issue-bulk');
   const checkboxes = page.getByRole('checkbox', { name: /^Select ENG-/ });
   await expect(checkboxes).toHaveCount(4);

   await page.getByRole('button', { name: 'Display' }).click();
   const popover = page.getByRole('dialog');
   await popover.getByRole('combobox').first().click();
   await page.getByRole('option', { name: 'Status type' }).click();
   await expect(page.getByText('Unstarted', { exact: true })).toBeVisible();

   await popover.getByRole('combobox').filter({ hasText: 'Priority' }).click();
   await page.getByRole('option', { name: 'Estimate' }).click();
   await page.keyboard.press('Escape');
   // Ascending estimate: 0, 3, 5, then the unestimated issue last.
   await expect
      .poll(() =>
         checkboxes.evaluateAll((nodes) =>
            nodes.map((node) => node.getAttribute('aria-label')?.replace('Select ', ''))
         )
      )
      .toEqual(['ENG-4', 'ENG-1', 'ENG-2', 'ENG-3']);
});
