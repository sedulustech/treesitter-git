// Assert the built wasm is the module web-tree-sitter 0.27 can load.
//
// Checks the `dylink.0` custom section the Emscripten side-module format requires, the
// `tree_sitter_git` export, and one parse through the same engine jint uses.
//
// Run: node scripts/check-wasm.mjs
// The module resolves `web-tree-sitter` from node_modules, or from WEB_TREE_SITTER when set.

import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const specifier = process.env.WEB_TREE_SITTER
  ? pathToFileURL(process.env.WEB_TREE_SITTER).href
  : "web-tree-sitter";
const { Parser, Language } = await import(specifier);

const bytes = readFileSync(join(root, "git.wasm"));
const module = new WebAssembly.Module(bytes);
const exports = WebAssembly.Module.exports(module).map(({ name }) => name);

if (!exports.includes("tree_sitter_git")) {
  throw new Error(`tree_sitter_git is not exported; exports: ${exports.join(", ")}`);
}

const dylink = WebAssembly.Module.customSections(module, "dylink.0");
if (dylink.length === 0 || dylink[0].byteLength === 0) {
  throw new Error("the dylink.0 custom section is missing or empty");
}

await Parser.init();
const language = await Language.load(new Uint8Array(bytes));
const parser = new Parser();
parser.setLanguage(language);

const input = "fix: close the loop\r\n\r\nSigned-off-by: A <a@b.c>\r\n";
const tree = parser.parse(input);
const rootNode = tree.rootNode;
const rootType = rootNode.type;
const children = rootNode.namedChildren.map(({ type, text }) => [type, text]);
tree.delete();
parser.delete();

const want = [
  ["subject", "fix: close the loop"],
  ["blank_line", "\r\n"],
  ["trailer", "Signed-off-by: A <a@b.c>"],
];
const same =
  rootType === "source_file" &&
  children.length === want.length &&
  children.every(([type, text], i) => type === want[i][0] && text === want[i][1]);

if (!same) {
  throw new Error(
    `unexpected tree: ${JSON.stringify(children)}; wanted ${JSON.stringify(want)}`,
  );
}

console.log(
  `git.wasm loads; dylink.0 is ${dylink[0].byteLength} bytes; exports ${exports.join(", ")}`,
);
