import { readFileSync } from "node:fs";

const { observe } = await import(process.argv[2]);
const input = JSON.parse(readFileSync(0, "utf8"));
const observation = await observe(input, process.cwd());
process.stdout.write(JSON.stringify(observation));
