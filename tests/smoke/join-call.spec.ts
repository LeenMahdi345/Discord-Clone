import { test, expect, type Page } from "@playwright/test";

// Headless Chromium needs a synthetic camera/mic to satisfy getUserMedia.
test.use({
  launchOptions: {
    args: ["--use-fake-device-for-media-stream", "--use-fake-ui-for-media-stream"],
  },
});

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
// join-call flow: two authenticated browser contexts join the same voice
// channel and both peer connections reach a "connected" state.
test("two contexts join the same voice channel and reach a connected peer state", async ({ browser }) => {
  const ts = Date.now();

  const aliceContext = await browser.newContext({ permissions: ["camera", "microphone"] });
  const alicePage = await aliceContext.newPage();
  await signUp(alicePage, {
    displayName: "Alice",
    email: `alice+${ts}@example.com`,
    password: "password123",
  });

  await alicePage.click('button[aria-label="Create a server"]');
  await alicePage.fill("#server-name", "Call Smoke Server");
  await alicePage.getByRole("button", { name: "Create", exact: true }).click();
  await alicePage.waitForURL(/\/servers\/.+\/channels\/.+/, { timeout: 30000 });

  await alicePage.getByRole("button", { name: "Invite people" }).click();
  await alicePage.getByRole("button", { name: "Generate invite link" }).click();
  const inviteLink = await alicePage.locator("input[readonly]").inputValue();
  await alicePage.getByRole("button", { name: "Close" }).click();

  await alicePage.getByRole("button", { name: "Add voice channels" }).click();
  await alicePage.fill("#channel-name", "Hangout");
  await alicePage.getByRole("button", { name: "Create", exact: true }).click();

  await alicePage.getByRole("link", { name: "# Hangout" }).click();
  await alicePage.waitForURL(/\/voice\//, { timeout: 30000 });
  // The controls render once local media has been acquired and joinVoiceChannelCall resolves.
  await expect(alicePage.getByRole("button", { name: "Mute" })).toBeVisible({ timeout: 15000 });

  const bobContext = await browser.newContext({ permissions: ["camera", "microphone"] });
  const bobPage = await bobContext.newPage();
  await signUp(bobPage, {
    displayName: "Bob",
    email: `bob+${ts}@example.com`,
    password: "password123",
  });
  await bobPage.goto(inviteLink);
  await bobPage.waitForURL(/\/servers\/.+\/channels\/.+/, { timeout: 30000 });

  await bobPage.getByRole("link", { name: "# Hangout" }).click();
  await bobPage.waitForURL(/\/voice\//, { timeout: 30000 });
  await expect(bobPage.getByRole("button", { name: "Mute" })).toBeVisible({ timeout: 15000 });

  // Both sides should see two participant tiles once the mesh connects.
  // Scoped to the video tiles (`data-connection-state`) — "Bob"/"Alice" also
  // appear in the member sidebar and channel occupant list on this page.
  await expect(
    alicePage.locator("[data-connection-state]").getByText("Bob", { exact: true }),
  ).toBeVisible({ timeout: 20000 });
  await expect(
    bobPage.locator("[data-connection-state]").getByText("Alice", { exact: true }),
  ).toBeVisible({ timeout: 20000 });

  // Reaching a "connected" RTCPeerConnection state on both sides confirms the
  // mesh actually negotiated media, not just that both roster entries exist.
  await expect(alicePage.locator('[data-connection-state="connected"]')).toBeVisible({
    timeout: 20000,
  });
  await expect(bobPage.locator('[data-connection-state="connected"]')).toBeVisible({
    timeout: 20000,
  });

  await aliceContext.close();
  await bobContext.close();
});
