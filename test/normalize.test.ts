import { describe, expect, it } from 'vitest';
import { normalizeDnfTypes, normalizePhp86 } from '../src/php/normalize';

describe('normalizeDnfTypes', () => {
  it('replaces parenthesized intersections with a same-length identifier', () => {
    const source = '<?php interface I { public function f((A&B)|null $x): (A&B)|null; }';
    const normalized = normalizeDnfTypes(source);
    expect(normalized).not.toContain('(A&B)');
    expect(normalized).toHaveLength(source.length);
  });
});

describe('normalizePhp86', () => {
  it('masks positional and named partial application placeholders with same length', () => {
    const source = '<?php $a = foo(?, 1); $b = bar(b: ?); $c = baz(?, ?);';
    const normalized = normalizePhp86(source);
    expect(normalized).toHaveLength(source.length);
    expect(normalized).toContain('foo(0, 1)');
    expect(normalized).toContain('bar(b: 0)');
    expect(normalized).toContain('baz(0, 0)');
  });

  it('masks variadic placeholders when combined with other arguments', () => {
    const source = '<?php $f = foo(1, ...); $g = bar(b: ?, ...); $h = baz(..., ...);';
    const normalized = normalizePhp86(source);
    expect(normalized).toHaveLength(source.length);
    expect(normalized).toContain('foo(1, 0  )');
    expect(normalized).toContain('bar(b: 0, 0  )');
    expect(normalized).toContain('baz(0  , 0  )');
  });

  it('leaves first-class callables, spreads, nullables, ternaries, and nullsafe operators alone', () => {
    const source = [
      '<?php',
      'function f(?int $x, $y ?: 1): ?string {',
      '    $a = strlen(...);',
      '    $b = foo(...$args);',
      '    $c = [\'?\', "...", "?->"];',
      '    $d = $x ? $y : $z;',
      '    $e = $obj?->method();',
      '    return $x ?? null;',
      '}',
    ].join('\n');
    expect(normalizePhp86(source)).toBe(source);
  });

  it('does not touch placeholders inside strings, comments, or heredocs', () => {
    const source = [
      '<?php',
      "// foo(?, 1)",
      "# bar(b: ?)",
      '/* baz(..., ...) */',
      "$s = 'foo(?)';",
      '$h = <<<TXT',
      'value foo(?, ...)',
      'TXT;',
      '$real = foo(?, 1);',
    ].join('\n');
    const normalized = normalizePhp86(source);
    expect(normalized).toHaveLength(source.length);
    expect(normalized).toContain("// foo(?, 1)");
    expect(normalized).toContain("'foo(?)'");
    expect(normalized).toContain('value foo(?, ...)');
    expect(normalized).toContain('$real = foo(0, 1);');
  });

  it('masks final on promoted constructor properties only', () => {
    const source =
      '<?php final class A { final public int $x; public function __construct(final public int $y, final readonly string $z) {} }';
    const normalized = normalizePhp86(source);
    expect(normalized).toHaveLength(source.length);
    expect(normalized).toContain('final class A');
    expect(normalized).toContain('final public int $x');
    expect(normalized).not.toContain('final public int $y');
    expect(normalized).not.toContain('final readonly string $z');
  });
});
