// The board must outlive a session file that disappears while it is read, and a disk that is full (#473).
import { afterEach, expect, spyOn, test } from "bun:test";
import { mkdirSync, mkdtempSync, readdirSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createApp } from "../src/index";
import { JsonStore } from "../src/kitchen/store";
import { readCodexSessions, readSessions } from "../src/sessions";

test("a session file that is gone when it is read is skipped, and the others are still listed", () => {
	const root = mkdtempSync(join(tmpdir(), "rma-gone-"));
	try {
		mkdirSync(join(root, "proj"));
		// A link to nothing is listed by readdir and fails in stat with ENOENT, like a file deleted in between.
		symlinkSync(join(root, "nowhere"), join(root, "proj", "a-gone.jsonl"));
		writeFileSync(join(root, "proj", "b-here.jsonl"), `${JSON.stringify({ type: "user", message: { content: "Still here" } })}\n`);
		expect(readSessions(root, 60 * 60_000, Date.now()).map((s) => s.title)).toEqual(["Still here"]);
	} finally {
		rmSync(root, { recursive: true, force: true });
	}
});

test("a Codex session file that is gone when it is read does not stop the list", () => {
	const root = mkdtempSync(join(tmpdir(), "rma-codex-gone-"));
	try {
		const now = new Date(2026, 11, 26, 12).getTime();
		const day = join(root, "2026", "12", "26");
		mkdirSync(day, { recursive: true });
		symlinkSync(join(root, "nowhere"), join(day, "rollout-gone.jsonl"));
		expect(readCodexSessions(root, 60 * 60_000, now)).toEqual([]);
	} finally {
		rmSync(root, { recursive: true, force: true });
	}
});

const dataDir = process.env.RUN_MY_AGENTS_DIR;
// The next test file must not get the unwritable folder.
afterEach(() => {
	if (dataDir === undefined) delete process.env.RUN_MY_AGENTS_DIR;
	else process.env.RUN_MY_AGENTS_DIR = dataDir;
});

/** A data folder where the collection cannot be saved: a folder stands where its file should go. */
const unwritable = (name: string) => {
	const dir = mkdtempSync(join(tmpdir(), "rma-full-"));
	process.env.RUN_MY_AGENTS_DIR = dir;
	mkdirSync(join(dir, name));
	return dir;
};

test("a write that fails says so and leaves no temp file", () => {
	const dir = unwritable("things.json");
	expect(() => new JsonStore("things.json").write([1])).toThrow();
	expect(readdirSync(dir)).toEqual(["things.json"]);
});

test("a control loop pass that cannot save is logged and tried again", async () => {
	unwritable("containers.json");
	const logged = spyOn(console, "error").mockImplementation(() => {});
	const timers = spyOn(globalThis, "setInterval");
	try {
		createApp(() => [], async () => {}, { kitchenEvery: 10 });
		for (let i = 0; i < 100 && logged.mock.calls.length < 2; i++) await Bun.sleep(10);
		expect(logged.mock.calls.length).toBeGreaterThanOrEqual(2);
		expect(String(logged.mock.calls[0][0])).toContain("kitchen: this pass failed");
	} finally {
		// A loop left running would work on the orders of the next test file.
		for (const t of timers.mock.results) clearInterval(t.value as Timer);
		timers.mockRestore();
		logged.mockRestore();
	}
});
