import type { ExtensionAPI } from "@earendil-works/pi-coding-agent";
import { extendCatalog } from "./shared/model-catalog.ts";
import { readModels } from "./shared/read-models.ts";

type OverrideRule = { providers: string[]; models: string[]; override: Record<string, unknown> };

const patterns = new Map<string, RegExp>();

function compile(pattern: string): RegExp {
	let regex = patterns.get(pattern);
	if (!regex) {
		regex = new RegExp(`^(?:${pattern})$`);
		patterns.set(pattern, regex);
	}
	return regex;
}

function matches(all: string[], value: string) {
	return all.some((pattern) => pattern === "*" || compile(pattern).test(value));
}

function readRules() {
	const { modelOverrides = [] } = readModels<{ modelOverrides: OverrideRule[] }>("models.json");
	const list = (value: unknown) => Array.isArray(value) && value.length && value.every((item) => typeof item === "string" && item.trim());
	const record = (value: unknown) => value !== null && typeof value === "object" && !Array.isArray(value) && Object.keys(value).length > 0;
	if (!Array.isArray(modelOverrides)) throw new Error("models.json: modelOverrides must be an array");
	for (const rule of modelOverrides) {
		if (!list(rule?.providers) || !list(rule.models) || !record(rule.override)) {
			throw new Error("models.json: expected provider/model patterns and a non-empty override object");
		}
		for (const pattern of [...rule.providers, ...rule.models]) if (pattern !== "*") compile(pattern);
	}
	return modelOverrides;
}

const isObject = (value: unknown): value is Record<string, unknown> =>
	value !== null && typeof value === "object" && !Array.isArray(value);

function merge(base: Record<string, unknown>, own: Record<string, unknown>): Record<string, unknown> {
	const result: Record<string, unknown> = { ...base };
	for (const [key, value] of Object.entries(own)) {
		if (key === "__proto__") continue;
		const previous = result[key];
		result[key] = isObject(previous) && isObject(value) ? merge(previous, value) : value;
	}
	return result;
}

export default function modelOverrides(pi: ExtensionAPI) {
	const rules = readRules();
	if (!rules.length) return;
	extendCatalog(pi, {
		providers: undefined,
		configure(id, config, _find, listModels) {
			const active = rules.filter((rule) => matches(rule.providers, id));
			if (!active.length) return config;
			const generated: Record<string, Record<string, unknown>> = {};
			for (const model of listModels()) {
				if (model.type !== undefined && model.type !== "chat") continue;
				let override: Record<string, unknown> | undefined;
				for (const rule of active) {
					if (!matches(rule.models, model.id)) continue;
					override = override ? merge(override, rule.override) : rule.override;
				}
				if (!override) continue;
				const explicit = config?.modelOverrides?.[model.id] as Record<string, unknown> | undefined;
				generated[model.id] = explicit ? merge(override, explicit) : override;
			}
			if (!Object.keys(generated).length) return config;
			const modelOverrides = { ...config?.modelOverrides, ...generated };
			return { ...config, modelOverrides } as typeof config;
		},
		apply(model) {
			return model;
		},
	});
}
