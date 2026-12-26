// Search and filters of the sidebar (#20). The page inlines this function with toString(), so it uses nothing from outside.

/** What the person asked to see. An empty string means any. */
export interface Filter {
	q: string;
	is: "" | "working" | "idle" | "pinned" | "clashing";
	agent: string;
}

/** The fields of a session that the search looks at. */
export interface Findable {
	title?: string;
	role?: string;
	agent: string;
	model?: string;
	/** The model chosen on the board, which wins over the session's own. */
	tune?: { model?: string };
	cwd?: string;
	branch?: string;
	pinned?: boolean;
	doing?: string;
	prs?: Array<{ number?: number; title?: string }>;
}

/** `state` is the board's own: "g" works, "y" edits the same file as another session, "z" is idle. */
export function matches(s: Findable, f: Filter, state: string): boolean {
	if (f.agent && s.agent !== f.agent) return false;
	if (f.is === "working" && state === "z") return false;
	if (f.is === "idle" && state !== "z") return false;
	if (f.is === "clashing" && state !== "y") return false;
	if (f.is === "pinned" && !s.pinned) return false;
	const prs = (s.prs || []).map((p) => "#" + (p.number || "") + " " + (p.title || ""));
	const text = [s.title, s.role, s.agent, s.tune?.model || s.model, s.cwd, s.branch, s.doing, ...prs].join(" ").toLowerCase();
	// Every word has to be somewhere, in any order: "grow fix" finds the branch fix/login in the folder grow.
	return f.q.toLowerCase().split(" ").every((word) => text.includes(word));
}
