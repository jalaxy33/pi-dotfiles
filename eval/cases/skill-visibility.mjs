import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";

export function inputs() {
	const skill = { name: "review", description: "Review the requested changes.", body: "Review the diff.", argument: "staged" };
	return { advertised: { ...skill, explicit: false }, explicit: { ...skill, explicit: true } };
}

export async function observe({ name, description, body, explicit, argument }, dir) {
	const pi = await import("../../agent/npm/node_modules/@earendil-works/pi-coding-agent/dist/index.js");
	const ai = await import("../../agent/npm/node_modules/@earendil-works/pi-ai/dist/index.js");
	const agentDir = join(dir, "agent");
	const folder = join(agentDir, "skills", name);
	mkdirSync(folder, { recursive: true });
	writeFileSync(join(folder, "SKILL.md"), `---
name: ${name}
description: ${description}
disable-model-invocation: ${explicit}
---
${body}
`);

	const settingsManager = pi.SettingsManager.inMemory({ cacheWarming: "off", retry: { enabled: false } });
	const resourceLoader = new pi.DefaultResourceLoader({
		cwd: dir, agentDir, settingsManager, noContextFiles: true, noExtensions: true, noThemes: true, noPromptTemplates: true,
	});
	await resourceLoader.reload();
	const modelRuntime = await pi.ModelRuntime.create({ modelsPath: null, refreshOnCreate: false, allowModelNetwork: false });
	const fake = ai.fauxProvider({ provider: "probe", models: [{ id: "fixture" }] });
	modelRuntime.registerNativeProvider(fake.provider);

	// Inspect the request Pi sends, not a copy of its prompt formatting logic.
	let request;
	fake.setResponses([({ messages }) => {
		const user = messages.find(m => m.role === "user");
		const normalize = text => text.replaceAll(dir, "<fixture>").replaceAll(pi.getPackageDir(), "<sdk>");
		request = {
			version: pi.VERSION,
			system: normalize(ai.getCurrentSystemPrompt(messages)),
			user: normalize(ai.contentText(user.content)),
		};
		return ai.fauxAssistantMessage("ok");
	}]);
	const { session } = await pi.createAgentSession({
		cwd: dir, agentDir, settingsManager, resourceLoader, modelRuntime, model: fake.getModel(),
		tools: ["read"], sessionManager: pi.SessionManager.inMemory(dir),
	});
	try {
		await session.prompt(`/skill:${name} ${argument}`);
		if (!request || session.getLastAssistantText() !== "ok") throw new Error("Mock provider did not complete");
		return request;
	} finally {
		session.dispose();
	}
}

export function assess({ description, body, explicit, argument }, { version, system, user }) {
	const visible = system.includes(description);
	const expanded = user.includes(body) && user.endsWith(argument);
	return {
		status: visible !== explicit && expanded && !system.includes(body) ? "pass" : "fail",
		detail: `Pi ${version}: advertised=${visible}, expanded=${expanded}, normalized system prompt=${system.length} chars`,
	};
}
