import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";

const pi = join(import.meta.dirname, "../../npm/node_modules/.bin/pi");
const extension = join(import.meta.dirname, "../model-overrides.ts");

test("shared regex rules override model fields across providers and explicit overrides win", (t) => {
	const dir = mkdtempSync(join(tmpdir(), "pi-model-overrides-"));
	t.after(() => rmSync(dir, { recursive: true, force: true }));
	const endpoint = { api: "openai-responses", baseUrl: "https://test.invalid", apiKey: "local" };
	const model = { id: "gpt-6.3-astra", name: "Astra", contextWindow: 272000, maxTokens: 128000, reasoning: true,
		input: ["text"], cost: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0 } };
	const catalog = join(dir, "catalog.ts");
	const models = [
		model,
		{ ...model, id: "gpt-6.2-sol" },
		{ ...model, id: "gpt-6-astra-healthcare", contextWindow: 1050000 },
		{ ...model, id: "gpt-4o", contextWindow: 128000 },
	];
	writeFileSync(catalog, `export default function (pi) { pi.registerProvider("cliproxyapi", ${JSON.stringify({ ...endpoint, models })}); }`);
	writeFileSync(join(dir, "models.json"), JSON.stringify({
		providers: {
			"openai-codex": {
				apiKey: "local",
				modelOverrides: { "gpt-6.3-astra": { contextWindow: 320000, cost: { output: 9 } } },
			},
		},
		modelOverrides: [{
			providers: ["cliproxyapi", "openai-codex", "openai"],
			models: ["^gpt-(?:5\\.6|6(?:\\.\\d+)?)-(?:astra|luna|sol|terra)$"],
			override: {
				contextWindow: 872000,
				maxTokens: 64000,
				cost: { input: 1, output: 2 },
				compat: { supportsStore: false },
				thinkingLevelMap: { high: "high" },
			},
		}],
	}));
	const result = spawnSync(pi, ["--offline", "--no-session", "--no-extensions", "-e", catalog, "-e", extension,
		"--mode", "rpc", "--model", "cliproxyapi/gpt-6.3-astra"], {
		cwd: dir, env: { HOME: dir, PATH: process.env.PATH, PI_CODING_AGENT_DIR: dir },
		input: '{"type":"get_available_models"}\n', encoding: "utf8", timeout: 15000,
	});
	assert.equal(result.status, 0, result.stderr);
	const events = result.stdout.trim().split("\n").map((line) => JSON.parse(line));
	const available = events.find((event) => event.command === "get_available_models").data.models;
	const find = (provider, id) => available.find((m) => m.provider === provider && m.id === id);
	const astra = find("cliproxyapi", "gpt-6.3-astra");
	assert.equal(astra.contextWindow, 872000);
	assert.equal(astra.maxTokens, 64000);
	assert.deepEqual(astra.cost, { input: 1, output: 2, cacheRead: 0, cacheWrite: 0 });
	assert.equal(astra.compat.supportsStore, false);
	assert.equal(astra.thinkingLevelMap.high, "high");
	assert.equal(find("cliproxyapi", "gpt-6.2-sol").contextWindow, 872000);
	assert.equal(find("cliproxyapi", "gpt-6-astra-healthcare").contextWindow, 1050000);
	assert.equal(find("cliproxyapi", "gpt-4o").contextWindow, 128000);
	const explicit = find("openai-codex", "gpt-6.3-astra");
	assert.equal(explicit.contextWindow, 320000);
	assert.equal(explicit.maxTokens, 64000);
	assert.equal(explicit.cost.input, 1);
	assert.equal(explicit.cost.output, 9);
});
