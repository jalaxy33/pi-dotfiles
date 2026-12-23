import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { join } from "node:path";
import * as pi from "../agent/npm/node_modules/@earendil-works/pi-coding-agent/dist/index.js";
import { createToolDefinition } from "../agent/npm/node_modules/@earendil-works/pi-coding-agent/dist/core/tools/index.js";

export async function runAgent(workspace, options) {
	// Pi puts its documentation paths in the prompt. They must resolve inside the tool sandbox.
	const previous = process.env.PI_PACKAGE_DIR;
	process.env.PI_PACKAGE_DIR = workspace.sdkDir;
	try {
		return await runSession(workspace, options);
	} finally {
		if (previous === undefined) delete process.env.PI_PACKAGE_DIR;
		else process.env.PI_PACKAGE_DIR = previous;
	}
}

// Provider setup is deliberately separate from the JSON inputs. Never pass credentials to tools.
async function runSession(workspace, { prompt, append = "", tools, thinking, connect, timeout = 135_000, maxTurns = 20 }) {
	const { agentDir } = workspace;
	const settingsManager = pi.SettingsManager.inMemory({
		cacheWarming: "off", retry: { enabled: false }, providerRetry: { maxRetries: 0 }, compaction: { enabled: false },
	});
	const resourceLoader = new pi.DefaultResourceLoader({
		cwd: agentDir, agentDir, settingsManager, appendSystemPrompt: append ? [append] : [],
		noContextFiles: true, noExtensions: true, noThemes: true, noPromptTemplates: true,
	});
	await resourceLoader.reload();
	const { skills, diagnostics } = resourceLoader.getSkills();
	if (diagnostics.length) throw new Error(diagnostics.map(d => d.message).join("; "));
	const modelRuntime = await pi.ModelRuntime.create({
		authPath: join(agentDir, "auth.json"), modelsPath: null, modelsStorePath: join(agentDir, "catalog.json"),
		allowModelNetwork: false, refreshOnCreate: false,
	});
	const model = await connect(modelRuntime);
	if (!model) throw new Error("No evaluation model selected");
	const turns = [], calls = [];
	const customTools = tools.map(name => ({
		...createToolDefinition(name, "/work"),
		async execute(id, params) {
			const call = { turn: turns.length, name, params };
			calls.push(call);
			const start = performance.now();
			try {
				const result = workspace.tool(name, id, params);
				call.chars = result.content.reduce((n, part) => n + (part.text?.length ?? 0), 0);
				return result;
			} catch (error) {
				call.error = error.message.slice(0, 300);
				throw error;
			} finally {
				call.ms = Math.round(performance.now() - start);
			}
		},
	}));
	const { session } = await pi.createAgentSession({
		cwd: "/work", agentDir, settingsManager, resourceLoader, modelRuntime, model, thinkingLevel: thinking,
		tools, customTools, sessionManager: pi.SessionManager.inMemory("/work"),
	});
	let limit;
	const stop = reason => { limit = reason; void session.abort(); };
	const timer = setTimeout(() => stop("timeout"), timeout);
	try {
		// Fail closed if an SDK change would route a call to a host tool.
		assert.deepEqual(session.getActiveToolNames().sort(), [...tools].sort());
		for (const def of customTools) assert.equal(session.getToolDefinition(def.name).execute, def.execute);
		if (thinking) assert.equal(session.thinkingLevel, thinking);
		const system = session.systemPrompt.replaceAll(agentDir, "<agent>").replaceAll(pi.getPackageDir(), "<sdk>");
		session.subscribe(event => {
			if (event.type !== "message_end" || event.message.role !== "assistant") return;
			const { usage, stopReason } = event.message;
			const { input, cacheRead, cacheWrite, output, totalTokens } = usage ?? {};
			turns.push({ input, cacheRead, cacheWrite, output, totalTokens, stopReason });
			if (turns.length >= maxTurns && stopReason === "toolUse") stop("turn limit");
		});
		const start = performance.now();
		await session.prompt(prompt);
		return {
			pi: pi.VERSION, provider: model.provider, model: model.id, thinking: session.thinkingLevel,
			systemHash: createHash("sha256").update(system).digest("hex"), skills: skills.map(s => s.name),
			elapsed: Math.round(performance.now() - start), limit, turns, calls, answer: session.getLastAssistantText(),
		};
	} finally {
		clearTimeout(timer);
		session.dispose();
	}
}
