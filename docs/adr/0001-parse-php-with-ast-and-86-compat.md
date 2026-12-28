# Parse PHP with php-parser 3.7.0 configured for PHP 8.6

We parse PHP with `php-parser` 3.7.0 instead of regular expressions or a hand-written scanner, configured with `parser.version: 806` so PHP 8.4/8.5 syntax gates are enabled. PHP's grammar (attributes, heredocs, nested braces, DNF types, property hooks, pipe expressions) is too irregular for reliable text matching, and AST nodes provide exact source offsets for preserving signature text verbatim.

Because 3.7.0 predates PHP 8.6, `normalizePhp86()` masks partial function application placeholders (`?`, `...`) and `final` on promoted constructor properties into same-length parseable placeholders before retrying a failed parse. The original source is always used for slicing generated code, so offsets remain exact and raw syntax is preserved. The trade-off is a small custom lexical layer that can be removed once upstream supports PHP 8.6.

**Considered Options**: regex extraction (breaks on comments, strings, nested braces); hand-written tokenizer (duplicates a parser and still misses grammar); calling `php` CLI (not available on every user's machine); forking `php-parser` (maintenance burden).
