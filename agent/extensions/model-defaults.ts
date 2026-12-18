import type { ExtensionAPI } from "@earendil-works/pi-coding-agent";
import { extendCatalog, type ProviderSettings } from "./shared/model-catalog.ts";
import { resolveModel } from "./shared/model-inherit.ts";
import { readModels } from "./shared/read-models.ts";

type Defaults = Omit<ProviderSettings, "models" | "modelOverrides">;
type ModelsFile = { providers: Record<string, ProviderSettings>; default: { providers?: Record<string, Defaults> } };
const isObject = (value: unknown): value is Record<string, unknown> =>
	value !== null && typeof value === "object" && !Array.isArray(value);

// Nested compatibility options merge by field; false, null and arrays are explicit values.
function merge(base: object, own: object): object {
	const result: Record<string, unknown> = { ...base };
	for (const [key, value] of Object.entries(own)) {
		const previous = result[key];
		if (key !== "__proto__") result[key] = isObject(previous) && isObject(value) ? merge(previous, value) : value;
	}
	return result;
}

function validate(id: string, defaults: Defaults) {
	const where = `models.json: default.providers["${id}"]`;
	if (!isObject(defaults)) throw new Error(`${where} must be an object`);
	for (const [key, value] of Object.entries(defaults)) {
		if (id === "*" && (key === "apiKey" || key === "baseUrl")) {
			throw new Error(`${where}.${key} needs an explicit provider`);
		}
		if (key === "headers" && isObject(value) && Object.values(value).every((v) => typeof v === "string")) {
			if (id === "*" && Object.keys(value).some((name) => /^(authorization|proxy-authorization|cookie|x-api-key)$/i.test(name))) {
				throw new Error(`${where}.headers needs an explicit provider for authentication`);
			}
			continue;
		}
		if (key === "compat" && isObject(value)) continue;
		if (key === "authHeader" && typeof value === "boolean") continue;
		if (["name", "api", "apiKey", "baseUrl"].includes(key) && typeof value === "string" && value) continue;
		throw new Error(`Invalid or unsupported default: ${where}.${key}`);
	}
}

export default function modelDefaults(pi: ExtensionAPI) {
	const { default: block, providers = {} } = readModels<ModelsFile>("models.json");
	const defaults = block?.providers ?? {};
	const byProvider = new Map<string, Defaults>();
	for (const [id, fields] of Object.entries(defaults)) {
		validate(id, fields);
		byProvider.set(id, merge(defaults["*"] ?? {}, fields));
	}
	const ids = new Set(byProvider.keys());
	for (const [id, provider] of Object.entries(providers)) {
		if (provider.models?.some((entry) => entry.inherit !== undefined)) ids.add(id);
	}
	if (!ids.size) return;

	const issues = new Map<string, string>();
	const forProvider = (id: string) => byProvider.get(id) ?? byProvider.get("*") ?? {};
	extendCatalog(pi, {
		providers: ids.has("*") ? undefined : ids,
		configure(id, explicit, find) {
			// Let Pi resolve header values and authentication. Apply compat later, since Pi
			// treats provider-level compat as an override of the built-in model's values.
			const { compat: _compat, ...connection } = forProvider(id);
			let config = explicit;
			if (Object.keys(connection).length) {
				config = { compat: {}, ...merge(connection, explicit ?? {}) };
			}
			if (!config?.models?.some((entry) => entry.inherit !== undefined)) return config;
			const source = {
				entries: (name: string) => providers[name]?.models,
				find(provider: string, model: string) {
					const parent = find(provider, model);
					if (!parent) throw new Error(`Unknown model: ${provider}/${model}`);
					return parent;
				},
			};
			const models = config.models.map((entry) => {
				if (entry.inherit === undefined) return entry;
				const key = `${id}/${entry.id}`;
				try {
					const resolved = resolveModel(id, entry, source);
					issues.delete(key);
					return resolved;
				} catch (error) {
					issues.set(key, error instanceof Error ? error.message : `Invalid inheritance: ${key}`);
					return entry;
				}
			});
			return { ...config, models };
		},
		apply(model) {
			const compat = forProvider(model.provider).compat;
			return compat ? { ...model, compat: merge(compat, model.compat ?? {}) } : model;
		},
	});
	pi.on("session_start", (_event, ctx) => {
		for (const message of new Set(issues.values())) ctx.ui.notify(`models.json: ${message}`, "warning");
	});
}
