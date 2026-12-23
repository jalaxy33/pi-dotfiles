import { spawnSync } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join, resolve, sep } from "node:path";

const modules = resolve(import.meta.dirname, "../agent/npm/node_modules");
const mountedModules = "/opt/node_modules";
const worker = `
import { readFileSync } from 'node:fs';
import { createTool } from '${mountedModules}/@earendil-works/pi-coding-agent/dist/core/tools/index.js';
const { name, id, params } = JSON.parse(readFileSync(0, 'utf8'));
try {
	const result = await createTool(name, '/work').execute(id, params, new AbortController().signal);
	process.stdout.write(JSON.stringify({ result }));
} catch (error) {
	process.stdout.write(JSON.stringify({ error: error.message }));
}`;

function populate(root, files) {
	mkdirSync(root, { recursive: true });
	for (const [name, body] of Object.entries(files)) {
		const path = resolve(root, name);
		if (!path.startsWith(root + sep)) throw new Error(`Invalid fixture path: ${name}`);
		mkdirSync(dirname(path), { recursive: true });
		writeFileSync(path, body, { flag: "wx" });
	}
}

// Use a new workspace per observation. Only fixture files and temporary files are writable.
export function createWorkspace(dir, files, skills = {}) {
	const work = join(dir, "work");
	const scratch = join(dir, "scratch");
	const agentDir = join(dir, "agent");
	const skillDir = join(agentDir, "skills");
	mkdirSync(scratch);
	populate(work, files);
	populate(skillDir, skills);

	function invoke(argv, input, mounts) {
		const result = spawnSync("bwrap", [
			"--unshare-all", "--die-with-parent", "--new-session",
			"--ro-bind", "/usr", "/usr", "--symlink", "usr/bin", "/bin",
			"--symlink", "usr/lib", "/lib", "--symlink", "usr/lib", "/lib64",
			"--proc", "/proc", "--dev", "/dev", "--tmpfs", "/home", "--dir", "/home/pi",
			"--bind", work, "/work", "--bind", scratch, "/tmp", "--chdir", "/work",
			// Pi expands explicit skill commands outside the sandbox. Keep its paths readable inside too.
			"--ro-bind", skillDir, skillDir, ...mounts,
			"--clearenv", "--setenv", "HOME", "/home/pi", "--setenv", "PATH", "/usr/bin",
			"--setenv", "PI_CODING_AGENT_DIR", agentDir, "--setenv", "SHELL", "/bin/bash",
			"--setenv", "LANG", "C.UTF-8", "--setenv", "GIT_CONFIG_NOSYSTEM", "1",
			"--setenv", "NO_COLOR", "1", "--", ...argv,
		], { env: { PATH: "/usr/bin" }, encoding: "utf8", input, timeout: 20_000, maxBuffer: 2_000_000 });
		if (result.error) throw result.error;
		if (result.signal || result.stderr.startsWith("bwrap:")) throw new Error(result.signal || result.stderr);
		return { status: result.status, stdout: result.stdout, stderr: result.stderr };
	}

	function tool(name, id, params) {
		const r = invoke(["node", "--input-type=module", "-e", worker], JSON.stringify({ name, id, params }),
			["--ro-bind", modules, mountedModules]);
		if (r.status !== 0) throw new Error(`Tool worker failed: ${r.stderr.slice(-400)}`);
		const { result, error } = JSON.parse(r.stdout);
		if (error) throw new Error(error);
		return result;
	}

	const sdkDir = join(mountedModules, "@earendil-works/pi-coding-agent");
	return { agentDir, sdkDir, tool, exec: (argv, input) => invoke(argv, input, []) };
}
