import { describe, expect, it } from "bun:test";
import { existsSync } from "node:fs";
import { chromium } from "playwright";
import { createApp } from "../src/index";
import { parseSession } from "../src/sessions";

// Skipped where Chromium is missing. To run it here: bunx playwright install chromium. The Board job in CI installs it and
// sets BOARD_SMOKE, so there a missing browser fails the test instead of skipping it.
const hasBrowser = (() => {
	try {
		return existsSync(chromium.executablePath());
	} catch {
		return false;
	}
})();

const line = (o: object) => JSON.stringify(o);
const now = Date.parse("2026-11-01T12:00:00Z");
const ask = (text: string) => line({ type: "user", cwd: "/repo", message: { content: text } });
const edit = (file: string, ts = "2026-11-01T11:58:00Z") =>
	line({
		type: "assistant",
		cwd: "/repo",
		gitBranch: "main",
		timestamp: ts,
		message: { content: [{ type: "text", text: "Fixing it." }, { type: "tool_use", name: "Edit", input: { file_path: file } }] },
	});

describe("board smoke", () => {
	it.skipIf(!hasBrowser && !process.env.BOARD_SMOKE)("opens the board on fixture transcripts, clicks a session, sends, queues, and clicks Send now", async () => {
		const s1 = parseSession("s1", [ask("first fixture"), edit("/repo/a.ts")], now);
		const s2 = parseSession("s2", [ask("second fixture"), edit("/repo/b.ts")], now);
		const sessions = [s1, s2].filter((s): s is NonNullable<typeof s> => s !== undefined);
		const sent: Array<{ id: string; text: string }> = [];

		const app = createApp(
			() => sessions,
			async (s, text) => {
				sent.push({ id: s.id, text });
				await new Promise(() => {});
			},
		);

		const server = Bun.serve({ port: 0, fetch: app.fetch });
		const browser = await chromium.launch();
		try {
			const page = await browser.newPage();
			await page.goto(`http://127.0.0.1:${server.port}/`);

			// Click the second fixture session
			const target = page.locator('[data-sel="s2"]');
			await target.waitFor();
			await target.click();
			await page.waitForSelector('[data-sel="s2"].sel');

			// Send first message
			const msg = page.locator("#msg");
			const sendBtn = page.locator(".send");
			await msg.fill("first message");
			await sendBtn.click();
			await page.waitForFunction(() => document.querySelector(".send")?.textContent === "Queue");
			expect(sent).toEqual([{ id: "s2", text: "first message" }]);

			// Queue second message while first is in flight
			await msg.fill("queued message");
			await sendBtn.click();
			const sendNowBtn = page.locator("[data-qnow]");
			await sendNowBtn.waitFor();
			expect(await page.locator("#queue").textContent()).toContain("queued message");

			// Click Send now
			await sendNowBtn.click();
			await page.waitForFunction(() => !document.querySelector("[data-qnow]"));
			expect(sent).toEqual([
				{ id: "s2", text: "first message" },
				{ id: "s2", text: "queued message" },
			]);
		} finally {
			await browser.close();
			server.stop(true);
		}
	});

	it.skipIf(!hasBrowser && !process.env.BOARD_SMOKE)("finds sessions, keeps the view in the address, and clears it", async () => {
		const made = [
			parseSession("s1", [ask("first fixture"), edit("/repo/a.ts")], now),
			parseSession("s2", [ask("second fixture"), edit("/repo/b.ts")], now),
		];
		const sessions = made.filter((s): s is NonNullable<typeof s> => s !== undefined);
		const server = Bun.serve({ port: 0, fetch: createApp(() => sessions).fetch });
		const browser = await chromium.launch();
		try {
			const page = await browser.newPage();
			const url = `http://127.0.0.1:${server.port}/`;
			const rows = () => page.locator("#side [data-sel]").evaluateAll((all) => all.map((row) => (row as HTMLElement).dataset.sel));
			await page.goto(`${url}?other=1`);
			await page.locator('[data-sel="s2"]').waitFor();

			// F jumps to the box; typing keeps the focus while the list is drawn again
			await page.locator("body").press("f");
			await page.keyboard.type("second main");
			await page.waitForFunction(() => document.querySelectorAll("#side [data-sel]").length === 1);
			expect(await rows()).toEqual(["s2"]);
			expect(await page.locator("#find").inputValue()).toBe("second main");
			expect(new URL(page.url()).search).toBe("?other=1&q=second+main");

			// The same address shows the same view
			await page.reload();
			await page.locator('[data-sel="s2"]').waitFor();
			expect(await rows()).toEqual(["s2"]);

			// Nothing matches: say so, and offer the way back
			await page.locator('[data-is="pinned"]').click();
			await page.getByText("No agent matches.").waitFor();
			expect(await rows()).toEqual([]);
			await page.getByText("Show all").click();
			await page.locator('[data-sel="s1"]').waitFor();
			expect(new URL(page.url()).search).toBe("?other=1");

			// Escape in the box clears it too
			await page.locator("#find").fill("first");
			await page.waitForFunction(() => document.querySelectorAll("#side [data-sel]").length === 1);
			await page.locator("#find").press("Escape");
			await page.locator('[data-sel="s2"]').waitFor();
			expect(await page.locator("#find").inputValue()).toBe("");
		} finally {
			await browser.close();
			server.stop(true);
		}
	});
});
