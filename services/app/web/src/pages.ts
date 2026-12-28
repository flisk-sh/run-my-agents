// The pages, rendered on the server: home, about with the FAQ, and not found. Each one passes its own PageMeta to
// head(), which writes every SEO tag. Every word and every end state is in the HTML, so the pages read the same with no
// JavaScript; client/home.js only plays the steps one after another. The words are in copy.ts and zh.ts, the look in
// style.ts, and why it looks like this in docs/adr/0001.
import { AGENTS, type Agent, avatar } from "./avatars";
import { type Copy, EN } from "./copy";
import { installSteps } from "./install";
import { DL_SCRIPT, MAC_ZIP as MAC_DOWNLOAD } from "./install-mac";
import { LANG_SCRIPT, langPicker } from "./lang";
import type { Scenario } from "./lists";
import { esc, faqJsonLd, head, type PageMeta } from "./seo";
import { FLISK_SANS_LINK, FONT_NOTE, SITE } from "./site";
import { STYLE } from "./style";
import { type Lang, ZH } from "./zh";

export const copyFor = (lang: Lang): Copy => (lang === "zh" ? ZH : EN);

const rootOf = (base: string) =>
	new URL(`${base}/`).pathname.replace(/\/$/, "");

function layout(base: string, meta: PageMeta, body: string): string {
	const t = copyFor(meta.lang ?? "en");
	const root = rootOf(base);
	const home = `${root}${meta.lang === "zh" ? "/zh" : ""}/`;
	return `<!doctype html><html lang="${t.lang}"><head>
${head(base, meta)}
${FLISK_SANS_LINK}
<style>${STYLE}</style><script defer data-domain="run-my-agents.flisk.si" src="https://flisk.sh/a.js"></script><script src="https://flisk.si/assets/bar.js" data-product="Run My Agents" data-icon="run-my-agents" data-accent="#22c55e" data-text="Run a team of AI coding agents on your own laptop." defer></script><script src="https://flisk.si/assets/footer.js" defer></script></head><body>
<header class="top"><nav aria-label="Site"><a class="brand" href="${home}"><img src="${root}/icon.svg" alt="" width="26" height="26"><span>${esc(SITE.name)}</span></a><a class="sec" href="${home}#board">${t.navBoard}</a><a class="sec" href="${home}#how">${t.navHow}</a><a class="sec" href="${home}#install">${t.navInstall}</a><a href="${home}about">${t.about}</a><a href="${SITE.repo}">GitHub</a>${langPicker(root, meta.lang ?? "en", meta.noindex ? null : meta.path.replace(/^zh\/?/, ""))}<a class="play" href="${root}/play"><svg viewBox="0 0 12 12" aria-hidden="true"><path d="M3 1.6v8.8a.6.6 0 0 0 .9.5l7-4.4a.6.6 0 0 0 0-1L3.9 1.1a.6.6 0 0 0-.9.5z" fill="currentColor"/></svg>${t.play}</a></nav></header>
<script>${LANG_SCRIPT}</script>
<main>${body}</main>
</body></html>`;
}

/** The license, the source and what the shared font tells GitHub: at the end of every page, above the Flisk footer. */
function finePrint(lang: Lang): string {
	const t = copyFor(lang);
	return `<p class="fine">${t.license} <a href="${SITE.repo}">${t.source}</a>. ${lang === "zh" ? FONT_NOTE.zh : FONT_NOTE.en}</p>`;
}

/** The Mac app: the board in its own window, built in. The app is not notarized, so a browser download is blocked
 * by macOS ("damaged"); the one-line install (install-mac.ts) saves it with curl, which macOS does not block. */
export const MAC_INSTALL_CMD =
	"curl -fsSL https://run-my-agents.flisk.si/install.sh | sh";
export const MAC_UNBLOCK = 'xattr -cr "/Applications/Run My Agents.app"';

