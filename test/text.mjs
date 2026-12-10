// Node text test for the built parser.
//
// `tree-sitter test` renders each tree with `to_sexp()`, which drops node text, so a corpus
// expectation cannot assert a token's text. This script loads the same wasm jint loads and
// asserts the exact text of every named node for each corpus shape.
//
// Run: node test/text.mjs
// The module resolves `web-tree-sitter` from node_modules, or from WEB_TREE_SITTER when set.

import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const specifier = process.env.WEB_TREE_SITTER
  ? pathToFileURL(process.env.WEB_TREE_SITTER).href
  : "web-tree-sitter";
const { Parser, Language } = await import(specifier);

const cases = [
  {
    name: "a subject alone",
    input: "chore: nothing else",
    nodes: [["subject", "chore: nothing else"]],
  },
  {
    name: "subject, blank line, body",
    input:
      "sdk(feat): read a commit message\n\n" +
      "The hook reads the subject line.\n" +
      "It reads the body too.",
    nodes: [
      ["subject", "sdk(feat): read a commit message"],
      ["blank_line", "\n"],
      ["message_line", "The hook reads the subject line."],
      ["message_line", "It reads the body too."],
    ],
  },
  {
    name: "a message that starts with a comment has no subject",
    input: "# Please enter the commit message\n\nbody line",
    nodes: [
      ["comment", "# Please enter the commit message"],
      ["blank_line", "\n"],
      ["message_line", "body line"],
    ],
  },
  {
    name: "a trailer block after the body",
    input:
      "fix: close the loop\n\n" +
      "The loop closed the file twice.\n\n" +
      "Signed-off-by: A <a@b.c>\n" +
      "Co-authored-by: B <b@c.d>",
    nodes: [
      ["subject", "fix: close the loop"],
      ["blank_line", "\n"],
      ["message_line", "The loop closed the file twice."],
      ["blank_line", "\n"],
      ["trailer", "Signed-off-by: A <a@b.c>"],
      ["trailer", "Co-authored-by: B <b@c.d>"],
    ],
  },
  {
    name: "a trailer with no body, separated by a blank line",
    input: "fix: close the loop\n\nSigned-off-by: A <a@b.c>",
    nodes: [
      ["subject", "fix: close the loop"],
      ["blank_line", "\n"],
      ["trailer", "Signed-off-by: A <a@b.c>"],
    ],
  },
  {
    name: "prose with a colon is a message line",
    input: "docs: explain the flag\n\nNote that the flag defaults to off.",
    nodes: [
      ["subject", "docs: explain the flag"],
      ["blank_line", "\n"],
      ["message_line", "Note that the flag defaults to off."],
    ],
  },
  {
    name: "git's template after the message",
    input:
      "sdk(feat): a subject\n\n" +
      "# Please enter the commit message for your changes. Lines starting\n" +
      "# with '#' will be ignored, and an empty message aborts the commit.\n" +
      "#\n" +
      "# On branch main",
    nodes: [
      ["subject", "sdk(feat): a subject"],
      ["blank_line", "\n"],
      ["comment", "# Please enter the commit message for your changes. Lines starting"],
      ["comment", "# with '#' will be ignored, and an empty message aborts the commit."],
      ["comment", "#"],
      ["comment", "# On branch main"],
    ],
  },
  {
    name: "crlf input",
    input: "chore: crlf subject\r\n\r\nbody line\r\n",
    nodes: [
      ["subject", "chore: crlf subject"],
      ["blank_line", "\r\n"],
      ["message_line", "body line"],
    ],
  },
  {
    name: "empty message",
    input: "",
    nodes: [],
  },
  {
    name: "no trailing newline",
    input: "chore: no trailing newline\n\nbody line",
    nodes: [
      ["subject", "chore: no trailing newline"],
      ["blank_line", "\n"],
      ["message_line", "body line"],
    ],
  },
  {
    // git's last-paragraph rule needs a blank line, so git reads no trailer here. The node
    // labels the line's shape, and the missing blank_line is what a consumer can test.
    name: "a trailer-shaped line glued to the subject",
    input: "fix: close the loop\nSigned-off-by: A <a@b.c>",
    nodes: [
      ["subject", "fix: close the loop"],
      ["trailer", "Signed-off-by: A <a@b.c>"],
    ],
  },
];

await Parser.init();
const language = await Language.load(
  new Uint8Array(readFileSync(join(root, "git.wasm"))),
);
const parser = new Parser();
parser.setLanguage(language);

let failures = 0;
let asserted = 0;
for (const { name, input, nodes } of cases) {
  const tree = parser.parse(input);
  const got = [];
  const walk = (node) => {
    if (node.isNamed) {
      got.push([node.type, node.text]);
    }
    for (const child of node.children) {
      walk(child);
    }
  };
  walk(tree.rootNode);
  tree.delete();

  const want = [["source_file", input], ...nodes];
  const same =
    got.length === want.length &&
    got.every(([type, text], i) => type === want[i][0] && text === want[i][1]);
  asserted += want.length;

  if (same) {
    continue;
  }
  failures += 1;
  console.error(`FAIL ${name}`);
  for (let i = 0; i < Math.max(got.length, want.length); i += 1) {
    const g = got[i];
    const w = want[i];
    if (!g || !w || g[0] !== w[0] || g[1] !== w[1]) {
      console.error(`  want ${w ? JSON.stringify(w) : "nothing"}`);
      console.error(`  got  ${g ? JSON.stringify(g) : "nothing"}`);
    }
  }
}

parser.delete();

if (failures > 0) {
  console.error(`${failures} of ${cases.length} cases failed`);
  process.exit(1);
}
console.log(`${cases.length} cases passed; ${asserted} named nodes' text asserted`);
