import { getBuiltinModels, getBuiltinProviders } from "@earendil-works/pi-ai/providers/all";
import type { ExtensionAPI, ExtensionContext } from "@earendil-works/pi-coding-agent";
import type { ProviderSettings } from "./shared/model-catalog.ts";
import { resolveModel } from "./shared/model-inherit.ts";
import { readModels } from "./shared/read-models.ts";

type PrivateProvider = ProviderSettings & { models: NonNullable<ProviderSettings["models"]> };
type ChatModel = ReturnType<typeof resolveModel>;

export default function privateModels(pi: ExtensionAPI) {
	const { providers = {} } = readModels<{ providers: Record<string, PrivateProvider> }>("models.private.json");
	if (!Object.keys(providers).length) return;
	const builtins = getBuiltinProviders();
	const { providers: publicProviders = {} } = readModels<{ providers: object }>("models.json");
	const reserved = new Set<string>([...builtins, "radius", ...Object.keys(publicProviders)]);
	const registered = new Map<string, ChatModel[]>();
	const warnings = new Set<string>();

	function register(ctx?: ExtensionContext) {
		const registry = ctx?.modelRegistry;
		const source = {
			entries: (id: string) => reserved.has(id) ? undefined : providers[id]?.models,
			find(provider: string, id: string) {
				if (registry) {
					const model = registry.find(provider, id);
					if (!model) warnings.add(`Unknown model: ${provider}/${id}`);
					return model;
				}
				const builtin = builtins.find((p) => p === provider);
				return builtin && getBuiltinModels(builtin).find((m) => m.id === id);
			},
		};

		for (const [id, provider] of Object.entries(providers)) {
			const prior = registered.get(id);
			if (reserved.has(id) || (registry && registry.getRegisteredProviderConfig(id)?.models !== prior)) {
				warnings.add(`Provider already exists: ${id}`);
				continue;
			}
			if (!id || !provider?.api || !provider.baseUrl || !Array.isArray(provider.models) || !provider.models.length) {
				warnings.add(`Invalid private provider: ${id}`);
				continue;
			}
			const { name, api, baseUrl, apiKey, authHeader, headers } = provider;
			let models: ChatModel[];
			try {
				models = provider.models.map((entry) => resolveModel(id, entry, source, provider.compat));
			} catch (error) {
				warnings.add(error instanceof Error ? error.message : `Invalid private provider: ${id}`);
				continue;
			}
			if (prior && JSON.stringify(models) === JSON.stringify(prior)) continue;
			pi.registerProvider(id, { name, api, baseUrl, apiKey, authHeader, headers, models });
			registered.set(id, models);
		}
	}

	function sync(ctx: ExtensionContext) {
		const previous = ctx.model;
		register(ctx);
		for (const message of warnings) ctx.ui.notify(`models.private.json: ${message}`, "warning");
		warnings.clear();
		// Pi refreshes the active model on registration but keeps the level clamped by the startup model.
		if (previous && registered.has(previous.provider) && !previous.reasoning && ctx.model?.reasoning && pi.getThinkingLevel() === "off") {
			const settings = pi.getSettings();
			pi.setThinkingLevel(settings.modelThinkingLevels?.[`${previous.provider}/${previous.id}`] ?? settings.defaultThinkingLevel ?? "medium");
		}
	}

	// Startup selection precedes session_start. Extension catalogs only exist in the second pass.
	register();
	pi.on("session_start", (_event, ctx) => sync(ctx));
	pi.on("model_select", ({ model }, ctx) => {
		if (registered.has(model.provider)) sync(ctx);
	});
}
