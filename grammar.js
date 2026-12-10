/**
 * A git commit message: the text git hands a commit-msg hook, and the text a person writes in the
 * editor. It is a line-structured format, so every rule here answers "which line is this":
 *
 * - the first line is the SUBJECT, the line `git log --oneline` shows. A template comment or a
 *   blank first line means there is no subject, and a rule that targets one finds nothing.
 * - a `Token: value` line after the subject is a TRAILER: `Signed-off-by`, `Co-authored-by`,
 *   `Fixes`. `git interpret-trailers` groups them, so a rule can judge that block.
 * - any other line is a MESSAGE_LINE: body prose.
 * - a line starting with `#` is a COMMENT: git's own template, still present while a hook runs and
 *   stripped by git afterwards. The `# ---- >8 ----` scissors marker is one of them, and the
 *   lines under it are comments too, so a rule never reads text git throws away as prose.
 * - a blank line separates paragraphs.
 *
 * No `diff` and no `rebase` nodes: a patch is another format, and the rule that reads a change
 * wants the patch as its own unit.
 */
module.exports = grammar({
  name: "git",

  // Nothing is skipped: a blank line is an element a rule can see, and a newline ends a token.
  extras: () => [],

  rules: {
    // The first line is the subject; every line after it is one of the body's kinds. The line
    // ending is its own hidden token, so an element's text never carries the newline and a blank
    // line is not an element a rule has to skip.
    source_file: ($) => seq(optional($.subject), repeat($._item)),

    _item: ($) => choice($.message_line, $.trailer, $.comment, $._newline),

    // prec over the trailer rule: `fix: close the loop` is a subject on line 1 and a trailer in the
    // body, and the trailer pattern matches both. The lexer settles it by precedence.
    subject: () => token(prec(2, /[^\n\r#][^\n\r]*/)),

    message_line: () => token(/[^\n\r#][^\n\r]*/),

    // `Token: value`. Longer than the message_line pattern that matches the same text, so the
    // lexer prefers the trailer and a `Signed-off-by:` block never reads as prose.
    trailer: () => token(prec(1, seq(/[A-Za-z][A-Za-z0-9_-]*/, ":", /[^\n\r]*/))),

    comment: () => token(seq("#", /[^\n\r]*/)),

    _newline: () => /\r?\n+/,
  },
});
