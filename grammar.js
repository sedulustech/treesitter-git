/**
 * A git commit message: the text git hands a commit-msg hook, and the text a person writes in the
 * editor. It is a line-structured format, so every rule here answers "which line is this":
 *
 * - the first line is the SUBJECT, the line `git log --oneline` shows. A template comment or a
 *   blank first line means there is no subject, and a rule that targets one finds nothing.
 * - a `Token: value` line after the subject is a TRAILER: `Signed-off-by`, `Co-authored-by`,
 *   `Fixes`. The node names the shape; git's last-paragraph rule needs the blank lines around it.
 * - any other line is a MESSAGE_LINE: body prose.
 * - a line starting with `#` is a COMMENT: git's own template, still present while a hook runs and
 *   stripped by git afterwards. The `# ---- >8 ----` scissors marker is one comment line, not a
 *   mode switch: a line under it is a comment only if it also starts with `#`. Modelling the mode
 *   needs an external scanner, which this grammar does not have.
 * - a blank line separates paragraphs, and is a `blank_line` node, so a rule can see the paragraph
 *   break that git's trailer rules depend on.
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
    // ending is its own hidden token, so an element's text never carries the newline. A blank line
    // has no content token, so it is its own node instead of a hidden run of newlines.
    source_file: ($) =>
      choice(
        seq($.subject, $._newline, repeat($._line), optional($._line_content)),
        $.subject,
        seq(repeat($._line), optional($._line_content)),
      ),

    _line: ($) => choice($.blank_line, seq($._line_content, $._newline)),

    _line_content: ($) => choice($.message_line, $.trailer, $.comment),

    // prec over the trailer rule: `fix: close the loop` is a subject on line 1 and a trailer in the
    // body, and the trailer pattern matches both. The lexer settles it by precedence.
    subject: () => token(prec(2, /[^\n\r#][^\n\r]*/)),

    message_line: () => token(/[^\n\r#][^\n\r]*/),

    // `Token: value`. Longer than the message_line pattern that matches the same text, so the
    // lexer prefers the trailer and a `Signed-off-by:` block never reads as prose.
    trailer: () => token(prec(1, seq(/[A-Za-z][A-Za-z0-9_-]*/, ":", /[^\n\r]*/))),

    comment: () => token(seq("#", /[^\n\r]*/)),

    blank_line: () => /\r?\n/,

    _newline: () => /\r?\n/,
  },
});
