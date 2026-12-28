import { describe, expect, it } from 'vitest';
import {
  generateMethod,
  generateMethods,
  placeholderReturn,
  stubBodyLines,
} from '../src/php/generator';
import type { MissingMethod } from '../src/php/resolver';
import { generateOptions } from './helpers';

function missing(
  name: string,
  overrides: Partial<MissingMethod['method']> = {},
  interfaceName = 'App\\Contracts\\Demo',
): MissingMethod {
  return {
    interfaceName,
    method: {
      name,
      isStatic: false,
      byRef: false,
      parameters: [],
      returnType: null,
      ...overrides,
    },
  };
}

describe('generateMethod', () => {
  it('generates a public method with preserved parameters and return type', () => {
    const result = generateMethod(
      missing('find', {
        parameters: ['int $id', 'bool $strict = false'],
        returnType: '?User',
      }),
      generateOptions(),
    );
    expect(result.code).toBe(
      [
        '    public function find(int $id, bool $strict = false): ?User',
        '    {',
        '        // TODO: Implement find().',
        "        throw new \\LogicException('Not implemented.');",
        '    }',
      ].join('\n'),
    );
    expect(result.interfaceName).toBe('App\\Contracts\\Demo');
  });

  it('generates static methods and preserves by-reference returns', () => {
    const result = generateMethod(
      missing('create', {
        isStatic: true,
        byRef: true,
        parameters: ['array $data'],
        returnType: 'static',
      }),
      generateOptions(),
    );
    expect(result.code).toContain('public static function &create(array $data): static');
  });

  it('uses throw style by default and for configured throw style', () => {
    for (const stubBody of [undefined, 'throw'] as const) {
      const code = generateMethod(
        missing('count', { returnType: 'int' }),
        generateOptions({ stubBody }),
      ).code;
      expect(code).toContain("throw new \\LogicException('Not implemented.');");
      expect(code).not.toContain('return ');
    }
  });

  it('generates a TODO-only body for void methods in both styles', () => {
    for (const stubBody of ['throw', 'return'] as const) {
      const code = generateMethod(
        missing('reset', { returnType: 'void' }),
        generateOptions({ stubBody }),
      ).code;
      expect(code).toBe(
        [
          '    public function reset(): void',
          '    {',
          '        // TODO: Implement reset().',
          '    }',
        ].join('\n'),
      );
    }
  });

  it('generates TODO-only bodies for constructors and destructors', () => {
    const ctor = generateMethod(
      missing('__construct', { parameters: ['string $name'] }),
      generateOptions(),
    ).code;
    expect(ctor).toContain('public function __construct(string $name)');
    expect(ctor).toContain('// TODO: Implement __construct().');
    expect(ctor).not.toContain('throw new');
  });

  it('generates safe placeholder returns when stubBody is return', () => {
    const options = generateOptions({ stubBody: 'return' });
    expect(placeholderReturn('int', false)).toBe('0');
    expect(placeholderReturn('float', false)).toBe('0.0');
    expect(placeholderReturn('string', false)).toBe("''");
    expect(placeholderReturn('bool', false)).toBe('false');
    expect(placeholderReturn('false', false)).toBe('false');
    expect(placeholderReturn('true', false)).toBe('true');
    expect(placeholderReturn('array', false)).toBe('[]');
    expect(placeholderReturn('iterable', false)).toBe('[]');
    expect(placeholderReturn('mixed', false)).toBe('null');
    expect(placeholderReturn('?User', false)).toBe('null');
    expect(placeholderReturn('User|null', false)).toBe('null');
    expect(placeholderReturn('int|false', false)).toBe('0');
    expect(placeholderReturn('object', false)).toBe('new \\stdClass()');
    expect(placeholderReturn('callable', false)).toBe('static function () {}');
    expect(placeholderReturn('self', false)).toBe('$this');
    expect(placeholderReturn('static', false)).toBe('$this');
    expect(placeholderReturn('parent', false)).toBe('$this');
    expect(placeholderReturn('self', true)).toBeNull();
    expect(placeholderReturn('User', false)).toBeNull();
    expect(placeholderReturn('A&B', false)).toBeNull();
    expect(placeholderReturn('(A&B)|C', false)).toBeNull();

    const code = generateMethod(missing('count', { returnType: 'int' }), options).code;
    expect(code).toContain('// TODO: Implement count().');
    expect(code).toContain('return 0;');
    expect(code).not.toContain('throw new');
  });

  it('throws for never and for unsafe return types even in return style', () => {
    const options = generateOptions({ stubBody: 'return' });
    expect(stubBodyLines(missing('fail', { returnType: 'never' }).method, 'return')).toEqual([
      "throw new \\LogicException('Not implemented.');",
    ]);
    for (const returnType of ['User', 'A&B', 'static']) {
      const code = generateMethod(
        missing('value', { returnType, isStatic: returnType === 'static' }),
        options,
      ).code;
      expect(code).toContain("throw new \\LogicException('Not implemented.');");
    }
  });

  it('returns through a temporary for by-reference return types in return style', () => {
    const code = generateMethod(
      missing('items', { byRef: true, returnType: 'array' }),
      generateOptions({ stubBody: 'return' }),
    ).code;
    expect(code).toContain('$result = [];');
    expect(code).toContain('return $result;');
    expect(code).not.toContain('return [];');
  });

  it('preserves tabs, CRLF, and member indentation', () => {
    const code = generateMethod(
      missing('run', { returnType: 'void' }),
      generateOptions({ memberIndent: '\t', indentUnit: '\t', eol: '\r\n' }),
    ).code;
    expect(code).toBe(
      [
        '\tpublic function run(): void',
        '\t{',
        '\t\t// TODO: Implement run().',
        '\t}',
      ].join('\r\n'),
    );
  });

  it('generates multiple methods in order', () => {
    const methods = generateMethods(
      [missing('first', { returnType: 'void' }), missing('second', { returnType: 'int' })],
      generateOptions(),
    );
    expect(methods.map((m) => m.name)).toEqual(['first', 'second']);
  });
});
