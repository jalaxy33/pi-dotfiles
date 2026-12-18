import type { ExtensionAPI } from "@earendil-works/pi-coding-agent";
import { extendCatalog } from "./shared/model-catalog.ts";
import { readModels } from "./shared/read-models.ts";

type WindowRule = { providers: string[]; models: string[]; contextWindow: number };

function readWindows() {
	const { modelOverrides = [] } = readModels<{ modelOverrides: WindowRule[] }>("models.json");
	const windows = new Map<string, Map<string, number>>();
	const ids = (value: unknown) => Array.isArray(value) && value.length && value.every((id) => typeof id === "string" && id.trim());
	if (!Array.isArray(modelOverrides)) throw new Error("models.json: modelOverrides must be an array");
	for (const rule of modelOverrides) {
		if (!ids(rule?.providers) || !ids(rule.models) || !Number.isSafeInteger(rule.contextWindow) || rule.contextWindow <= 0) {
			throw new Error("models.json: expected provider and model IDs and a positive integer contextWindow");
		}
		for (const provider of rule.providers) {
			const models = windows.get(provider) ?? new Map<string, number>();
			for (const id of rule.models) models.set(id, rule.contextWindow);
			windows.set(provider, models);
		}
	}
	return windows;
}

export default function modelOverrides(pi: ExtensionAPI) {
	const windows = readWindows();
	if (!windows.size) return;
	extendCatalog(pi, {
		providers: new Set(windows.keys()),
		apply(model, config) {
			const limit = windows.get(model.provider)?.get(model.id);
			if (!limit || model.contextWindow >= limit) return model;
			if (config?.modelOverrides?.[model.id]?.contextWindow !== undefined ||
				config?.models?.some((m) => m.id === model.id && m.contextWindow !== undefined)) return model;
			return { ...model, contextWindow: limit };
		},
	});
}
