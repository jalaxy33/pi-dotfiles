/**
 * Patch the bundled CLIProxyAPI extension's settings lookup so its models get
 * model-specific compaction reserveTokens even when it calls
 * getCompactionSettings() without a model argument.
 */
import type { ExtensionAPI } from "@earendil-works/pi-coding-agent";
import { SettingsManager } from "@earendil-works/pi-coding-agent";

type ModelRef = { provider: string; id: string } | undefined;

const stateKey = Symbol.for("pi.compactionModelPatch.state");
const patchedKey = Symbol.for("pi.compactionModelPatch.patched");
const state = ((globalThis as Record<symbol, unknown>)[stateKey] ??= {
  model: undefined,
}) as { model: ModelRef };

export default function compactionModelPatch(pi: ExtensionAPI): void {
  const setModel = (model: { provider: string; id: string } | undefined) => {
    state.model = model
      ? { provider: model.provider, id: model.id }
      : undefined;
  };

  pi.on("session_start", (_event, ctx) => setModel(ctx.model));
  pi.on("model_select", (event) => setModel(event.model));
  pi.on("before_agent_start", (_event, ctx) => setModel(ctx.model));

  const proto = SettingsManager.prototype as unknown as Record<
    symbol,
    unknown
  > & {
    getCompactionSettings(model?: ModelRef): unknown;
  };
  if (proto[patchedKey]) return;

  const original = proto.getCompactionSettings;
  proto.getCompactionSettings = function (model?: ModelRef) {
    return original.call(this, model ?? state.model);
  };
  proto[patchedKey] = true;
}