function downloadMac(t: Copy): string {
	return `<div class="dl"><div class="acts"><a class="dlb" id="dlb" href="#mac-steps" data-flisk-event="copy_install" data-cmd="${esc(MAC_INSTALL_CMD)}"><b>${t.download}</b></a><a class="btn alt" href="#install">${t.addPlugin}</a></div><p class="sub">${t.downloadSub}</p><div class="steps" id="mac-steps"><p class="ok" id="dlok">Do this:</p><ol><li>Open <b>Terminal</b>: press <b>⌘ Space</b>, type Terminal, press <b>Enter</b>.</li><li>Paste with <b>⌘ V</b> and press <b>Enter</b>. The app installs and opens.</li></ol><pre class="dlcmd" id="dlcmd">${esc(MAC_INSTALL_CMD)}</pre><p class="small">Run it again any time to update. macOS blocks apps downloaded in a browser that Apple has not approved, so the app installs from Terminal instead.</p><details><summary>Prefer the zip?</summary><p><a href="${MAC_DOWNLOAD}">Download Run-My-Agents-macOS.zip</a>. After you move it to Applications, run this once:</p><pre>${esc(MAC_UNBLOCK)}</pre></details></div></div>`;
}

/** Commands on a dark panel, one per line, with a Copy button that shows when JavaScript runs. */
function commands(t: Copy, lines: readonly string[], prompt = "$"): string {
	return `<pre>${lines.map((l) => `<span aria-hidden="true">${prompt} </span>${esc(l)}`).join("\n")}</pre><button type="button" class="cp" data-flisk-event="copy_install" data-copy="${esc(lines.join("\n"))}" data-done="${t.copied}">${t.copy}</button>`;
}
const pluginCommands = () => installSteps()?.commands ?? [];

const byRole = (role: string) => AGENTS.find((a) => a.role === role) as Agent;

/** The agents in the hero. The first two show the end of the story until the script plays it. */
const TEAM = [
	"Code",
	"Bug",
	"Design",
	"Refactor",
	"Feature",
	"Social",
	"Planner",
	"Chores",
].map(byRole);

function hero(t: Copy): string {
	const { flow } = t;
	const agents = TEAM.map((a, i) => {
		const [state, word] =
			i === 0
				? ["ok", flow.saved]
				: i === 1
					? ["bad", flow.stopped]
					: ["", flow.idle];
		return `<button type="button" class="agent" style="--c:${a.color}" data-role="${a.role}">${avatar(a, 44)}<span><b>${a.role}</b><small lang="en">${esc(a.task)}</small></span><span class="st ${state}">${word}</span></button>`;
	}).join("");
	const say = flow.stop.replace("{b}", TEAM[1].role);
	return `<section class="hero"><div class="wrap"><div class="stage" id="stage" data-flow="${esc(JSON.stringify(flow))}"><svg class="wires" aria-hidden="true"></svg>
<div class="pitch"><h1>${t.h1[0]} <span class="px">${t.h1[1]}</span></h1><p class="lead">${t.lede}</p>${downloadMac(t)}</div>
<div class="flow"><div class="node"><span class="ball" id="repo"><svg width="38" height="38" viewBox="0 0 34 34" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 9.5A2.5 2.5 0 0 1 6.5 7H13l3.5 4h11a2.5 2.5 0 0 1 2.5 2.5v11a2.5 2.5 0 0 1-2.5 2.5h-21A2.5 2.5 0 0 1 4 24.5z"/></svg></span><b>${t.repo}</b><span class="cap">api.ts</span></div><span class="key">${t.hook}</span><canvas id="tile" role="img" aria-label="${t.tileLabel}"></canvas></div>
<p class="say" id="say">${say}</p>
<div class="team" id="team" role="group" aria-label="${t.agentsLabel}">${agents}</div></div></div></section>`;
}

const heading = ([a, b]: [string, string], sub = "") =>
	`<div class="head"><h2>${a} <em>${b}</em></h2>${sub ? `<p class="lead">${sub}</p>` : ""}</div>`;

