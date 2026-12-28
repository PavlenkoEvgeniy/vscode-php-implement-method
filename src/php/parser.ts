import { Engine } from 'php-parser';
import { normalizeDnfTypes, normalizePhp86 } from './normalize';

export type Visibility = 'public' | 'protected' | 'private';
export type PhpTypeKind = 'class' | 'interface' | 'trait' | 'enum';

/** A method signature with raw parameter and return-type text from the source. */
export interface MethodSignature {
  name: string;
  isStatic: boolean;
  byRef: boolean;
  /** Parameter declarations without the surrounding parentheses, e.g. `int $id, bool $strict = false`. */
  parameters: string[];
  /** Declared return type text, including a leading `?` when nullable. */
  returnType: string | null;
}

export interface PhpMethod extends MethodSignature {
  visibility: Visibility;
}

export interface PhpTypeDeclaration {
  kind: PhpTypeKind;
  name: string;
  /** Fully qualified name without a leading backslash, e.g. `App\Service\User`. */
  fqcn: string;
  namespace: string;
  startOffset: number;
  /** Offset of the `}` that closes the declaration body. */
  closingBraceOffset: number;
  /** Resolved FQCNs of parent classes (classes) or parent interfaces (interfaces). */
  extends: string[];
  /** Resolved FQCNs of implemented interfaces. */
  implements: string[];
  /** Resolved FQCNs of traits imported with `use TraitName;`. */
  uses: string[];
  methods: PhpMethod[];
  isAbstract: boolean;
}

export interface PhpFile {
  fileName: string;
  declarations: PhpTypeDeclaration[];
}

export type ParsePhpResult =
  | { ok: true; file: PhpFile }
  | { ok: false; error: string };

type AstNode = {
  kind?: string;
  loc?: {
    start?: { offset?: number };
    end?: { offset?: number };
  } | null;
  [key: string]: any;
};

interface NamespaceContext {
  namespace: string;
  imports: Map<string, string>;
}

interface DeclarationBlock {
  context: NamespaceContext;
  nodes: AstNode[];
}

const PHP_VERSION = 806;

export function parsePhp(source: string, fileName = 'document.php'): ParsePhpResult {
  let ast: AstNode | null = null;
  let firstError: unknown = null;

  const candidates = uniqueSources([
    source,
    normalizeDnfTypes(source),
    normalizePhp86(source),
    normalizePhp86(normalizeDnfTypes(source)),
  ]);

  for (const candidate of candidates) {
    try {
      ast = parseSource(candidate, fileName);
      break;
    } catch (error) {
      if (firstError === null) {
        firstError = error;
      }
    }
  }

  if (ast === null) {
    return { ok: false, error: errorMessage(firstError) };
  }

  const declarations: PhpTypeDeclaration[] = [];
  for (const block of collectBlocks(ast)) {
    for (const node of block.nodes) {
      if (
        node.kind !== 'class' &&
        node.kind !== 'interface' &&
        node.kind !== 'trait' &&
        node.kind !== 'enum'
      ) {
        continue;
      }
      if (node.kind === 'class' && node.isAnonymous) {
        continue;
      }
      const declaration = extractDeclaration(node, block.context, source);
      if (declaration) {
        declarations.push(declaration);
      }
    }
  }

  declarations.sort((a, b) => a.startOffset - b.startOffset);
  return { ok: true, file: { fileName, declarations } };
}

export function hasMethod(declaration: PhpTypeDeclaration, methodName: string): boolean {
  const lower = methodName.toLowerCase();
  return declaration.methods.some((method) => method.name.toLowerCase() === lower);
}

function parseSource(source: string, fileName: string): AstNode {
  const engine = new Engine({
    parser: {
      extractDoc: false,
      suppressErrors: false,
      version: PHP_VERSION,
    },
    ast: { withPositions: true, withSource: false },
  });
  return engine.parseCode(source, fileName) as unknown as AstNode;
}

function uniqueSources(sources: string[]): string[] {
  const seen = new Set<string>();
  return sources.filter((source) => {
    if (seen.has(source)) {
      return false;
    }
    seen.add(source);
    return true;
  });
}

function errorMessage(error: unknown): string {
  if (error instanceof Error) {
    return error.message;
  }
  return String(error ?? 'Unknown parser error');
}

