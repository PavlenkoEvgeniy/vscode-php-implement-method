import { spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import { generateAll } from './helpers';

const phpVersion = spawnSync('php', ['-r', 'echo PHP_VERSION_ID;'], { encoding: 'utf8' });
const hasPhp = phpVersion.status === 0;
const phpVersionId = hasPhp ? Number.parseInt(phpVersion.stdout.trim(), 10) || 0 : 0;
const tempDir = mkdtempSync(join(tmpdir(), 'php-implement-method-'));

afterAll(() => {
  rmSync(tempDir, { recursive: true, force: true });
});

function lint(source: string, name: string): void {
  const file = join(tempDir, `${name}.php`);
  writeFileSync(file, source, 'utf8');
  const result = spawnSync('php', ['-l', file], { encoding: 'utf8' });
  expect(result.status, `${result.stdout}\n${result.stderr}\n${source}`).toBe(0);
}

describe.skipIf(!hasPhp)('generated PHP passes php -l', () => {
  it('lints a class with default throw stubs', () => {
    const source = `<?php
namespace App;

interface Greeter
{
    public function greet(string $name): string;
    public function reset(): void;
    public static function make(array $options = []): static;
}

class Person implements Greeter
{
}
`;
    const result = generateAll([source]);
    lint(result.source, 'throw-stubs');
    expect(result.generated).toHaveLength(3);
  });

  it('lints return-style stubs for scalar, array, nullable, union, and void types', () => {
    const source = `<?php
namespace App;

interface Values
{
    public function getInt(): int;
    public function getFloat(): float;
    public function getString(): string;
    public function getBool(): bool;
    public function getArray(): array;
    public function getNullable(): ?\\DateTimeInterface;
    public function getUnion(): int|false;
    public function getMixed(): mixed;
    public function none(): void;
}

class Impl implements Values
{
}
`;
    const result = generateAll([source], { stubBody: 'return' });
    lint(result.source, 'return-stubs');
    expect(result.generated).toHaveLength(9);
  });

  it('lints complex signatures with references, variadics, attributes, and DNF types', () => {
    const source = `<?php
namespace App;

interface Complex
{
    public function &collect(
        string &$out,
        #[\\SensitiveParameter] int ...$ids,
    ): (\\Countable&\\Iterator)|null;

    public static function staticFactory(self $other): static;
}

class Impl implements Complex
{
}
`;
    const result = generateAll([source], { stubBody: 'throw' });
    lint(result.source, 'complex');
    expect(result.source).toContain('public function &collect(string &$out, #[\\SensitiveParameter] int ...$ids): (\\Countable&\\Iterator)|null');
    expect(result.source).toContain('public static function staticFactory(self $other): static');
  });

  it('lints built-in interface stubs', () => {
    const source = `<?php
class Collection implements \\Iterator, \\Countable, \\ArrayAccess, \\JsonSerializable
{
}
`;
    const result = generateAll([source], { stubBody: 'return' });
    lint(result.source, 'builtins');
    expect(result.source).toContain('public function current(): mixed');
    expect(result.source).toContain('public function count(): int');
  });

  it('lints generated methods inside an enum', () => {
    const source = `<?php
interface Labeled { public function label(): string; }
enum Status: string implements Labeled
{
    case Open = 'open';
}
`;
    const result = generateAll([source], { targetName: 'Status', stubBody: 'return' });
    lint(result.source, 'enum');
    expect(result.source).toContain('return \'\';');
  });

  it.skipIf(phpVersionId < 80600)(
    'lints PHP 8.5 and 8.6 source files that trigger generation',
    () => {
    const source = `<?php
interface Runner { public function run(string $value): string; public function reset(): void; }

class RunnerImpl implements Runner
{
    public function __construct(final public string $name) {}

    public function run(string $value): string
    {
        $a = foo(?, 1);
        $b = bar(b: ?);
        $c = baz(b: ?, ...);
        return $value |> strtoupper(...);
    }
}
`;
    const result = generateAll([source], { targetName: 'RunnerImpl' });
    lint(result.source, 'modern');
    expect(result.source).toContain('public function run(string $value): string');
    },
  );
});
