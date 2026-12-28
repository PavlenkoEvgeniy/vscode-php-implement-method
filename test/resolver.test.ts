import { describe, expect, it } from 'vitest';
import { InterfaceResolver } from '../src/php/resolver';
import { makeIndex, parseTarget, planFor } from './helpers';

describe('InterfaceResolver', () => {
  it('resolves an interface declared in the same file and finds missing methods', () => {
    const source = `<?php
interface Greeter {
    public function greet(string $name): string;
    public function wave(): void;
}

class Person implements Greeter {
    public function greet(string $name): string { return $name; }
}
`;
    const { plan } = planFor([source]);
    expect(plan.missing.map((m) => m.method.name)).toEqual(['wave']);
    expect(plan.missing[0].interfaceName).toBe('Greeter');
    expect(plan.unresolvedInterfaces).toEqual([]);
  });

  it('resolves imported interfaces from other files and follows extends chains', () => {
    const interfaceFile = `<?php
namespace App\\Contracts;
interface Base {
    public function base(): void;
}
interface Child extends Base {
    public function child(int $x): bool;
}
`;
    const classFile = `<?php
namespace App\\Service;
use App\\Contracts\\Child as ChildContract;

class Worker implements ChildContract {
}
`;
    const index = makeIndex([
      { fileName: '/project/src/Worker.php', source: classFile },
      { fileName: '/project/src/Contracts.php', source: interfaceFile },
    ]);
    const target = parseTarget(classFile);
    const plan = new InterfaceResolver(index).planFor(target);
    expect(plan.missing.map((m) => m.method.name)).toEqual(['child', 'base']);
    expect(plan.unresolvedInterfaces).toEqual([]);
  });

  it('resolves built-in interfaces and their signatures', () => {
    const source = `<?php
class Collection implements \\Iterator, \\Countable, \\ArrayAccess, \\JsonSerializable, \\Stringable {
}
`;
    const { plan } = planFor([source]);
    expect(plan.unresolvedInterfaces).toEqual([]);
    const names = plan.missing.map((m) => m.method.name);
    expect(names).toEqual(
      expect.arrayContaining([
        'current',
        'next',
        'key',
        'valid',
        'rewind',
        'count',
        'offsetExists',
        'offsetGet',
        'offsetSet',
        'offsetUnset',
        'jsonSerialize',
        '__toString',
      ]),
    );
    const count = plan.missing.find((m) => m.method.name === 'count')!;
    expect(count.method.returnType).toBe('int');
    const offsetExists = plan.missing.find((m) => m.method.name === 'offsetExists')!;
    expect(offsetExists.method.parameters).toEqual(['mixed $offset']);
    expect(offsetExists.method.returnType).toBe('bool');
    const json = plan.missing.find((m) => m.method.name === 'jsonSerialize')!;
    expect(json.method.returnType).toBe('mixed');
  });

  it('resolves BackedEnum built-in', () => {
    const source = `<?php
enum Kind: string implements \\BackedEnum {}
`;
    const { plan } = planFor([source]);
    const methods = plan.missing.map((m) => m.method.name);
    expect(methods).toEqual(expect.arrayContaining(['from', 'tryFrom', 'cases']));
    expect(plan.unresolvedInterfaces).toEqual([]);
    const from = plan.missing.find((m) => m.method.name === 'from')!;
    expect(from.method.isStatic).toBe(true);
    expect(from.method.parameters).toEqual(['string|int $value']);
    expect(from.method.returnType).toBe('static');
  });

  it('resolves DateTimeInterface built-in', () => {
    const source = `<?php
class Dateish implements \\DateTimeInterface {}
`;
    const { plan } = planFor([source]);
    const methods = plan.missing.map((m) => m.method.name);
    expect(methods).toEqual(expect.arrayContaining(['format', 'getTimezone', 'getOffset']));
    expect(plan.unresolvedInterfaces).toEqual([]);
  });

  it('deduplicates methods required by multiple interfaces', () => {
    const source = `<?php
interface A { public function run(): void; }
interface B { public function RUN(): void; public function stop(): void; }
class C implements A, B {}
`;
    const { plan } = planFor([source]);
    expect(plan.missing.map((m) => m.method.name)).toEqual(['run', 'stop']);
  });

  it('treats methods from resolved traits and parent classes as implemented', () => {
    const source = `<?php
interface I { public function fromTrait(): void; public function fromParent(): void; public function fromChild(): void; }
trait T { public function fromTrait(): void {} }
class ParentClass implements I { public function fromParent(): void {} }
class Child extends ParentClass implements I {
    use T;
    public function FROMCHILD(): void {}
}
`;
    const { plan } = planFor([source], 'Child');
    expect(plan.missing).toEqual([]);
  });

  it('resolves parent class in another file via the lookup', () => {
    const parent = `<?php
namespace App;
abstract class Base {
    public function inherited(): void {}
}
`;
    const child = `<?php
namespace App;
interface Iface { public function inherited(): void; public function own(): void; }
class Concrete extends Base implements Iface {}
`;
    const index = makeIndex([
      { fileName: '/p/Concrete.php', source: child },
      { fileName: '/p/Base.php', source: parent },
    ]);
    const plan = new InterfaceResolver(index).planFor(parseTarget(child));
    expect(plan.missing.map((m) => m.method.name)).toEqual(['own']);
  });

  it('reports unresolved direct and parent interfaces while keeping resolvable ones', () => {
    const source = `<?php
interface Known { public function known(): void; }
interface Broken extends MissingParent { public function broken(): void; }
class C implements Known, MissingInterface, Broken {}
`;
    const { plan } = planFor([source]);
    expect(plan.missing.map((m) => m.method.name)).toEqual(['known', 'broken']);
    expect(plan.unresolvedInterfaces).toEqual(['MissingInterface', 'MissingParent']);
  });

  it('does not treat private or protected methods as implementing an interface', () => {
    const source = `<?php
interface I { public function run(): void; public function stop(): void; }
class C implements I {
    private function run(): void {}
    protected function stop(): void {}
}
`;
    const { plan } = planFor([source]);
    expect(plan.missing.map((m) => m.method.name)).toEqual(['run', 'stop']);
  });

  it('reports fully unresolved interfaces', () => {
    const source = `<?php
namespace App;
class C implements External\\Thing {}
`;
    const { plan } = planFor([source]);
    expect(plan.missing).toEqual([]);
    expect(plan.unresolvedInterfaces).toEqual(['App\\External\\Thing']);
  });

  it('resolves use imports in interface extends across files', () => {
    const base = `<?php
namespace Vendor\\Base;
interface Root { public function root(): void; }
`;
    const child = `<?php
namespace Vendor\\Child;
use Vendor\\Base\\Root;
interface Middle extends Root { public function middle(): void; }
`;
    const impl = `<?php
namespace App;
class Impl implements \\Vendor\\Child\\Middle {}
`;
    const index = makeIndex([
      { fileName: '/p/Impl.php', source: impl },
      { fileName: '/p/Middle.php', source: child },
      { fileName: '/p/Root.php', source: base },
    ]);
    const plan = new InterfaceResolver(index).planFor(parseTarget(impl));
    expect(plan.missing.map((m) => m.method.name)).toEqual(['middle', 'root']);
    expect(plan.unresolvedInterfaces).toEqual([]);
  });

  it('does not loop forever on cyclic interface inheritance', () => {
    const source = `<?php
interface A extends B { public function a(): void; }
interface B extends A { public function b(): void; }
class C implements A {}
`;
    const { plan } = planFor([source]);
    expect(plan.missing.map((m) => m.method.name)).toEqual(['a', 'b']);
  });
});
