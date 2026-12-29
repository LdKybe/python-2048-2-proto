// 標準入力の JSON (要求の配列) を、MicroPython の上の handle に順に渡し、結果の配列を標準出力に出す。
import { loadMicroPython } from "@micropython/micropython-webassembly-pyscript";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const root = join(import.meta.dirname, "../..");
const wasm = "node_modules/@micropython/micropython-webassembly-pyscript/micropython.wasm";

const python = await loadMicroPython({ url: join(root, wasm) });
python.runPython(readFileSync(join(root, "rules/dopa2048_rules.py"), "utf8"));
const handle = python.globals.get("handle");

/** @type {unknown[]} */
const requests = JSON.parse(readFileSync(0, "utf8"));
console.log(JSON.stringify(requests.map((request) => JSON.parse(handle(JSON.stringify(request))))));
