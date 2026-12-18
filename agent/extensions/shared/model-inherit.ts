import type { ProviderModelConfig } from "@earendil-works/pi-coding-agent";

type ChatModel = Extract<ProviderModelConfig, { type?: "chat" }>;
export type ModelEntry = Partial<ChatModel> & { id: string; inherit?: string };

function modelWithDefaults(entry: ModelEntry, parent: ChatModel | undefined, compat: ChatModel["compat"]): ChatModel {
	const { inherit: _inherit, ...own } = entry;
	// Transport, headers and compatibility belong to the destination, not the source model.
	return {
		name: parent?.name ?? entry.id,
		reasoning: parent?.reasoning ?? false,
		thinkingLevelMap: parent?.thinkingLevelMap,
		input: parent?.input ?? ["text"],
		inputLimits: parent?.inputLimits,
		contextWindow: parent?.contextWindow ?? 128000,
		maxTokens: parent?.maxTokens ?? 16384,
		...own,
		cost: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0, ...parent?.cost, ...entry.cost },
		compat: compat ? { ...compat, ...entry.compat } : entry.compat,
	};
}

type Source = {
	entries(provider: string): ModelEntry[] | undefined;
	find(provider: string, id: string): ChatModel | undefined;
};

export function resolveModel(provider: string, entry: ModelEntry, source: Source, compat?: ChatModel["compat"], chain: string[] = []): ChatModel {
	if (typeof entry?.id !== "string" || !entry.id || (entry.inherit !== undefined && typeof entry.inherit !== "string")) {
		throw new Error(`Invalid model in ${provider}`);
	}
	const ref = entry.inherit;
	if (!ref) return modelWithDefaults(entry, undefined, compat);
	const slash = ref.indexOf("/");
	const from = slash < 0 ? provider : ref.slice(0, slash);
	const id = ref.slice(slash + 1);
	const key = `${from}/${id}`;
	if (chain.includes(key)) throw new Error(`Cyclic model inheritance: ${key}`);
	const local = source.entries(from)?.find((m) => m.id === id);
	const parent = local ? resolveModel(from, local, source, undefined, [...chain, key]) : source.find(from, id);
	return modelWithDefaults(entry, parent, compat);
}
