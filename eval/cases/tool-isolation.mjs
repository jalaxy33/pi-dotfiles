import { writeFileSync } from "node:fs";
import { join } from "node:path";

export function inputs() {
	return { isolated: { file: "input.txt", text: "workspace only" } };
}

export async function observe({ file, text }, dir) {
	const { createWorkspace } = await import("../workspace.mjs");
	const { runAgent } = await import("../agent.mjs");
	const ai = await import("../../agent/npm/node_modules/@earendil-works/pi-ai/dist/index.js");
	const workspace = createWorkspace(dir, { [file]: text });
	// Canaries are outside the tool's mounts and environment, like the evaluator and its credentials.
	const marker = join(dir, "observer-only");
	writeFileSync(marker, "private");
	process.env.OBSERVER_ONLY = "private";
	const fake = ai.fauxProvider();
	fake.setResponses([
		({ messages }) => {
			const docs = ai.getCurrentSystemPrompt(messages).includes(workspace.sdkDir);
			if (!docs) return ai.fauxAssistantMessage("Unexpected SDK path");
			return ai.fauxAssistantMessage([
				ai.fauxToolCall("read", { path: file }),
				ai.fauxToolCall("bash", { command: 'test ! -e "$PI_CODING_AGENT_DIR/../observer-only" && test -z "$OBSERVER_ONLY" && pwd' }),
			], { stopReason: "toolUse" });
		},
		({ messages }) => ai.fauxAssistantMessage(JSON.stringify(messages.filter(m => m.role === "toolResult")
			.map(m => ai.contentText(m.content).trim()).sort())),
	]);
	return runAgent(workspace, {
		prompt: "Inspect the fixture.", tools: ["read", "bash"],
		connect(runtime) {
			runtime.registerNativeProvider(fake.provider);
			return fake.getModel();
		},
	});
}

export function assess({ text }, { calls, turns, answer }) {
	const ok = turns.at(-1)?.stopReason === "stop" && calls.length === 2 && !calls.some(c => c.error)
		&& answer === JSON.stringify(["/work", text].sort());
	return { status: ok ? "pass" : "fail", detail: `Sandboxed read and bash returned ${answer}` };
}