function collectBlocks(ast: AstNode): DeclarationBlock[] {
  const blocks: DeclarationBlock[] = [];
  const rootChildren: AstNode[] = Array.isArray(ast.children) ? ast.children : [];

  let rootContext: NamespaceContext = { namespace: '', imports: new Map() };
  const rootNodes: AstNode[] = [];

  for (const node of rootChildren) {
    if (node.kind === 'usegroup') {
      addUseGroup(rootContext, node);
    } else if (node.kind === 'namespace') {
      collectNamespace(node);
    } else if (node.kind === 'declare' && Array.isArray(node.children)) {
      rootNodes.push(...node.children);
    } else {
      rootNodes.push(node);
    }
  }
  if (rootNodes.length > 0) {
    blocks.push({ context: rootContext, nodes: rootNodes });
  }

  function collectNamespace(namespaceNode: AstNode): void {
    const namespace = typeof namespaceNode.name === 'string' ? namespaceNode.name : '';
    const context: NamespaceContext = { namespace, imports: new Map() };
    const nodes: AstNode[] = [];
    const children: AstNode[] = Array.isArray(namespaceNode.children)
      ? namespaceNode.children
      : [];

    for (const child of children) {
      if (child.kind === 'usegroup') {
        addUseGroup(context, child);
      } else if (child.kind === 'declare' && Array.isArray(child.children)) {
        nodes.push(...child.children);
      } else if (child.kind !== 'namespace') {
        nodes.push(child);
      }
    }
    if (nodes.length > 0) {
      blocks.push({ context, nodes });
    }
  }

  return blocks;
}

function addUseGroup(context: NamespaceContext, node: AstNode): void {
  if (node.type === 'function' || node.type === 'const') {
    return;
  }
  const base = typeof node.name === 'string' ? node.name : '';
  const items: unknown[] = Array.isArray(node.items) ? node.items : [];

  for (const rawItem of items) {
    if (!isAstObject(rawItem) || rawItem.kind !== 'useitem') {
      continue;
    }
    if (rawItem.type === 'function' || rawItem.type === 'const') {
      continue;
    }
    const itemName = rawItem.name;
    if (typeof itemName !== 'string' || itemName.length === 0) {
      continue;
    }
    const fullName = base && !itemName.startsWith('\\')
      ? `${base}\\${itemName}`
      : itemName;
    const fqcn = stripLeadingBackslash(fullName);
    const alias =
      rawItem.alias && typeof rawItem.alias.name === 'string'
        ? rawItem.alias.name
        : lastSegment(fqcn);
    context.imports.set(alias.toLowerCase(), fqcn);
  }
}

function extractDeclaration(
  node: AstNode,
  context: NamespaceContext,
  source: string,
): PhpTypeDeclaration | null {
  const name = node.name && typeof node.name === 'object' ? node.name.name : null;
  if (typeof name !== 'string' || name.length === 0) {
    return null;
  }

  const kind: PhpTypeKind =
    node.kind === 'interface'
      ? 'interface'
      : node.kind === 'trait'
        ? 'trait'
        : node.kind === 'enum'
          ? 'enum'
          : 'class';

  const startOffset = node.loc?.start?.offset ?? 0;
  const endOffset = node.loc?.end?.offset ?? source.length;
  let closingBraceOffset = endOffset - 1;
  if (source[closingBraceOffset] !== '}') {
    const found = source.lastIndexOf('}', Math.max(startOffset, endOffset - 1));
    if (found >= startOffset) {
      closingBraceOffset = found;
    }
  }

  const extendsNames: string[] = [];
  if (kind === 'interface') {
    const parents: unknown[] = Array.isArray(node.extends) ? node.extends : [];
    for (const parent of parents) {
      const raw = nameNodeText(parent);
      if (raw) {
        extendsNames.push(resolveName(raw, context));
      }
    }
  } else if (node.extends) {
    const raw = nameNodeText(node.extends);
    if (raw) {
      extendsNames.push(resolveName(raw, context));
    }
  }

  const implementsNames: string[] = [];
  const implemented: unknown[] = Array.isArray(node.implements) ? node.implements : [];
  for (const iface of implemented) {
    const raw = nameNodeText(iface);
    if (raw) {
      implementsNames.push(resolveName(raw, context));
    }
  }

  const methods: PhpMethod[] = [];
  const uses: string[] = [];
  const body: unknown[] = Array.isArray(node.body) ? node.body : [];

  for (const rawMember of body) {
    if (!isAstObject(rawMember)) {
      continue;
    }
    if (rawMember.kind === 'traituse') {
      const traits: unknown[] = Array.isArray(rawMember.traits) ? rawMember.traits : [];
      for (const trait of traits) {
        const raw = nameNodeText(trait);
        if (raw) {
          uses.push(resolveName(raw, context));
        }
      }
      continue;
    }
    if (rawMember.kind !== 'method') {
      continue;
    }
    const methodName =
      rawMember.name && typeof rawMember.name === 'object' ? rawMember.name.name : null;
    if (typeof methodName !== 'string' || methodName.length === 0) {
      continue;
    }

    const parameters: string[] = [];
    const args: unknown[] = Array.isArray(rawMember.arguments) ? rawMember.arguments : [];
    for (const arg of args) {
      if (!isAstObject(arg) || arg.kind !== 'parameter') {
        continue;
      }
      const raw = sliceParameter(arg, source);
      if (raw.length > 0) {
        parameters.push(normalizeSignatureWhitespace(raw));
      }
    }

    methods.push({
      name: methodName,
      isStatic: Boolean(rawMember.isStatic),
      byRef: Boolean(rawMember.byref),
      parameters,
      returnType: extractType(rawMember, source),
      visibility: toVisibility(rawMember.visibility),
    });
  }

  const namespace = context.namespace;
  return {
    kind,
    name,
    fqcn: namespace ? `${namespace}\\${name}` : name,
    namespace,
    startOffset,
    closingBraceOffset,
    extends: extendsNames,
    implements: implementsNames,
    uses,
    methods,
    isAbstract: Boolean(node.isAbstract) || kind === 'interface',
  };
}

