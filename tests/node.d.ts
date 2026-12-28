// テストが使う Node.js の機能の型。使うものだけを書く。

declare module "node:child_process" {
  type Output = { stdout: string; stderr: string; status: number | null };
  export function spawnSync(command: string, args: string[], options?: object): Output;
}

declare module "node:fs" {
  export function readFileSync(path: string | number, encoding: "utf8"): string;
  export function readFileSync(path: string): Uint8Array;
  export function readdirSync(path: string, options: { recursive: true }): string[];
  export function statSync(path: string): { isFile(): boolean };
}

declare module "node:path" {
  export function join(...parts: string[]): string;
}

declare module "node:zlib" {
  export function gzipSync(data: Uint8Array): Uint8Array;
}

declare module "@micropython/micropython-webassembly-pyscript" {
  export function loadMicroPython(options: { url: string }): Promise<any>;
}

interface ImportMeta {
  dirname: string;
}
