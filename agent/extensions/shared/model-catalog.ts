import { join } from "node:path";
import type { AnyModel, Api, Model, Provider } from "@earendil-works/pi-ai";
import { getAgentDir, ModelRuntime, type ExtensionAPI, type ExtensionContext, type ProviderConfig } from "@earendil-works/pi-coding-agent";
import type { ModelEntry } from "./model-inherit.ts";

export type ProviderSettings = Pick<ProviderConfig, "name" | "api" | "baseUrl" | "apiKey" | "authHeader" | "headers"> & {
	compat?: ModelEntry["compat"];
	models?: ModelEntry[];
	modelOverrides?: Record<string, Partial<ModelEntry>>;
};

type FindModel = (provider: string, id: string) => Model<Api> | undefined;
type ListModels = () => Model<Api>[];
type CatalogRule = {
	providers?: Set<string>;
	configure?(id: string, config: ProviderSettings | undefined, find: FindModel, listModels: ListModels): ProviderSettings | undefined;
	apply(model: Model<Api>, config?: ProviderSettings): Model<Api>;
};

// Pi 1.10 has no catalog transform event. Composition runs before --list-models and on every
// refresh. Re-registering the providers instead would replace their transports and catalogs.
type Runtime = {
	modelsPath?: string;
	config: { getProvider(id: string): ProviderSettings | undefined };
	composeProvider(id: string): Provider | undefined;
};

// Pi can load separate copies of this module. Share one hook per pending extension load.
const pending = Symbol.for("pi.agent.model-catalog");
type Hook = Runtime["composeProvider"] & { [pending]?: { path: string; rules: CatalogRule[] } };

export function extendCatalog(pi: ExtensionAPI, rule: CatalogRule) {
	const path = join(getAgentDir(), "models.json");
	const prototype = ModelRuntime.prototype as unknown as Runtime;
	const original = prototype.composeProvider as Hook;
	if (typeof original !== "function") throw new Error("This Pi version does not expose ModelRuntime.composeProvider");
	if (original[pending]?.path === path) {
		original[pending].rules.push(rule);
		return;
	}
	const rules = [rule];
	const resolving = new Set<string>();
	let runtime: Runtime | undefined;
	const compose: Hook = function (this: Runtime, id: string): Provider | undefined {
		if (this.modelsPath !== path) return original.call(this, id);
		// The factory has no registry. Move the hook off the prototype as soon as Pi calls it.
		if (!runtime) {
			runtime = this;
			this.composeProvider = compose;
			if (prototype.composeProvider === compose) prototype.composeProvider = original;
		}
		const active = rules.filter((r) => !r.providers || r.providers.has(id));
		if (!active.length || resolving.has(id)) return original.call(this, id);
		const explicit = this.config.getProvider(id);
		// A wildcard must not resurrect an unregistered provider.
		const existing = explicit ? undefined : original.call(this, id);
		if (!explicit && !existing) return;
		let config = explicit;
		// Providers can be composed in either order, before the registry has a complete snapshot.
		const find: FindModel = (source, model) => this.composeProvider(source)?.getModels().find((m) => m.id === model);
		let baseModels: Model<Api>[] | undefined;
		const listModels: ListModels = () => {
			if (!baseModels) {
				const provider = original.call(this, id);
				baseModels = provider ? (provider.getAllModels?.() ?? provider.getModels()) : [];
			}
			return baseModels;
		};
		resolving.add(id);
		try {
			for (const r of active) if (r.configure) config = r.configure(id, config, find, listModels);
		} finally {
			resolving.delete(id);
		}
		// Only this composition sees the defaults. Leave Pi's frozen models.json snapshot intact.
		const view = config === explicit ? this : Object.assign(Object.create(this), {
			config: { getProvider: (key: string) => key === id ? config : this.config.getProvider(key) },
		});
		const provider = config ? original.call(view, id) : existing;
		if (!provider) return;
		const apply = <T extends AnyModel>(model: T): T => {
			if (model.type !== undefined && model.type !== "chat") return model;
			return active.reduce<Model<Api>>((m, r) => r.apply(m, explicit), model) as T;
		};
		return {
			...provider,
			getModels: () => provider.getModels().map(apply),
			getAllModels: () => (provider.getAllModels?.() ?? provider.getModels()).map(apply),
		};
	};

	// /reload keeps the selected model. Never mutate it: it can be the shared built-in entry.
	async function refresh(ctx: ExtensionContext) {
		const providers = rules.some((r) => !r.providers) ? undefined : [...new Set(rules.flatMap((r) => [...r.providers!]))];
		await ctx.modelRegistry.refresh({ allowNetwork: false, providers });
		const current = ctx.model;
		if (!current || (providers && !providers.includes(current.provider))) return;
		const fresh = ctx.modelRegistry.find(current.provider, current.id);
		if (!fresh || JSON.stringify(fresh) === JSON.stringify(current)) return;
		const thinking = pi.getThinkingLevel();
		if (await pi.setModel(fresh) && pi.getThinkingLevel() !== thinking) pi.setThinkingLevel(thinking);
	}

	compose[pending] = { path, rules };
	prototype.composeProvider = compose;
	pi.on("session_start", async ({ reason }, ctx) => {
		if (reason === "reload") await refresh(ctx);
	});
	pi.on("session_shutdown", async ({ reason }, ctx) => {
		if (prototype.composeProvider === compose) prototype.composeProvider = original;
		if (runtime?.composeProvider === compose) Reflect.deleteProperty(runtime, "composeProvider");
		if (reason === "reload") await refresh(ctx);
	});
}