function sliceParameter(param: AstNode, source: string): string {
  let start = param.loc?.start?.offset;
  let end = param.loc?.end?.offset;
  if (typeof start !== 'number' || typeof end !== 'number' || end <= start) {
    return '';
  }
  const attrGroups: unknown[] = Array.isArray(param.attrGroups) ? param.attrGroups : [];
  for (const group of attrGroups) {
    if (isAstObject(group)) {
      const attrStart = group.loc?.start?.offset;
      if (typeof attrStart === 'number' && attrStart < start) {
        start = attrStart;
      }
    }
  }
  return source.slice(start, end).trim();
}

function extractType(node: AstNode, source: string): string | null {
  const typeNode = node.type;
  if (!typeNode || typeof typeNode !== 'object') {
    return null;
  }
  let raw: string | null = null;
  const start = typeNode.loc?.start?.offset;
  const end = typeNode.loc?.end?.offset;
  if (typeof start === 'number' && typeof end === 'number' && end > start) {
    raw = source.slice(start, end).trim();
  } else if (typeof typeNode.raw === 'string') {
    raw = typeNode.raw.trim();
  }
  if (!raw) {
    return null;
  }
  if (node.nullable && !raw.startsWith('?') && !raw.includes('null')) {
    raw = `?${raw}`;
  }
  return raw;
}

/**
 * Collapses whitespace in a parameter declaration outside string literals so
 * multiline interface signatures become valid single-line generated code.
 */
export function normalizeSignatureWhitespace(text: string): string {
  let result = '';
  let i = 0;
  let quote: string | null = null;

  while (i < text.length) {
    const char = text[i];
    if (quote !== null) {
      result += char;
      if (char === '\\' && i + 1 < text.length) {
        result += text[i + 1];
        i += 2;
        continue;
      }
      if (char === quote) {
        quote = null;
      }
      i++;
      continue;
    }
    if (char === "'" || char === '"') {
      quote = char;
      result += char;
      i++;
      continue;
    }
    if (/\s/.test(char)) {
      while (i < text.length && /\s/.test(text[i])) {
        i++;
      }
      if (result.length > 0 && !result.endsWith(' ') && i < text.length) {
        result += ' ';
      }
      continue;
    }
    result += char;
    i++;
  }

  return result.trim();
}

function nameNodeText(value: unknown): string | null {
  if (typeof value === 'string' && value.length > 0) {
    return value;
  }
  if (!isAstObject(value)) {
    return null;
  }
  if (typeof value.name === 'string' && value.name.length > 0) {
    return value.name;
  }
  return null;
}

function resolveName(rawName: string, context: NamespaceContext): string {
  const name = rawName.trim();
  if (name.startsWith('\\')) {
    return stripLeadingBackslash(name);
  }
  if (/^namespace\\/i.test(name)) {
    const rest = name.slice('namespace\\'.length);
    return context.namespace ? `${context.namespace}\\${rest}` : rest;
  }

  const separator = name.indexOf('\\');
  const first = separator === -1 ? name : name.slice(0, separator);
  const rest = separator === -1 ? '' : name.slice(separator + 1);
  const imported = context.imports.get(first.toLowerCase());
  if (imported !== undefined) {
    return rest ? `${imported}\\${rest}` : imported;
  }
  if (context.namespace) {
    return `${context.namespace}\\${name}`;
  }
  return name;
}

function stripLeadingBackslash(name: string): string {
  return name.replace(/^\\+/, '');
}

function lastSegment(name: string): string {
  const index = name.lastIndexOf('\\');
  return index === -1 ? name : name.slice(index + 1);
}

function toVisibility(value: unknown): Visibility {
  if (value === 'public' || value === 'protected' || value === 'private') {
    return value;
  }
  return 'public';
}

function isAstObject(value: unknown): value is AstNode {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}
