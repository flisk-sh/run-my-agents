import { describe, expect, it } from "bun:test";
import { type Filter, matches } from "../src/find";

const s = { title: "Repair the login page", role: "Frontend", agent: "claude", model: "claude-opus-5", cwd: "/Users/me/grow", branch: "fix/session-cookie", pinned: true, prs: [{ number: 42, title: "Keep people signed in" }] };
const f = (part: Partial<Filter>): Filter => ({ q: "", is: "", agent: "", ...part });

describe("sidebar search (#20)", () => {
	it("finds a session by name, folder, branch, model, role, agent and pull request", () => {
		for (const q of ["login", "GROW", "session-cookie", "opus", "frontend", "claude", "#42", "signed in", ""]) expect(matches(s, f({ q }), "g")).toBe(true);
		expect(matches(s, f({ q: "payments" }), "g")).toBe(false);
	});

	it("needs every word, in any order, and ignores extra spaces", () => {
		expect(matches(s, f({ q: " cookie  grow " }), "g")).toBe(true);
		expect(matches(s, f({ q: "grow payments" }), "g")).toBe(false);
	});

	it("filters by status: a clashing session also works", () => {
		const on = (is: Filter["is"], state: string) => matches(s, f({ is }), state);
		expect([on("working", "g"), on("working", "y"), on("working", "z")]).toEqual([true, true, false]);
		expect([on("idle", "g"), on("idle", "z")]).toEqual([false, true]);
		expect([on("clashing", "g"), on("clashing", "y")]).toEqual([false, true]);
		expect(on("pinned", "z")).toBe(true);
		expect(matches({ ...s, pinned: false }, f({ is: "pinned" }), "g")).toBe(false);
	});

	it("combines the agent, the status and the words", () => {
		expect(matches(s, f({ q: "grow", is: "working", agent: "claude" }), "g")).toBe(true);
		expect(matches(s, f({ q: "grow", is: "working", agent: "codex" }), "g")).toBe(false);
	});

	it("searches the model chosen on the board, as the row shows it", () => {
		const moved = { ...s, tune: { model: "sonnet" } };
		expect(matches(moved, f({ q: "sonnet" }), "g")).toBe(true);
		expect(matches(moved, f({ q: "opus" }), "g")).toBe(false);
	});

	it("copes with a session that has almost no fields", () => {
		expect(matches({ agent: "codex" }, f({ q: "codex" }), "z")).toBe(true);
		expect(matches({ agent: "codex" }, f({ q: "undefined" }), "z")).toBe(false);
	});
});