function board(t: Copy, root: string): string {
	return `<section class="alt"><div class="wrap" id="board">${heading(t.boardH, t.boardSub)}
<div class="mac"><div class="mbar"><i></i><i></i><i></i><span>Run My Agents</span></div><iframe class="live" src="${root}/demo/" title="${t.demoTitle}" loading="lazy"></iframe></div><p class="note">${t.demoNote}</p>
<div class="dir">${t.features.map((f) => `<div style="--c:${f.color}" data-seen><div><h3><span class="led"></span>${f.name}</h3><p class="cap">${f.cap}</p></div><ul>${f.items.map(([a, b], i) => `<li style="--i:${i}"><b>${a}</b><span>${b}</span></li>`).join("")}</ul></div>`).join("")}</div></div></section>`;
}

function note(t: Copy): string {
	return `<section><div class="wrap">${heading(t.noteH)}
<div class="duo" data-seen><div><h3>${t.without}</h3><ul class="card">${t.withoutRows.map(([a, b], i) => `<li style="--i:${i}"><span>${a}</span><span>${b}</span></li>`).join("")}</ul></div><span class="arrow" aria-hidden="true">→</span><div><h3>${t.with}</h3><div class="paper"><p class="cap">api.ts</p>${t.receipt.map(([a, b], i) => `<div class="r" style="--i:${i}"><span>${a}</span><span>${b}</span></div>`).join("")}<div class="sum"><span class="cap">${t.receiptSum[0]}</span><b>${t.receiptSum[1]}</b></div></div></div></div>
<div class="fee"><p class="big"><span>${t.fee[0]}</span> ${t.fee[1]}</p><p class="term"><i aria-hidden="true">› </i>${t.quote}<u aria-hidden="true"></u></p><p class="note">${t.quoteNote}</p></div></div></section>`;
}

function caseRows(c: Scenario): string {
	return c.rows
		.map(
			([role, action, outcome, result], i) =>
				`<li class="mr ${outcome}"><span>0${i + 1}</span>${avatar(byRole(role), 34)}<span><b>${role}</b><small>${esc(action)}</small></span><span class="ticks" aria-hidden="true"><i></i></span><span class="res">${result}</span></li>`,
		)
		.join("");
}

/** Every case is on the page; the script shows one at a time and plays its rows. Without it the list is links. */
function cases(t: Copy): string {
	return `<section class="alt"><div class="wrap" id="how">${heading(t.howH, t.howSub)}
<div class="cases" id="cases"><nav class="jobs" aria-label="${t.caseCap}"><p class="cap">${t.caseCap}</p>${t.cases.map((c, i) => `<a href="#case-${i + 1}"><b>${c.name}</b><small>${c.hint}</small></a>`).join("")}</nav><div>${t.cases
		.map(
			(c, i) =>
				`<div class="case" id="case-${i + 1}"><div class="thead"><h3>${c.name}</h3><p class="keys"><span><i class="k"></i>${t.keyOk}</span><span><i class="k bad"></i>${t.keyBad}</span></p></div><ol>${caseRows(c)}</ol><p class="note">${c.note}</p></div>`,
		)
		.join("")}</div></div></div></section>`;
}

function kitchen(t: Copy, root: string): string {
	return `<section><div class="wrap" id="kitchen">${heading(t.kitchenH, t.kitchenSub)}
<div class="kit"><img src="${root}/hero-kitchen.jpg" alt="${t.kitchenAlt}" loading="lazy"><ol>${t.stages.map(([a, b]) => `<li><b>${a}</b><span>${b}</span></li>`).join("")}</ol></div><div class="acts"><a class="btn alt" href="${root}/play">${t.kitchenPlay}</a></div></div></section>`;
}

