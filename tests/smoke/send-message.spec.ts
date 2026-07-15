import { test, expect, type Page } from "@playwright/test";

async function signUp(
  page: Page,
  { displayName, email, password }: { displayName: string; email: string; password: string },
) {
  await page.goto("/sign-up");
  await page.fill('input[name="displayName"]', displayName);
  await page.fill('input[name="email"]', email);
  await page.fill('input[name="password"]', password);
  await page.click('button[type="submit"]');
  await page.waitForURL((url) => !url.pathname.startsWith("/sign-up"), { timeout: 30000 });
}

// Principle VI (Testable Seams) mandates at least this smoke test for the
// send-message flow: two authenticated browser contexts, sender sends a
// message, receiver's DOM updates without a page reload.
test("sending a message appears for a second browser context without a reload", async ({ browser }) => {
  const ts = Date.now();

  const aliceContext = await browser.newContext();
  const alicePage = await aliceContext.newPage();
  await signUp(alicePage, {
    displayName: "Alice",
    email: `alice+${ts}@example.com`,
    password: "password123",
  });

  await alicePage.click('button[aria-label="Create a server"]');
  await alicePage.fill("#server-name", "Smoke Test Server");
  await alicePage.getByRole("button", { name: "Create", exact: true }).click();
  await alicePage.waitForURL(/\/servers\/.+\/channels\/.+/, { timeout: 30000 });

  await alicePage.getByRole("button", { name: "Invite people" }).click();
  await alicePage.getByRole("button", { name: "Generate invite link" }).click();
  const inviteLink = await alicePage.locator("input[readonly]").inputValue();
  await alicePage.getByRole("button", { name: "Close" }).click();

  const bobContext = await browser.newContext();
  const bobPage = await bobContext.newPage();
  await signUp(bobPage, {
    displayName: "Bob",
    email: `bob+${ts}@example.com`,
    password: "password123",
  });
  await bobPage.goto(inviteLink);
  // joinByInvite redirects to /servers/{id}, which itself redirects to the
  // default "general" channel — Bob lands on the same channel as Alice.
  await bobPage.waitForURL(/\/servers\/.+\/channels\/.+/, { timeout: 30000 });

  const messageText = `Hello Bob, this is a smoke test ${ts}`;
  await alicePage.getByPlaceholder(/^Message #/).fill(messageText);
  await alicePage.getByRole("button", { name: "Send" }).click();

  await expect(bobPage.getByText(messageText)).toBeVisible({ timeout: 10000 });

  await aliceContext.close();
  await bobContext.close();
});
