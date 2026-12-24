// Preact 11 ships no UMD build, only an ES module. The board's page is one classic script, so the module becomes a
// function that returns its exports: `var preact = (function () { … return { h: k, … } })();`.
export function asGlobal(esm: string): string {
	const source = esm.replace(/\/\/# sourceMappingURL=.*$/m, "");
	const exports = /export\s*\{([^}]*)\};?/.exec(source);
	if (!exports || /(?:^|;)\s*import[\s{*"']/.test(source))
		throw new Error("preact.mjs is no longer one module with one export list");
	const members = exports[1].split(",").map((entry) => {
		const [local, name = local] = entry.trim().split(/\s+as\s+/);
		return `${name}:${local}`;
	});
	const body = source.replace(exports[0], () => `return{${members.join(",")}};`);
	return `var preact=(function(){${body}})();`;
}
