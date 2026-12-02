// Collapsed tool blocks show PREVIEW_LINES lines instead of Pi's per-tool defaults
// (grep 15, find 20, ls 20, write 10, tools without a renderer 10; read and edit
// keep their own layout). Long bash and powershell commands and long write contents
// stop at CALL_PREVIEW_LINES in the call block. Built-in renderers are wrapped, not
// replaced, so highlighting, truncation warnings and the expand hint stay intact.
import { Container, Text, getCapabilities, imageFallback, type Component } from "@earendil-works/pi-tui";
import type { ExtensionAPI, Theme, ToolRendererResolver, ToolRenderers } from "@earendil-works/pi-coding-agent";

const PREVIEW_LINES = 5;
const CALL_PREVIEW_LINES = 3;

// Pi keeps one renderer state object per tool row, shared by both slots; reused
// components keep redraws cheap, so each slot remembers its own.
interface PreviewState {
	result?: Component;
	call?: Component;
}

interface HintContext {
	keyHint(keybinding: string, description: string): string;
}

function textOf(result: { content: Array<{ type: string; text?: string }> }): string {
	return result.content
		.filter((part) => part.type === "text")
		.map((part) => part.text ?? "")
		.join("\n");
}

function countLines(text: string): number {
	const lines = text.split("\n");
	let end = lines.length;
	while (end > 0 && lines[end - 1] === "") end--;
	return end;
}

function hintLine(theme: Theme, context: HintContext, hidden: number, total?: number): string {
	const totalText = total === undefined ? "" : ` ${total} total,`;
	const lines = `${hidden} more ${hidden === 1 ? "line" : "lines"},${totalText}`;
	return theme.fg("muted", `... (${lines}`) + ` ${context.keyHint("app.tools.expand", "to expand")}` + theme.fg("muted", ")");
}

function withHint(inner: Component, hint: Text): Container {
	const container = new Container();
	container.addChild(inner);
	container.addChild(hint);
	return container;
}

// Replaces the text blocks with the preview and keeps images and other blocks.
function previewContent(content: Array<{ type: string; text?: string }>, preview: string): Array<{ type: string; text?: string }> {
	return [{ type: "text", text: preview }, ...content.filter((part) => part.type !== "text")];
}

function wrapResult(builtin: NonNullable<ToolRenderers["renderResult"]>): NonNullable<ToolRenderers["renderResult"]> {
	return (result, options, theme, context) => {
		const state = context.state as PreviewState;
		const render = (target: typeof result, expanded: boolean) =>
			builtin(target, { ...options, expanded }, theme, { ...context, expanded, lastComponent: state.result });

		const text = textOf(result);
		const total = countLines(text);
		if (options.expanded || total <= PREVIEW_LINES) {
			const inner = render(result, options.expanded);
			state.result = inner;
			return inner;
		}

		// Render the built-in as if expanded, on already shortened output: no truncation,
		// no duplicate hint, and the original colours and warnings survive.
		const preview = text.split("\n").slice(0, PREVIEW_LINES).join("\n");
		const inner = render({ ...result, content: previewContent(result.content, preview) }, true);
		state.result = inner;
		return withHint(inner, new Text(hintLine(theme, context, total - PREVIEW_LINES), 0, 0));
	};
}

function wrapWriteCall(builtin: NonNullable<ToolRenderers["renderCall"]>): NonNullable<ToolRenderers["renderCall"]> {
	return (args, theme, context) => {
		const state = context.state as PreviewState;
		const render = (target: typeof args, expanded: boolean) =>
			builtin(target, theme, { ...context, expanded, lastComponent: state.call });

		const content = (args as { content?: unknown }).content;
		if (typeof content !== "string" || context.expanded) {
			const inner = render(args, context.expanded);
			state.call = inner;
			return inner;
		}

		const normalized = content.replace(/\r/g, "");
		const lines = normalized.split("\n");
		const total = countLines(normalized);
		if (total <= PREVIEW_LINES) {
			const inner = render(args, false);
			state.call = inner;
			return inner;
		}

		// The preview lives in the call block: shorten the content and let the built-in
		// highlight it as expanded, then add the hint it would have drawn.
		const inner = render({ ...args, content: lines.slice(0, PREVIEW_LINES).join("\n") }, true);
		state.call = inner;
		return withHint(inner, new Text(hintLine(theme, context, total - PREVIEW_LINES, total), 0, 0));
	};
}

