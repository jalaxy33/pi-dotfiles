import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";

const pi = join(import.meta.dirname, "../../npm/node_modules/.bin/pi");
const extension = join(import.meta.dirname, "../model-overrides.ts");
const defaults = join(import.meta.dirname, "../model-defaults.ts");

test("shared windows survive provider registration order and respect native overrides", (t) => {
	const dir = mkdtempSync(join(tmpdir(), "pi-model-overrides-"));
	t.after(() => rmSync(dir, { recursive: true, force: true }));
	const endpoint = { api: "openai-responses", baseUrl: "https://test.invalid", apiKey: "local" };
	const model = { id: "gpt-6.3-astra", name: "Astra", contextWindow: 272000, maxTokens: 128000, reasoning: true,
		input: ["text"], cost: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0 } };
	const catalog = join(dir, "catalog.ts");
	const models = [model, { ...model, id: "larger", contextWindow: 1050000 }, { ...model, id: "gpt-6-future" }];
	writeFileSync(catalog, `export default function (pi) { pi.registerProvider("cliproxyapi", ${JSON.stringify({ ...endpoint, models })}); }`);
	writeFileSync(join(dir, "models.json"), JSON.stringify({
		default: { providers: { "*": { compat: { supportsStore: false } } } },
		providers: {
			gateway: { ...endpoint, api: "openai-completions", models: [{ id: "alias", inherit: `cliproxyapi/${model.id}`, maxTokens: 4096 }] },
			"openai-codex": { apiKey: "local" },
			pinned: { ...endpoint, models: [model], modelOverrides: { [model.id]: { contextWindow: 320000 } } },
			other: { ...endpoint, models: [model] },
		},
		modelOverrides: [{ providers: ["cliproxyapi", "openai-codex", "pinned"], models: [model.id, "larger"], contextWindow: 872000 }],
	}));
	function run(args, input = "") {
		const result = spawnSync(pi, ["--offline", "--no-session", "--no-extensions", ...args], {
			cwd: dir, env: { HOME: dir, PATH: process.env.PATH, PI_CODING_AGENT_DIR: dir },
			input, encoding: "utf8", timeout: 15000,
		});
		assert.equal(result.status, 0, result.stderr);
		return result.stdout;
	}
	const list = run(["-e", defaults, "-e", extension, "-e", catalog, "--list-models"]);
	assert.match(list, /gateway\s+alias\s+872K\s+4\.1K/);
	assert.match(list, /cliproxyapi\s+gpt-6\.3-astra\s+872K\s+128K/);
	assert.match(list, /openai-codex\s+gpt-6\.3-astra\s+872K/);
	assert.match(list, /pinned\s+gpt-6\.3-astra\s+320K/);
	assert.match(list, /other\s+gpt-6\.3-astra\s+272K/);
	assert.match(list, /cliproxyapi\s+gpt-6-future\s+272K/);
	const rpc = run(["-e", catalog, "-e", extension, "-e", defaults, "--mode", "rpc", "--model", `cliproxyapi/${model.id}`],
		'{"type":"get_state"}\n{"type":"get_available_models"}\n');
	const events = rpc.trim().split("\n").map((line) => JSON.parse(line));
	const data = (command) => events.find((event) => event.command === command).data;
	assert.equal(data("get_state").model.contextWindow, 872000);
	const available = data("get_available_models").models;
	assert.equal(available.find((m) => m.id === "larger").contextWindow, 1050000);
	const alias = available.find((m) => m.id === "alias");
	assert.deepEqual([alias.api, alias.contextWindow, alias.compat.supportsStore], ["openai-completions", 872000, false]);
});

test("reload replaces the live window and removing the rule restores the provider catalog", async (t) => {
	const dir = mkdtempSync(join(tmpdir(), "pi-reload-overrides-"));
	t.after(() => rmSync(dir, { recursive: true, force: true }));
	const previous = process.env.PI_CODING_AGENT_DIR;
	process.env.PI_CODING_AGENT_DIR = dir;
	t.after(() => {
		if (previous === undefined) delete process.env.PI_CODING_AGENT_DIR;
		else process.env.PI_CODING_AGENT_DIR = previous;
	});
	const { ModelRegistry, ModelRuntime } = await import("@earendil-works/pi-coding-agent");
	const { default: install } = await import(extension);
	const runtime = await ModelRuntime.create({ refreshOnCreate: false });
	const registry = new ModelRegistry(runtime);
	const provider = "openai-codex";
	const id = "gpt-6.3-astra";
	const builtin = registry.find(provider, id);
	const original = builtin.contextWindow;
	const ctx = { modelRegistry: registry, model: builtin };
	const handlers = {};
	let thinking = "high";
	const api = {
		on: (event, handler) => { handlers[event] = handler; },
		getThinkingLevel: () => thinking,
		setThinkingLevel: (level) => { thinking = level; },
		setModel: async (model) => { ctx.model = model; thinking = "medium"; return true; },
	};
	for (const limit of [872000, 500000]) {
		writeFileSync(join(dir, "models.json"), JSON.stringify({
			providers: {}, modelOverrides: [{ providers: [provider], models: [id], contextWindow: limit }],
		}));
		install(api);
		await handlers.session_start({ reason: "reload" }, ctx);
		assert.equal(ctx.model.contextWindow, limit);
		assert.equal(builtin.contextWindow, original);
		assert.equal(thinking, "high");
		await registry.refresh({ allowNetwork: false });
		assert.equal(registry.find(provider, id).contextWindow, limit);
		await handlers.session_shutdown({ reason: "reload" }, ctx);
		assert.equal(ctx.model.contextWindow, original);
		assert.equal(registry.find(provider, id).contextWindow, original);
	}
});
