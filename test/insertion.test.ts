import { describe, expect, it } from 'vitest';
import { generateMethods, type StubBodyStyle } from '../src/php/generator';
import {
  detectIndentUnit,
  planInsertion,
  resolveGenerationOptions,
  type InsertionOptions,
} from '../src/php/insertion';
import { planFor, applyEdit, parseTarget, EOL_OPTIONS } from './helpers';

function insertFor(
  source: string,
  targetName?: string,
  options: InsertionOptions = EOL_OPTIONS,
  stubBody: StubBodyStyle = 'throw',
): string {
  const { plan } = planFor([source], targetName);
  const target = parseTarget(source, targetName);
  const generation = resolveGenerationOptions(source, target, options);
  if (!generation) throw new Error('No generation options');
  generation.stubBody = stubBody;
  const methods = generateMethods(plan.missing, generation);
  const edit = planInsertion(source, target, methods, options);
  if (!edit) throw new Error('No insertion');
  return applyEdit(source, edit);
}

describe('planInsertion', () => {
  it('appends methods before the closing brace after existing members', () => {
    const source = `<?php
class Demo implements \Countable
{
    public function existing(): void
    {
    }
}
`;
    const result = insertFor(source);
    expect(result).toContain(`    public function existing(): void
    {
    }

    public function count(): int
    {
        // TODO: Implement count().
        throw new \\LogicException('Not implemented.');
    }
}
`);
  });

  it('inserts into an empty class body with valid spacing', () => {
    const source = '<?php\ninterface I { public function run(): void; }\nclass Demo implements I\n{\n}\n';
    const result = insertFor(source);
    expect(result).toBe(`<?php
interface I { public function run(): void; }
class Demo implements I
{
    public function run(): void
    {
        // TODO: Implement run().
    }
}
`);
  });

  it('preserves tab indentation', () => {
    const source = `<?php
class Demo implements \Countable
{
\tpublic function existing(): void
\t{
\t}
}
`;
    const result = insertFor(source);
    expect(result).toContain('\tpublic function count(): int');
    expect(result).toContain('\t\t// TODO: Implement count().');
    expect(result).not.toContain('    public function count');
  });

  it('preserves CRLF line endings', () => {
    const source = '<?php\r\nclass Demo implements \\Countable\r\n{\r\n    public function run(): void {}\r\n}\r\n';
    const result = insertFor(source, undefined, { eol: '\r\n', fallbackIndentUnit: '    ' });
    expect(result).toContain('\r\n    public function count(): int\r\n');
    expect(result.replace(/\r\n/g, '')).not.toContain('\n');
  });

  it('falls back to editor indentation for single-line bodies', () => {
    const source = '<?php class Demo implements \\Countable {}';
    const result = insertFor(source, undefined, {
      eol: '\n',
      fallbackIndentUnit: '  ',
    });
    expect(result).toContain('\n  public function count(): int');
    expect(result).toContain('\n  }\n');
  });

  it('handles a class header with attributes', () => {
    const source = `<?php
#[\\Attribute]
class Demo implements \Countable
{
    use SomeTrait;
}
`;
    const result = insertFor(source);
    expect(result).toContain('    use SomeTrait;');
    expect(result).toContain('    public function count(): int');
  });

  it('handles multiple generated methods separated by one blank line', () => {
    const source = `<?php
interface I { public function a(): void; public function b(): void; }
class Demo implements I
{
}
`;
    const result = insertFor(source, 'Demo');
    expect(result).toContain(`    public function a(): void
    {
        // TODO: Implement a().
    }

    public function b(): void
    {
        // TODO: Implement b().
    }
}
`);
  });

  it('returns null for empty method lists or invalid target braces', () => {
    const source = '<?php class Demo implements \\Countable {}';
    const target = parseTarget(source);
    expect(planInsertion(source, target, [], EOL_OPTIONS)).toBeNull();
    const broken = { ...target, closingBraceOffset: 0 };
    const generated = generateMethods(
      [{ interfaceName: 'I', method: { name: 'run', isStatic: false, byRef: false, parameters: [], returnType: 'void' } }],
      { memberIndent: '    ', indentUnit: '    ', eol: '\n' },
    );
    expect(planInsertion(source, broken, generated, EOL_OPTIONS)).toBeNull();
  });
});

describe('detectIndentUnit', () => {
  it('detects tabs and the smallest space indent', () => {
    expect(detectIndentUnit('\n\tfoo();', '', '    ')).toBe('\t');
    expect(detectIndentUnit('\n  foo();\n    bar();', '', '    ')).toBe('  ');
  });

  it('uses the fallback when there are no indented members', () => {
    expect(detectIndentUnit('', '', '  ')).toBe('  ');
  });
});
