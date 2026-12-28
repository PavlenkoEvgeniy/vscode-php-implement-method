import { describe, expect, it } from 'vitest';
import { normalizeSignatureWhitespace, parsePhp } from '../src/php/parser';

describe('parsePhp declarations and namespaces', () => {
  it('resolves namespaces, aliases, grouped imports, and FQCNs', () => {
    const source = `<?php
namespace App\\Service;

use App\\Contracts\\{FooInterface as Foo, Bar};
use Psr\\Log\\LoggerInterface;
use function strlen;
use const PHP_EOL;

class Demo extends \\App\\Base implements Foo, LoggerInterface, \\Countable
{
    use SomeTrait, \\Other\\TraitTwo;
}

interface Other extends Foo, \\Countable {}
`;
    const parsed = parsePhp(source);
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;

    const demo = parsed.file.declarations.find((d) => d.name === 'Demo')!;
    expect(demo.kind).toBe('class');
    expect(demo.fqcn).toBe('App\\Service\\Demo');
    expect(demo.extends).toEqual(['App\\Base']);
    expect(demo.implements).toEqual([
      'App\\Contracts\\FooInterface',
      'Psr\\Log\\LoggerInterface',
      'Countable',
    ]);
    expect(demo.uses).toEqual(['App\\Service\\SomeTrait', 'Other\\TraitTwo']);

    const other = parsed.file.declarations.find((d) => d.name === 'Other')!;
    expect(other.kind).toBe('interface');
    expect(other.extends).toEqual(['App\\Contracts\\FooInterface', 'Countable']);
  });

  it('supports bracketed multiple namespaces and global declarations', () => {
    const source = `<?php
namespace A {
    use X\\Iface;
    class One implements Iface {}
}
namespace B {
    class Two implements \\X\\Iface {}
}
`;
    const parsed = parsePhp(source);
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;
    const one = parsed.file.declarations.find((d) => d.name === 'One')!;
    const two = parsed.file.declarations.find((d) => d.name === 'Two')!;
    expect(one.fqcn).toBe('A\\One');
    expect(one.implements).toEqual(['X\\Iface']);
    expect(two.fqcn).toBe('B\\Two');
    expect(two.implements).toEqual(['X\\Iface']);
  });

  it('discovers interfaces, traits, enums, and skips anonymous classes', () => {
    const source = `<?php
interface I { public function run(): void; }
trait T { public function helper(): void {} }
enum Status: string implements I {
    case Open = 'open';
    public function run(): void {}
}
$anon = new class implements I { public function run(): void {} };
`;
    const parsed = parsePhp(source);
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;
    expect(parsed.file.declarations.map((d) => `${d.kind}:${d.name}`)).toEqual([
      'interface:I',
      'trait:T',
      'enum:Status',
    ]);
    const status = parsed.file.declarations.find((d) => d.name === 'Status')!;
    expect(status.implements).toEqual(['I']);
    expect(status.methods.map((m) => m.name)).toEqual(['run']);
  });

  it('resolves a grouped import whose item repeats the namespace segment', () => {
    const source = `<?php
namespace App;
use App\\Foo\\{Foo};
class C implements Foo {}
`;
    const parsed = parsePhp(source);
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;
    expect(parsed.file.declarations[0].implements).toEqual(['App\\Foo\\Foo']);
  });

  it('ignores function and const imports', () => {
    const source = `<?php
namespace App;
use function Foo\\bar;
use const Foo\\BAZ;
class C implements Foo {}
`;
    const parsed = parsePhp(source);
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;
    expect(parsed.file.declarations[0].implements).toEqual(['App\\Foo']);
  });
});

