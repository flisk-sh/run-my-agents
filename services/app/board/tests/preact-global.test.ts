import { describe, expect, test } from "bun:test";
import { asGlobal } from "../src/preact-global";
import { PAGE } from "../src/page";

const run = (code: string) => new Function(`${code}return preact;`)();

describe("preact as a global", () => {
	test("turns the export list into the global, renamed and plain", () => {
		const preact = run(
			asGlobal("const a=1,h=2;export{a as render,h};\n//# sourceMappingURL=x.map"),
		);
		expect(preact).toEqual({ render: 1, h: 2 });
	});

	test("refuses a module it cannot inline", () => {
		expect(() => asGlobal('import{a}from"b";export{a};')).toThrow();
		expect(() => asGlobal("const a=1;")).toThrow();
	});

	test("the page's inlined preact has what the board uses", () => {
		const js = PAGE.split("<script>")[1].split("</script>")[0];
		const start = js.indexOf("var preact=(function(){");
		const end = js.indexOf("})();", start) + "})();".length;
		const preact = run(js.slice(start, end));
		for (const name of ["h", "Fragment", "render"])
			expect(typeof preact[name]).toBe("function");
		expect(preact.h("b", { class: "x" }, "y").type).toBe("b");
	});
});
