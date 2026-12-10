# treesitter-git

A tree-sitter grammar for a git commit message: the text git hands a `commit-msg` hook, and the text
a person writes in the editor.

The grammar is line-structured, and each element answers "which line is this":

| node | what it is |
| --- | --- |
| `subject` | the first line, the one `git log --oneline` shows |
| `message_line` | body prose |
| `trailer` | a trailer-shaped line, `Token: value` |
| `comment` | a `#` line: git's template, still present while a hook runs |
| `blank_line` | the paragraph break between blocks |

The first line is a `subject` by position and by lexical precedence, so `fix: close the loop` is a
subject at line 1 and a trailer in the body.

`trailer` names a trailer-shaped line: a key, a colon, and a value. The grammar labels that shape
wherever the line sits, including mid-body prose such as `Note: the flag is off`. git's rule is
narrower: `git interpret-trailers` reads only the last paragraph, and only when a blank line
separates it from the subject. `blank_line` exposes the paragraph break, so a consumer can apply
git's rule; the grammar itself does not.

An indented continuation line is not folded into the trailer above it. git folds that line into the
value, and the grammar requires a key and a colon on every `trailer`, so the continuation is a
`message_line`.

There are no `diff` and no `rebase` nodes. A patch is another format, and a rule that reads a change
wants the patch as its own unit. There is no external scanner either: the `type(scope)!` split is an
exact shape, and an exact shape belongs to a linter, not to a classifier.

## Use it

```bash
tree-sitter generate
tree-sitter test
```

`tree-sitter test` renders each tree with `to_sexp()`, which drops node text, so the corpus asserts
node types only. After building `git.wasm`, `node test/text.mjs` asserts the exact text of every
named node for each corpus shape.

A wasm module for jint (it wants emscripten's `dylink.0`, and one exported function):

```bash
emcc -O0 -fvisibility=hidden -sSIDE_MODULE=2 -sWASM=1 \
  -sEXPORTED_FUNCTIONS=_tree_sitter_git -Isrc src/parser.c -o git.wasm
```

Register it as a jint grammar directory under `~/.jint/grammars/git/`: `git.wasm` and a `queries.scm`
holding `((subject) @subject (#set! "capture.subject.definition" "true"))` and its kin. No
`extensions.json`: a commit message has no filename extension, so the grammar answers to
`--language git`.

## Licence

MIT.
