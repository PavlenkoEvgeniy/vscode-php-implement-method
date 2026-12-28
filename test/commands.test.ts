import { beforeEach, describe, expect, it, vi } from 'vitest';

const mockState = vi.hoisted(() => ({
  activeTextEditor: undefined as any,
  quickPickCalls: [] as Array<{ items: any[]; options: any }>,
  quickPickHandlers: [] as Array<(items: any[], options: any) => any>,
  applied: [] as Array<{ uri: any; range: any; text: string }>,
  info: [] as string[],
  warnings: [] as string[],
  errors: [] as string[],
  registered: [] as string[],
  applyEditResult: true,
  stubBody: 'throw',
  workspaceFiles: [] as Array<{ fsPath: string; content: string }>,
  onDemandOnly: false,
  findFilesCalls: [] as string[],
}));

vi.mock('vscode', () => {
  const state = mockState;
  class Range {
    constructor(
      public start: { line: number; character: number },
      public end: { line: number; character: number },
    ) {}
  }
  class WorkspaceEdit {
    replace(uri: any, range: any, text: string) {
      state.applied.push({ uri, range, text });
    }
  }
  return {
    EndOfLine: { LF: 1, CRLF: 2 },
    Range,
    WorkspaceEdit,
    window: {
      get activeTextEditor() {
        return state.activeTextEditor;
      },
      async showQuickPick(items: any[], options: any) {
        state.quickPickCalls.push({ items, options });
        const handler = state.quickPickHandlers.shift();
        if (!handler) {
          throw new Error('Unexpected showQuickPick call');
        }
        return handler(items, options);
      },
      async showInformationMessage(message: string) {
        state.info.push(message);
        return undefined;
      },
      async showWarningMessage(message: string) {
        state.warnings.push(message);
        return undefined;
      },
      async showErrorMessage(message: string) {
        state.errors.push(message);
        return undefined;
      },
    },
    workspace: {
      async applyEdit() {
        return state.applyEditResult;
      },
      getConfiguration(section: string) {
        return {
          get(key: string, defaultValue: unknown) {
            if (section === 'phpImplementMethod' && key === 'stubBody') {
              return state.stubBody;
            }
            return defaultValue;
          },
        };
      },
      async findFiles(pattern: string, _exclude: string | undefined, max?: number) {
        state.findFilesCalls.push(pattern);
        if (pattern === '**/*.php' && state.onDemandOnly) {
          return [];
        }
        const shortMatch = pattern.match(/^\*\*\/(.+)\.php$/);
        const candidates = shortMatch
          ? state.workspaceFiles.filter((file) => file.fsPath.endsWith(`/${shortMatch[1]}.php`))
          : state.workspaceFiles;
        return candidates.slice(0, max ?? candidates.length).map((file) => ({
          fsPath: file.fsPath,
          path: file.fsPath,
          toString: () => `file://${file.fsPath}`,
        }));
      },
      fs: {
        async readFile(uri: any) {
          const file = state.workspaceFiles.find((candidate) => candidate.fsPath === uri.fsPath);
          if (!file) {
            throw new Error('File not found');
          }
          return new TextEncoder().encode(file.content);
        },
      },
    },
    commands: {
      registerCommand(id: string) {
        state.registered.push(id);
        return { dispose() {} };
      },
    },
  };
});

import {
  runImplementAllInterfaceMethods,
  runImplementInterfaceMethods,
} from '../src/commands/implementMethods';
import { activate } from '../src/extension';

interface EditorOptions {
  languageId?: string;
  eol?: number;
  insertSpaces?: boolean;
  tabSize?: number;
  fileName?: string;
  cursorOffset?: number;
}

function makeEditor(text: string, options: EditorOptions = {}) {
  const document = {
    languageId: options.languageId ?? 'php',
    fileName: options.fileName ?? '/tmp/Demo.php',
    eol: options.eol ?? 1,
    getText: () => text,
    positionAt(offset: number) {
      const before = text.slice(0, offset);
      const lines = before.split('\n');
      return { line: lines.length - 1, character: lines[lines.length - 1].length };
    },
    offsetAt(position: { line: number; character: number }) {
      const lines = text.split('\n');
      let offset = 0;
      for (let i = 0; i < position.line; i++) {
        offset += lines[i].length + 1;
      }
      return offset + position.character;
    },
    uri: {
      fsPath: options.fileName ?? '/tmp/Demo.php',
      toString: () => `file://${options.fileName ?? '/tmp/Demo.php'}`,
    },
  };
  const cursorOffset = options.cursorOffset ?? 0;
  return {
    document,
    selection: { active: document.positionAt(cursorOffset) },
    options: {
      insertSpaces: options.insertSpaces ?? true,
      tabSize: options.tabSize ?? 4,
    },
  };
}

