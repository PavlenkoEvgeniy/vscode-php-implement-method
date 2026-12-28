import { parsePhp, type PhpFile, type PhpTypeDeclaration } from '../src/php/parser';
import { InterfaceResolver, type ImplementationPlan } from '../src/php/resolver';
import { generateMethods, type GenerateOptions, type StubBodyStyle } from '../src/php/generator';
import {
  planInsertion,
  resolveGenerationOptions,
  type InsertionOptions,
  type TextEditPlan,
} from '../src/php/insertion';
import { WorkspaceIndex } from '../src/php/workspaceIndex';

export const EOL_OPTIONS = { eol: '\n', fallbackIndentUnit: '    ' };

export interface SourceInput {
  fileName: string;
  source: string;
}

export function parseFile(source: string, fileName = 'document.php'): PhpFile {
  const parsed = parsePhp(source, fileName);
  if (!parsed.ok) {
    throw new Error(`Unexpected parse error: ${parsed.error}`);
  }
  return parsed.file;
}

export function parseTarget(source: string, targetName?: string, index = 0): PhpTypeDeclaration {
  const file = parseFile(source);
  if (targetName !== undefined) {
    const found = file.declarations.find((declaration) => declaration.name === targetName);
    if (!found) {
      throw new Error(`Target ${targetName} not found`);
    }
    return found;
  }
  const candidates = file.declarations.filter(
    (declaration) => declaration.kind === 'class' || declaration.kind === 'enum',
  );
  const target = candidates[index] ?? file.declarations[index];
  if (!target) {
    throw new Error(`Target at index ${index} not found`);
  }
  return target;
}

export function makeIndex(
  files: Array<string | SourceInput>,
  primaryFile = 'document.php',
): WorkspaceIndex {
  const index = new WorkspaceIndex();
  files.forEach((entry, i) => {
    if (typeof entry === 'string') {
      index.addSource({ fileName: i === 0 ? primaryFile : `file${i}.php`, source: entry });
    } else {
      index.addSource(entry);
    }
  });
  return index;
}

export function planFor(
  files: Array<string | SourceInput>,
  targetName?: string,
  targetIndex = 0,
): { index: WorkspaceIndex; target: PhpTypeDeclaration; plan: ImplementationPlan } {
  const index = makeIndex(files);
  const first = typeof files[0] === 'string' ? files[0] : files[0].source;
  const target = parseTarget(first, targetName, targetIndex);
  const resolver = new InterfaceResolver(index);
  return { index, target, plan: resolver.planFor(target), };
}

export function applyEdit(source: string, edit: TextEditPlan): string {
  return source.slice(0, edit.startOffset) + edit.newText + source.slice(edit.endOffset);
}

export interface GenerateAllOptions {
  targetName?: string;
  stubBody?: StubBodyStyle;
  eol?: string;
  fallbackIndentUnit?: string;
  onlyMethods?: string[];
}

export function generateAll(
  files: Array<string | SourceInput>,
  options: GenerateAllOptions = {},
): { source: string; plan: ImplementationPlan; target: PhpTypeDeclaration; generated: string[] } {
  const index = makeIndex(files);
  const primary = typeof files[0] === 'string' ? files[0] : files[0].source;
  const target = parseTarget(primary, options.targetName);
  const resolver = new InterfaceResolver(index);
  let plan = resolver.planFor(target);
  if (options.onlyMethods) {
    const allowed = new Set(options.onlyMethods.map((name) => name.toLowerCase()));
    plan = {
      ...plan,
      missing: plan.missing.filter((item) => allowed.has(item.method.name.toLowerCase())),
    };
  }
  const insertionOptions: InsertionOptions = {
    eol: options.eol ?? '\n',
    fallbackIndentUnit: options.fallbackIndentUnit ?? '    ',
  };
  const generateOptions = resolveGenerationOptions(primary, target, insertionOptions);
  if (!generateOptions) {
    throw new Error('Could not resolve generation options');
  }
  generateOptions.stubBody = options.stubBody ?? 'throw';
  const methods = generateMethods(plan.missing, generateOptions);
  const edit = planInsertion(primary, target, methods, insertionOptions);
  if (!edit) {
    throw new Error('Could not plan insertion');
  }
  return {
    source: applyEdit(primary, edit),
    plan,
    target,
    generated: methods.map((method) => method.code),
  };
}

export function generateOptions(overrides: Partial<GenerateOptions> = {}): GenerateOptions {
  return {
    memberIndent: '    ',
    indentUnit: '    ',
    eol: '\n',
    stubBody: 'throw',
    ...overrides,
  };
}
