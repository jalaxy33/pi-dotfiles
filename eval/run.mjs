import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { basename, join, resolve } from "node:path";
import { pathToFileURL } from "node:url";

const [mode, file, arg, ...extra] = process.argv.slice(2);
const rounds = Number(arg ?? 1);
const valid = mode === "run" ? Number.isSafeInteger(rounds) && rounds > 0 : mode === "replay" && Boolean(arg);
if (!file || extra.length || !valid) {
	console.error("Usage: node eval/run.mjs run CASE [ROUNDS] | replay CASE EVIDENCE");
	process.exit(2);
}

const source = pathToFileURL(resolve(file));
const { inputs, assess, secrets = [] } = await import(source);
const digest = createHash("sha256").update(readFileSync(source)).digest("hex");

function observe(input, credentials) {
	const dir = mkdtempSync(join(tmpdir(), "pi-trial-"));
	try {
		// Reset local state between attempts. This is not a security boundary.
		const child = spawnSync(process.execPath, [join(import.meta.dirname, "observe.mjs"), source.href], {
			cwd: dir,
			env: { ...credentials, PATH: process.env.PATH, HOME: dir, TMPDIR: dir, NO_COLOR: "1" },
			input: JSON.stringify(input),
			encoding: "utf8",
			timeout: 180_000,
		});
		if (child.error) throw child.error;
		if (child.status !== 0) throw new Error(child.stderr.trim() || `Observer exited: ${child.signal ?? child.status}`);
		return { observation: JSON.parse(child.stdout) };
	} catch (error) {
		return { error: error.message };
	} finally {
		rmSync(dir, { recursive: true, force: true });
	}
}

async function record() {
	// Credentials are provided only to the trusted observer, never as recorded inputs.
	const credentials = Object.fromEntries(secrets.map(name => {
		if (!process.env[name]) throw new Error(`Missing observer credential: ${name}`);
		return [name, process.env[name]];
	}));
	const variants = await inputs();
	const names = Object.keys(variants);
	if (!names.length) throw new Error("No variants to run");
	const path = join(mkdtempSync(join(tmpdir(), "pi-eval-")), "evidence.json");
	const evidence = {
		case: basename(file), digest, node: process.version, platform: process.platform,
		started: new Date().toISOString(), variants, rounds, attempts: [],
	};
	console.log(`Evidence: ${path}`);
	for (let round = 1; round <= rounds; round++) {
		for (const name of names) {
			const start = performance.now();
			const result = observe(variants[name], credentials);
			evidence.attempts.push({ round, name, ms: Math.round(performance.now() - start), ...result });
			const json = JSON.stringify(evidence, null, 2);
			if (Object.values(credentials).some(value => json.includes(JSON.stringify(value).slice(1, -1)))) {
				throw new Error("Refusing to record an observer credential");
			}
			writeFileSync(path, json + "\n", { mode: 0o600 });
		}
		names.reverse();
	}
	return path;
}

// Always judge the serialized evidence, just as replay will.
const path = mode === "run" ? await record() : arg;
const evidence = JSON.parse(readFileSync(path, "utf8"));
if (evidence.case !== basename(file)) throw new Error("Evidence belongs to a different case");
if (evidence.digest !== digest) console.warn("Case source changed; applying current criteria to earlier evidence.");

const { variants, attempts } = evidence;
if (!Number.isSafeInteger(evidence.rounds) || evidence.rounds < 1 || !attempts.length ||
	attempts.length !== evidence.rounds * Object.keys(variants).length) throw new Error("Incomplete evidence");
const seen = new Set();
for (const { round, name } of attempts) {
	const key = `${round}:${name}`;
	if (!Number.isInteger(round) || round < 1 || round > evidence.rounds ||
		!Object.hasOwn(variants, name) || seen.has(key)) throw new Error("Duplicate or unexpected attempt");
	seen.add(key);
}

for (const { round, name, ms, observation, error } of attempts) {
	let verdict;
	try {
		if (error !== undefined) throw new Error(error);
		if (observation === undefined) throw new Error("Missing observation");
		verdict = await assess(structuredClone(variants[name]), observation);
		if (!["pass", "fail", "inconclusive", "skipped"].includes(verdict.status) || typeof verdict.detail !== "string") {
			throw new Error("Invalid verdict");
		}
	} catch (cause) {
		verdict = { status: "error", detail: cause.message };
	}
	console.log(`${round} ${name} ${ms}ms ${verdict.status}: ${verdict.detail}`);
	if (verdict.status !== "pass") process.exitCode = 1;
}
