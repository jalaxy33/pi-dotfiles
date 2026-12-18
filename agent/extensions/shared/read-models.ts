import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { getAgentDir } from "@earendil-works/pi-coding-agent";

export function readModels<T extends object>(file: string): Partial<T> {
	const path = join(getAgentDir(), file);
	if (!existsSync(path)) return {};
	try {
		// Match Pi's line comments and trailing commas without stripping // from URLs.
		const json = readFileSync(path, "utf8").replace(/^\uFEFF/, "")
			.replace(/"(?:\\.|[^"\\])*"|\/\/[^\n]*/g, (s) => s.startsWith('"') ? s : "")
			.replace(/"(?:\\.|[^"\\])*"|,(\s*[}\]])/g, (s, tail) => tail ?? s);
		return JSON.parse(json) ?? {};
	} catch {
		// JSON.parse errors can contain the provider's credentials.
		throw new Error(`Cannot read ${file}`);
	}
}