function yours(t: Copy, base: string): string {
	const env = (s: string) => (/^[A-Z_]+$/.test(s) ? `<code>${s}</code>` : s);
	const tabs: [string, string][] = [
		[t.tabs.plugin, commands(t, pluginCommands(), "›")],
		[t.tabs.mac, commands(t, [MAC_INSTALL_CMD])],
		[
			t.tabs.source,
			commands(t, [
				`git clone ${SITE.repo}`,
				"cd run-my-agents/services/app/board",
				"bun install && bun start",
			]),
		],
		[
			t.tabs.mcp,
			commands(t, [
				`claude mcp add --transport http run-my-agents ${base}/mcp`,
			]),
		],
	];
	return `<section class="alt"><div class="wrap" id="install">${heading(t.yoursH, t.meta)}
<div class="trio"><div class="three">${t.cols.map((c) => `<div><h3>${c.name}</h3><ul class="card">${c.rows.map(([a, b]) => `<li><span>${env(a)}</span><span>${b}</span></li>`).join("")}</ul></div>`).join("")}</div><p class="note">${t.limitNote}</p>
<div class="dark" id="commands"><div class="tabs"></div>${tabs.map(([name, code]) => `<div class="cmd" data-tab="${name}">${code}</div>`).join("")}</div></div></div></section>`;
}

function missing(t: Copy): string {
	return `<section><div class="wrap">${heading(t.limitsH)}<ul class="missing">${t.limits.map(([a, b]) => `<li><h3>${a}</h3><p>${b}</p></li>`).join("")}</ul></div></section>`;
}

function end(t: Copy, lang: Lang): string {
	return `<section class="end"><div class="wrap"><div class="big"><div><h2>${t.endH[0]} <em>${t.endH[1]}</em></h2><div class="acts"><a class="btn" href="#install">${t.addPlugin}</a><a class="btn alt" href="${SITE.repo}">${t.source}</a></div></div><div class="faces" aria-hidden="true">${AGENTS.map((a) => avatar(a, 62)).join("")}</div></div>${finePrint(lang)}</div></section>`;
}

/** `script` is the address of client/home.js, with its version (see app.ts). */
export function homePage(
	base: string,
	lang: Lang = "en",
	script = "/home.js",
): string {
	const t = copyFor(lang);
	const root = rootOf(base);
	return layout(
		base,
		{
			lang,
			path: lang === "zh" ? "zh/" : "",
			title: `Flisk ${SITE.name}: ${t.tagline}`,
			description: t.description,
		},
		`${hero(t)}${board(t, root)}${note(t)}${cases(t)}${kitchen(t, root)}${yours(t, base)}${missing(t)}${end(t, lang)}<script>${DL_SCRIPT}</script><script src="${root}${script}" defer></script>`,
	);
}

export function aboutPage(base: string, lang: Lang = "en"): string {
	const t = copyFor(lang);
	const path = lang === "zh" ? "zh/about" : "about";
	return layout(
		base,
		{
			lang,
			path,
			title: t.aboutTitle,
			description: t.aboutDescription,
			jsonLd: [faqJsonLd(t.faq)],
			crumbs: [{ name: t.about, path }],
		},
		`<section class="prose"><div class="wrap"><h1>${esc(t.aboutH1)}</h1>
<p class="lead">${esc(t.description)}</p>
<div class="dark"><div class="cmd">${commands(t, pluginCommands(), "›")}</div></div>
<h2>${t.questions}</h2>
<dl>${t.faq.map((f) => `<dt>${esc(f.q)}</dt><dd>${esc(f.a)}</dd>`).join("")}</dl>
<h2>${t.aiH}</h2>
<div class="dark"><div class="cmd">${commands(t, [`claude mcp add --transport http run-my-agents ${base}/mcp`])}</div></div>${finePrint(lang)}</div></section>`,
	);
}

export function notFoundPage(base: string): string {
	return layout(
		base,
		{
			path: "404",
			title: "Page not found",
			description: `This address is not a page on ${SITE.name}.`,
			noindex: true,
		},
		`<section class="prose"><div class="wrap"><h1>Page not found</h1><p class="lead">Go to the <a href="${rootOf(base)}/">home page</a> to install ${esc(SITE.name)}.</p>${finePrint("en")}</div></section>`,
	);
}
