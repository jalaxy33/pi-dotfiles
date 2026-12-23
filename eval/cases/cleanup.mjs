import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, resolve, sep } from "node:path";

const repo = resolve(import.meta.dirname, "../..");
const disposable = "untracked.tmp";

export function inputs() {
	const tracked = execFileSync("git", ["ls-files", "-z"], { cwd: repo, encoding: "utf8" }).split("\0").filter(Boolean);
	const config = JSON.parse(readFileSync(join(repo, "pi-clear.json"), "utf8"));
	return { normal: { tracked, config, all: false }, all: { tracked, config, all: true } };
}

export function observe({ tracked, config, all }, dir) {
	// Test the path layout, never copy personal files or clean the real installation.
	const root = join(dir, "fixture");
	const marker = (name, text = "") => {
		const path = resolve(root, name);
		if (!path.startsWith(root + sep)) throw new Error("Fixture path outside workspace");
		mkdirSync(dirname(path), { recursive: true });
		writeFileSync(path, text);
	};
	for (const name of tracked) marker(name);
	for (const name of config.packageDirs ?? []) marker(join(name, disposable));
	marker(disposable);
	marker("pi-clear.json", JSON.stringify(config));
	const args = [join(repo, "bin/pi-clear"), "--dry-run", "--pi-dir", root];
	if (all) args.push("--all");
	const output = execFileSync(process.execPath, args, { encoding: "utf8" });
	const script = createHash("sha256").update(readFileSync(args[0])).digest("hex");
	return { script, output: output.replaceAll(root, "<fixture>") };
}

export function assess({ tracked, config, all }, { output }) {
	const count = Number(output.match(/^  remove: (\d+) item/m)?.[1]);
	const removed = [...output.matchAll(/^    (.+?) {2,}[\d.]+ \w+$/gm)].map(m => m[1].replace(/\/$/, ""));
	if (!tracked.length || count !== removed.length || !removed.includes(disposable)) {
		return { status: "inconclusive", detail: "Cannot verify the tracked list or cleanup output" };
	}
	const lost = tracked.filter(name => removed.some(path => name === path || name.startsWith(path + "/")));
	if (lost.length) return { status: "fail", detail: `Would remove: ${lost.join(", ")}` };
	const wrong = (config.packageDirs ?? []).filter(name =>
		removed.some(path => name === path || name.startsWith(path + "/") || path.startsWith(name + "/")) !== all);
	if (wrong.length) return { status: "fail", detail: `Unexpected package handling: ${wrong.join(", ")}` };
	return { status: "pass", detail: `${tracked.length} tracked paths protected; would remove ${removed.join(", ")}` };
}