function offsetAt(text: string, position: { line: number; character: number }): number {
  const lines = text.split('\n');
  let offset = 0;
  for (let i = 0; i < position.line; i++) {
    offset += lines[i].length + 1;
  }
  return offset + position.character;
}

function applyLastEdit(text: string): string {
  const edit = mockState.applied[mockState.applied.length - 1];
  const start = offsetAt(text, edit.range.start);
  const end = offsetAt(text, edit.range.end);
  return text.slice(0, start) + edit.text + text.slice(end);
}

function pickAll() {
  mockState.quickPickHandlers.push((items) => items);
}

function pickLabels(labels: string[]) {
  mockState.quickPickHandlers.push((items) => items.filter((item) => labels.includes(item.label)));
}

function cancelPick() {
  mockState.quickPickHandlers.push(() => undefined);
}

const BASIC_SOURCE = `<?php
interface Greeter
{
    public function greet(string $name): string;
    public function reset(): void;
}

class Demo implements Greeter
{
}
`;

beforeEach(() => {
  mockState.activeTextEditor = undefined;
  mockState.quickPickCalls.length = 0;
  mockState.quickPickHandlers.length = 0;
  mockState.applied.length = 0;
  mockState.info.length = 0;
  mockState.warnings.length = 0;
  mockState.errors.length = 0;
  mockState.registered.length = 0;
  mockState.applyEditResult = true;
  mockState.stubBody = 'throw';
  mockState.workspaceFiles = [];
  mockState.onDemandOnly = false;
  mockState.findFilesCalls.length = 0;
});

describe('activate', () => {
  it('registers both implementation commands', () => {
    activate({ subscriptions: [] } as any);
    expect(mockState.registered).toEqual([
      'phpImplementMethod.implementInterfaceMethods',
      'phpImplementMethod.implementAllInterfaceMethods',
    ]);
  });
});