describe('parsePhp method signatures', () => {
  it('preserves parameters, defaults, by-reference, variadic, attributes, and return types', () => {
    const source = `<?php
interface Repository
{
    public function find(
        int $id,
        array $options = ['a' => 'x y'],
        string &$out = '',
        #[\\SensitiveParameter] string ...$tags,
    ): (Foo&Bar)|null;

    public static function &create(array $data): static;
}
`;
    const parsed = parsePhp(source);
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;
    const iface = parsed.file.declarations[0];
    expect(iface.methods).toHaveLength(2);

    const find = iface.methods[0];
    expect(find.name).toBe('find');
    expect(find.isStatic).toBe(false);
    expect(find.byRef).toBe(false);
    expect(find.parameters).toEqual([
      'int $id',
      "array $options = ['a' => 'x y']",
      "string &$out = ''",
      '#[\\SensitiveParameter] string ...$tags',
    ]);
    expect(find.returnType).toBe('(Foo&Bar)|null');

    const create = iface.methods[1];
    expect(create.name).toBe('create');
    expect(create.isStatic).toBe(true);
    expect(create.byRef).toBe(true);
    expect(create.returnType).toBe('static');
  });

  it('handles nullable, union, intersection, and untyped methods', () => {
    const source = `<?php
interface Types {
    public function nullable(?string $value): ?string;
    public function union(int|string $id): int|false;
    public function intersection(A&B $value): A&B;
    public function untyped($value);
}
`;
    const parsed = parsePhp(source);
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;
    const methods = parsed.file.declarations[0].methods;
    expect(methods[0].parameters).toEqual(['?string $value']);
    expect(methods[0].returnType).toBe('?string');
    expect(methods[1].returnType).toBe('int|false');
    expect(methods[2].returnType).toBe('A&B');
    expect(methods[3].parameters).toEqual(['$value']);
    expect(methods[3].returnType).toBeNull();
  });

  it('normalizes multiline parameter whitespace without touching string contents', () => {
    expect(normalizeSignatureWhitespace("int   $id,\n   string $label = 'a  b'")).toBe(
      "int $id, string $label = 'a  b'",
    );
  });
});

describe('parsePhp modern syntax (PHP 8.5 and 8.6)', () => {
  it('parses PHP 8.5 pipe, clone-with, property hooks, and asymmetric visibility', () => {
    const source = `<?php
interface Processor { public function handle(string $value): string; }

class Modern implements Processor
{
    public private(set) string $prefix { get => $this->prefix; set(string $value) { $this->prefix = $value; } }

    public function handle(string $value): string
    {
        $upper = $value |> strtoupper(...);
        $copy = clone($this, ['prefix' => $upper]);
        return $copy?->prefix ?? $upper;
    }
}
`;
    const parsed = parsePhp(source);
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;
    expect(parsed.file.declarations.map((d) => d.name)).toEqual(['Processor', 'Modern']);
    const modern = parsed.file.declarations[1];
    expect(modern.implements).toEqual(['Processor']);
    expect(modern.methods.map((m) => m.name)).toEqual(['handle']);
  });

  it('parses PHP 8.6 partial function application and final promoted properties', () => {
    const source = `<?php
interface Handler { public function run(callable $fn): mixed; }

class PartialHandler implements Handler
{
    public function __construct(final public string $name, private readonly int $limit = 5) {}

    public function run(callable $fn): mixed
    {
        $a = foo(?, 1);
        $b = bar(b: ?);
        $c = baz(b: ?, ...);
        $d = self::make("foo", ?);
        $e = new Worker(?, 1);
        return $fn($a, $b, $c, $d, $e);
    }

    private static function make(string $x, int $y): array { return [$x, $y]; }
}
`;
    const parsed = parsePhp(source);
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;
    expect(parsed.file.declarations.map((d) => d.name)).toEqual(['Handler', 'PartialHandler']);
    const handler = parsed.file.declarations[1];
    expect(handler.implements).toEqual(['Handler']);
    expect(handler.methods.map((m) => m.name)).toEqual(['__construct', 'run', 'make']);
  });

  it('keeps original PHP 8.6 placeholder text in extracted parameter signatures', () => {
    const source = `<?php
interface Factory {
    public function create($value = self::make(?, 1)): mixed;
}
`;
    // The default expression uses a partial application placeholder; the raw
    // parameter text must keep `?`, not the normalized literal.
    const parsed = parsePhp(source);
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;
    expect(parsed.file.declarations[0].methods[0].parameters).toEqual([
      '$value = self::make(?, 1)',
    ]);
  });

  it('returns an error for invalid PHP', () => {
    const parsed = parsePhp('<?php class Broken { public function x( {');
    expect(parsed.ok).toBe(false);
    if (!parsed.ok) {
      expect(parsed.error.length).toBeGreaterThan(0);
    }
  });
});
