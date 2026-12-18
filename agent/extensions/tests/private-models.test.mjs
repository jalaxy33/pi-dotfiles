import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";

const pi = join(import.meta.dirname, "../../npm/node_modules/.bin/pi");
const extension = join(import.meta.dirname, "../private-models.ts");

test("late catalog inheritance updates the startup model without changing its transport or explicit limits", (t) => {
	const dir = mkdtempSync(join(tmpdir(), "pi-private-models-"));
	t.after(() => rmSync(dir, { recursive: true, force: true }));
	const write = (file, data) => writeFileSync(join(dir, file), JSON.stringify(data));
	write("settings.json", { defaultThinkingLevel: "high" });
	write("models.json", {
		providers: {
			source: {
				api: "openai-responses", baseUrl: "https://source.invalid", apiKey: "local",
				models: [{ id: "gpt-6.3-astra", reasoning: true, contextWindow: 272000, maxTokens: 128000 }],
				modelOverrides: { "gpt-6.3-astra": { contextWindow: 872000 } },
			},
		},
	});
	write("models.private.json", {
		providers: {
			private: {
				api: "openai-completions", baseUrl: "https://private.invalid", apiKey: "local",
				models: [{ id: "alias", inherit: "source/gpt-6.3-astra", maxTokens: 4096 }],
			},
		},
	});
	const result = spawnSync(pi, ["--mode", "rpc", "--offline", "--no-session", "--no-extensions", "-e", extension, "--model", "private/alias"], {
		cwd: dir, env: { HOME: dir, PATH: process.env.PATH, PI_CODING_AGENT_DIR: dir },
		input: '{"type":"get_state"}\n', encoding: "utf8", timeout: 15000,
	});
	assert.equal(result.status, 0, result.stderr);
	const state = result.stdout.trim().split("\n").map((line) => JSON.parse(line)).find((e) => e.command === "get_state").data;
	const { provider, id, baseUrl, api, contextWindow, maxTokens } = state.model;
	assert.deepEqual([provider, id, baseUrl, api], ["private", "alias", "https://private.invalid", "openai-completions"]);
	assert.deepEqual([contextWindow, maxTokens, state.thinkingLevel], [872000, 4096, "high"]);
});