describe('runImplementInterfaceMethods', () => {
  it('asks for a PHP file when the active editor is not PHP', async () => {
    mockState.activeTextEditor = makeEditor(BASIC_SOURCE, { languageId: 'javascript' });

    await runImplementInterfaceMethods();

    expect(mockState.info).toEqual(['Open a PHP file to implement interface methods.']);
    expect(mockState.applied).toEqual([]);
  });

  it('reports a parse error without editing', async () => {
    mockState.activeTextEditor = makeEditor('<?php class Broken {');

    await runImplementInterfaceMethods();

    expect(mockState.errors).toHaveLength(1);
    expect(mockState.errors[0]).toContain('Failed to parse PHP file:');
    expect(mockState.applied).toEqual([]);
  });

  it('reports when no class or enum implements an interface', async () => {
    mockState.activeTextEditor = makeEditor('<?php class Plain {} interface Unused {}');

    await runImplementInterfaceMethods();

    expect(mockState.info).toEqual([
      'No PHP classes or enums implementing interfaces were found in this file.',
    ]);
    expect(mockState.applied).toEqual([]);
  });

  it('lists missing methods pre-selected and generates the chosen ones', async () => {
    const text = BASIC_SOURCE;
    mockState.activeTextEditor = makeEditor(text);
    pickAll();

    await runImplementInterfaceMethods();

    expect(mockState.quickPickCalls).toHaveLength(1);
    const { items, options } = mockState.quickPickCalls[0];
    expect(options).toMatchObject({
      canPickMany: true,
      title: 'Implement interface methods — Demo',
    });
    expect(items.map((item) => item.label)).toEqual(['greet()', 'reset()']);
    expect(items[0]).toMatchObject({
      description: 'Greeter',
      detail: 'public function greet(string $name): string',
      picked: true,
    });

    expect(mockState.applied).toHaveLength(1);
    const generated = applyLastEdit(text);
    expect(generated).toContain('public function greet(string $name): string');
    expect(generated).toContain("throw new \\LogicException('Not implemented.');");
    expect(generated).toContain('// TODO: Implement reset().');
    expect(mockState.info).toEqual(['Implemented 2 interface methods in Demo.']);
    expect(mockState.warnings).toEqual([]);
  });

  it('generates only the checked subset', async () => {
    const text = BASIC_SOURCE;
    mockState.activeTextEditor = makeEditor(text);
    pickLabels(['greet()']);

    await runImplementInterfaceMethods();

    const generated = applyLastEdit(text);
    expect(generated).toContain('public function greet');
    expect(generated).not.toContain('// TODO: Implement reset().');
    expect(mockState.info).toEqual(['Implemented 1 interface method in Demo.']);
  });

  it('makes no edits when the method picker is cancelled or empty', async () => {
    mockState.activeTextEditor = makeEditor(BASIC_SOURCE);
    cancelPick();
    await runImplementInterfaceMethods();
    expect(mockState.applied).toEqual([]);

    mockState.quickPickHandlers.push(() => []);
    await runImplementInterfaceMethods();
    expect(mockState.applied).toEqual([]);
  });

  it('uses return-style stubs when configured', async () => {
    const text = BASIC_SOURCE;
    mockState.activeTextEditor = makeEditor(text);
    mockState.stubBody = 'return';
    pickAll();

    await runImplementInterfaceMethods();

    const generated = applyLastEdit(text);
    expect(generated).toContain("return '';");
    expect(generated).not.toContain('throw new');
  });

  it('generates built-in interface methods without a PHP binary or workspace files', async () => {
    const text = '<?php\nclass Demo implements \\Countable\n{\n}\n';
    mockState.activeTextEditor = makeEditor(text);
    pickAll();

    await runImplementInterfaceMethods();

    expect(mockState.quickPickCalls[0].items.map((item) => item.label)).toEqual(['count()']);
    const generated = applyLastEdit(text);
    expect(generated).toContain('public function count(): int');
    expect(mockState.info).toEqual(['Implemented 1 interface method in Demo.']);
  });

  it('prefers the class containing the cursor without a target picker', async () => {
    const text = `<?php
interface FirstI { public function first(): void; }
interface SecondI { public function second(): void; }
class First implements FirstI {}
class Second implements SecondI {}
`;
    const cursorOffset = text.indexOf('class Second') + 2;
    mockState.activeTextEditor = makeEditor(text, { cursorOffset });
    pickAll();

    await runImplementInterfaceMethods();

    expect(mockState.quickPickCalls).toHaveLength(1);
    expect(mockState.quickPickCalls[0].options.title).toBe('Implement interface methods — Second');
    const generated = applyLastEdit(text);
    expect(generated).toContain('public function second(): void');
    expect(generated).not.toContain('// TODO: Implement first().');
  });

  it('shows a target picker when several classes implement interfaces and cursor is outside', async () => {
    const text = `<?php
interface FirstI { public function first(): void; }
interface SecondI { public function second(): void; }
class First implements FirstI {}
class Second implements SecondI {}
`;
    mockState.activeTextEditor = makeEditor(text, { cursorOffset: 0 });
    mockState.quickPickHandlers.push((items) =>
      items.find((item) => item.label === 'Second'),
    );
    pickAll();

    await runImplementInterfaceMethods();

    expect(mockState.quickPickCalls).toHaveLength(2);
    expect(mockState.quickPickCalls[0].items.map((item) => item.label)).toEqual([
      'First',
      'Second',
    ]);
    expect(mockState.quickPickCalls[1].items.map((item) => item.label)).toEqual(['second()']);
    const generated = applyLastEdit(text);
    expect(generated).toContain('public function second(): void');
  });

  it('makes no edits when the target picker is cancelled', async () => {
    const text = `<?php
interface A { public function a(): void; }
interface B { public function b(): void; }
class One implements A {}
class Two implements B {}
`;
    mockState.activeTextEditor = makeEditor(text);
    cancelPick();

    await runImplementInterfaceMethods();

    expect(mockState.applied).toEqual([]);
  });

  it('resolves interfaces from workspace files in namespaces', async () => {
    const text = `<?php
namespace App\\Service;
use App\\Contracts\\GreeterInterface;

class Service implements GreeterInterface
{
}
`;
    const iface = `<?php
namespace App\\Contracts;
interface GreeterInterface
{
    public function greet(string $name): string;
}
`;
    mockState.activeTextEditor = makeEditor(text);
    mockState.workspaceFiles = [{ fsPath: '/project/src/GreeterInterface.php', content: iface }];
    pickAll();

    await runImplementInterfaceMethods();

    const generated = applyLastEdit(text);
    expect(generated).toContain('public function greet(string $name): string');
  });

  it('resolves vendor-style interfaces on demand by short name', async () => {
    const text = `<?php
use Vendor\\Contracts\\VendorInterface;

class Service implements VendorInterface
{
}
`;
    const iface = `<?php
namespace Vendor\\Contracts;
interface VendorInterface
{
    public function fromVendor(int $id): bool;
}
`;
    mockState.activeTextEditor = makeEditor(text);
    mockState.onDemandOnly = true;
    mockState.workspaceFiles = [
      { fsPath: '/project/vendor/vendor/package/src/VendorInterface.php', content: iface },
    ];
    pickAll();

    await runImplementInterfaceMethods();

    expect(mockState.findFilesCalls).toContain('**/VendorInterface.php');
    const generated = applyLastEdit(text);
    expect(generated).toContain('public function fromVendor(int $id): bool');
  });

  it('warns about unresolved interfaces when nothing is missing', async () => {
    const text = `<?php
class Demo implements MissingInterface
{
}
`;
    mockState.activeTextEditor = makeEditor(text);

    await runImplementInterfaceMethods();

    expect(mockState.applied).toEqual([]);
    expect(mockState.info).toEqual(['No missing interface methods in Demo.']);
    expect(mockState.warnings).toEqual(['Could not resolve interface: MissingInterface.']);
  });

  it('generates from resolvable interfaces and warns about unresolved ones', async () => {
    const text = `<?php
interface Known { public function known(): void; }
class Demo implements Known, MissingInterface
{
}
`;
    mockState.activeTextEditor = makeEditor(text);
    pickAll();

    await runImplementInterfaceMethods();

    const generated = applyLastEdit(text);
    expect(generated).toContain('public function known(): void');
    expect(mockState.info).toEqual(['Implemented 1 interface method in Demo.']);
    expect(mockState.warnings).toEqual(['Could not resolve interface: MissingInterface.']);
  });

  it('reports when all interface methods are already implemented', async () => {
    const text = `<?php
interface I { public function run(): void; }
class Demo implements I
{
    public function RUN(): void {}
}
`;
    mockState.activeTextEditor = makeEditor(text);

    await runImplementInterfaceMethods();

    expect(mockState.applied).toEqual([]);
    expect(mockState.info).toEqual(['No missing interface methods in Demo.']);
  });

  it('treats trait and parent methods as implemented', async () => {
    const text = `<?php
interface I { public function fromTrait(): void; public function fromParent(): void; }
trait T { public function fromTrait(): void {} }
class Base { public function fromParent(): void {} }
class Demo extends Base implements I
{
    use T;
}
`;
    mockState.activeTextEditor = makeEditor(text);

    await runImplementInterfaceMethods();

    expect(mockState.applied).toEqual([]);
    expect(mockState.info).toEqual(['No missing interface methods in Demo.']);
  });

  it('reports an error when applying the edit fails', async () => {
    mockState.activeTextEditor = makeEditor(BASIC_SOURCE);
    mockState.applyEditResult = false;
    pickAll();

    await runImplementInterfaceMethods();

    expect(mockState.errors).toEqual(['Failed to apply generated interface methods.']);
    expect(mockState.info).toEqual([]);
  });

  it('respects editor indentation and CRLF endings', async () => {
    const text =
      '<?php\r\ninterface I\r\n{\r\n\tpublic function run(): void;\r\n}\r\nclass Demo implements I\r\n{\r\n}\r\n';
    mockState.activeTextEditor = makeEditor(text, { eol: 2, insertSpaces: false, tabSize: 4 });
    pickAll();

    await runImplementInterfaceMethods();

    const edit = mockState.applied[0];
    expect(edit.text).toContain('\r\n\tpublic function run(): void\r\n');
    expect(edit.text).toContain('\r\n\t\t// TODO: Implement run().\r\n');
  });
});

describe('runImplementAllInterfaceMethods', () => {
  it('generates every missing method without a method picker', async () => {
    const text = BASIC_SOURCE;
    mockState.activeTextEditor = makeEditor(text);

    await runImplementAllInterfaceMethods();

    expect(mockState.quickPickCalls).toEqual([]);
    const generated = applyLastEdit(text);
    expect(generated).toContain('public function greet');
    expect(generated).toContain('public function reset');
    expect(mockState.info).toEqual(['Implemented 2 interface methods in Demo.']);
  });

  it('uses the implement-all title for the target picker', async () => {
    const text = `<?php
interface A { public function a(): void; }
interface B { public function b(): void; }
class One implements A {}
class Two implements B {}
`;
    mockState.activeTextEditor = makeEditor(text);
    mockState.quickPickHandlers.push((items) => items[0]);

    await runImplementAllInterfaceMethods();

    expect(mockState.quickPickCalls).toHaveLength(1);
    expect(mockState.quickPickCalls[0].options.title).toBe('Implement all interface methods');
    expect(applyLastEdit(text)).toContain('public function a(): void');
  });
});
