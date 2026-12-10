# treesitter-git

A tree-sitter grammar for a git commit message: the text git hands a `commit-msg` hook, and the text
a person writes in the editor.

The grammar is line-structured, and each element answers "which line is this":

| node | what it is |
| --- | --- |
| `subject` | the first line, the one `git log --oneline` shows |
| `message_line` | body prose |
| `trailer` | `Token: value`, the block `git interpret-trailers` groups |
| `comment` | a `#` line: git's template, still present while a hook runs |

The first line is a `subject` by position and by lexical precedence, so `fix: close the loop` is a
subject at line 1 and a trailer in the body.

There are no `diff` and no `rebase` nodes. A patch is another format, and a rule that reads a change
wants the patch as its own unit. There is no external scanner either: the `type(scope)!` split is an
exact shape, and an exact shape belongs to a linter, not to a classifier.

## Use it

```bash
tree-sitter generate
tree-sitter test
```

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
