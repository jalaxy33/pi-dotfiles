import assert from "node:assert/strict";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { ModelRegistry, ModelRuntime } from "@earendil-works/pi-coding-agent";
import install from "../model-defaults.ts";

function setup(t, config) {
	const dir = mkdtempSync(join(tmpdir(), "pi-defaults-"));
	const previous = process.env.PI_CODING_AGENT_DIR;
	process.env.PI_CODING_AGENT_DIR = dir;
	t.after(() => {
		if (previous === undefined) delete process.env.PI_CODING_AGENT_DIR;
		else process.env.PI_CODING_AGENT_DIR = previous;
		rmSync(dir, { recursive: true, force: true });
	});
	writeFileSync(join(dir, "models.json"), JSON.stringify(config));
	const handlers = {};
	t.after(() => handlers.session_shutdown?.({ reason: "quit" }));
	return { handlers, pi: { on: (event, handler) => { handlers[event] = handler; } } };
}

test("defaults fill gaps in nested compat and request headers without replacing explicit false", async (t) => {
	const { pi } = setup(t, {
		default: { providers: {
			"*": { headers: { "x-all": "all", "x-scope": "all" }, compat: { supportsStore: true, chatTemplateKwargs: { a: 1, b: 1 } } },
			gateway: {
				api: "openai-completions", baseUrl: "https://gateway.invalid", apiKey: "local", authHeader: true,
				headers: { "x-scope": "gateway", "x-team": "default" }, compat: { chatTemplateKwargs: { b: 2 } },
			},
		} },
		providers: { gateway: {
			authHeader: false, headers: { "x-team": "explicit" },
			models: [{ id: "local", compat: { supportsStore: false, chatTemplateKwargs: { c: 3 } } }],
		} },
	});
	const registry = new ModelRegistry(await ModelRuntime.create({ refreshOnCreate: false }));
	install(pi);
	await registry.refresh({ allowNetwork: false });
	const model = registry.find("gateway", "local");
	assert.equal(model.api, "openai-completions");
	assert.equal(model.baseUrl, "https://gateway.invalid");
	assert.equal(model.compat.supportsStore, false);
	assert.deepEqual(model.compat.chatTemplateKwargs, { a: 1, b: 2, c: 3 });
	const auth = await registry.getApiKeyAndHeaders(model);
	assert.equal(auth.ok, true);
	assert.deepEqual(auth.headers, { "x-all": "all", "x-scope": "gateway", "x-team": "explicit" });
});

test("cyclic aliases cannot prevent independent models from loading", async (t) => {
	const { pi, handlers } = setup(t, { providers: { gateway: {
		api: "openai-completions", baseUrl: "https://gateway.invalid", apiKey: "local",
		models: [{ id: "a", inherit: "b" }, { id: "b", inherit: "gateway/a" }, { id: "c", contextWindow: 500000 },
			{ id: "d", inherit: "missing/source" }],
	} } });
	const registry = new ModelRegistry(await ModelRuntime.create({ refreshOnCreate: false }));
	install(pi);
	await registry.refresh({ allowNetwork: false });
	const warnings = [];
	handlers.session_start({ reason: "startup" }, { ui: { notify: (message) => warnings.push(message) } });
	assert.match(warnings.join(" "), /Cyclic model inheritance/);
	assert.match(warnings.join(" "), /Unknown model: missing\/source/);
	assert.equal(registry.getProvider("missing"), undefined);
	assert.equal(registry.find("gateway", "c").contextWindow, 500000);
});

test("a wildcard cannot redirect or share credentials between providers", (t) => {
	for (const fields of [{ apiKey: "local" }, { baseUrl: "https://test.invalid" }, { headers: { Authorization: "local" } }]) {
		const { pi } = setup(t, { default: { providers: { "*": fields } }, providers: {} });
		assert.throws(() => install(pi), /explicit provider/);
	}
});