// A shell command grows the call block by one line per line, and the built-in shell
// renderer always draws all of them. Only the first lines are drawn until the row
// is expanded.
function wrapCommandCall(builtin: NonNullable<ToolRenderers["renderCall"]>): NonNullable<ToolRenderers["renderCall"]> {
	return (args, theme, context) => {
		const state = context.state as PreviewState;
		const render = (target: typeof args, expanded: boolean) =>
			builtin(target, theme, { ...context, expanded, lastComponent: state.call });

		const command = (args as { command?: unknown }).command;
		const total = typeof command === "string" ? countLines(command.replace(/\r/g, "")) : 0;
		if (typeof command !== "string" || context.expanded || total <= CALL_PREVIEW_LINES) {
			const inner = render(args, context.expanded);
			state.call = inner;
			return inner;
		}

		// Hand the built-in a shortened command as if the row were expanded, so it
		// draws no hint of its own and the hint below is the only one.
		const preview = command.replace(/\r/g, "").split("\n").slice(0, CALL_PREVIEW_LINES).join("\n");
		const inner = render({ ...args, command: preview }, true);
		state.call = inner;
		return withHint(inner, new Text(hintLine(theme, context, total - CALL_PREVIEW_LINES), 0, 0));
	};
}

// Tools without any renderer (extension tools, MCP tools without one) use Pi's
// fallback drawing, which keeps 10 lines; this keeps the same shape with 5.
function fallbackRenderers(): ToolRenderers {
	return {
		renderResult(result, options, theme, context) {
			const state = context.state as PreviewState;
			const text = [textOf(result).trim(), imagePlaceholders(result.content, context.showImages)]
				.filter((part) => part !== "")
				.join("\n");
			const lines = text ? text.split("\n") : [];
			const hidden = options.expanded ? 0 : Math.max(0, lines.length - PREVIEW_LINES);
			const body = (hidden > 0 ? lines.slice(0, PREVIEW_LINES) : lines).map((line) => theme.fg("toolOutput", line));
			if (hidden > 0) {
				body.push(hintLine(theme, context, hidden));
			}

			const component = state.result instanceof Text ? state.result : new Text("", 0, 0);
			component.setText(body.join("\n"));
			state.result = component;
			return component;
		},
	};
}

// Pi's fallback names images it cannot draw; without this they would vanish with
// the rest of the output it used to print.
function imagePlaceholders(content: Array<{ type: string; mimeType?: string }>, showImages: boolean): string {
	const images = content.filter((part) => part.type === "image");
	if (images.length === 0 || (getCapabilities().images && showImages)) {
		return "";
	}
	return images.map((part) => imageFallback(part.mimeType ?? "image/unknown")).join("\n");
}

const RESULT_PREVIEWS = new Set(["grep", "find", "ls"]);
const COMMAND_CALL_PREVIEWS = new Set(["bash", "powershell"]);

const resolveRenderers: ToolRendererResolver = (toolName, next) => {
	let base = next();
	if (!base) {
		return fallbackRenderers();
	}
	if (RESULT_PREVIEWS.has(toolName) && base.renderResult) {
		base = { ...base, renderResult: wrapResult(base.renderResult) };
	}
	if (toolName === "write" && base.renderCall) {
		base = { ...base, renderCall: wrapWriteCall(base.renderCall) };
	}
	if (COMMAND_CALL_PREVIEWS.has(toolName) && base.renderCall) {
		base = { ...base, renderCall: wrapCommandCall(base.renderCall) };
	}
	return base;
};

export default function (pi: ExtensionAPI) {
	pi.registerToolRenderer(resolveRenderers);
}
