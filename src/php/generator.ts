import type { MethodSignature } from './parser';
import type { MissingMethod } from './resolver';

export type StubBodyStyle = 'throw' | 'return';

export interface GenerateOptions {
  /** Indentation of generated methods, e.g. `    ` or `\t`. */
  memberIndent: string;
  /** One indentation level for method bodies. */
  indentUnit: string;
  eol: string;
  /** Body style for stubs; defaults to `throw`. */
  stubBody?: StubBodyStyle;
}

export interface GeneratedMethod {
  interfaceName: string;
  method: MethodSignature;
  name: string;
  code: string;
}

const THROW_STATEMENT = "throw new \\LogicException('Not implemented.');";

export function generateMethod(
  missing: MissingMethod,
  options: GenerateOptions,
): GeneratedMethod {
  const method = missing.method;
  const modifiers = method.isStatic ? 'public static' : 'public';
  const reference = method.byRef ? '&' : '';
  const parameters = method.parameters.join(', ');
  const returnType = method.returnType ? `: ${method.returnType}` : '';
  const header = `${options.memberIndent}${modifiers} function ${reference}${method.name}(${parameters})${returnType}`;
  const bodyIndent = `${options.memberIndent}${options.indentUnit}`;
  const lines = [
    header,
    `${options.memberIndent}{`,
    `${bodyIndent}// TODO: Implement ${method.name}().`,
  ];

  const statement = stubBodyLines(method, options.stubBody ?? 'throw');
  for (const line of statement) {
    lines.push(`${bodyIndent}${line}`);
  }
  lines.push(`${options.memberIndent}}`);

  return {
    interfaceName: missing.interfaceName,
    method,
    name: method.name,
    code: lines.join(options.eol),
  };
}

export function generateMethods(
  missing: MissingMethod[],
  options: GenerateOptions,
): GeneratedMethod[] {
  return missing.map((item) => generateMethod(item, options));
}

/** Returns body statements after the TODO comment (empty for void/constructors in return style). */
export function stubBodyLines(method: MethodSignature, style: StubBodyStyle): string[] {
  const returnType = method.returnType?.trim() ?? null;
  const lowerName = method.name.toLowerCase();

  if (lowerName === '__construct' || lowerName === '__destruct' || isVoid(returnType)) {
    return [];
  }
  if (isNever(returnType)) {
    return [THROW_STATEMENT];
  }
  if (style === 'throw') {
    return [THROW_STATEMENT];
  }

  const value = placeholderReturn(returnType, method.isStatic);
  if (value === null) {
    return [THROW_STATEMENT];
  }
  if (method.byRef && value !== '$this') {
    return [`$result = ${value};`, 'return $result;'];
  }
  return [`return ${value};`];
}

function isVoid(returnType: string | null): boolean {
  return returnType !== null && returnType.toLowerCase() === 'void';
}

function isNever(returnType: string | null): boolean {
  return returnType !== null && returnType.toLowerCase() === 'never';
}

/**
 * Chooses a type-valid placeholder expression for a return type, or null when
 * no safe value exists and the stub should throw instead.
 */
export function placeholderReturn(returnType: string | null, isStatic: boolean): string | null {
  if (returnType === null || returnType.length === 0) {
    return 'null';
  }
  const type = returnType.trim();
  const lower = type.toLowerCase();

  if (lower.startsWith('?')) {
    return 'null';
  }

  const unionParts = splitTopLevel(type, '|');
  if (unionParts.length > 1) {
    if (unionParts.some((part) => part.trim().toLowerCase() === 'null')) {
      return 'null';
    }
    for (const part of unionParts) {
      const value = placeholderReturn(part.trim(), isStatic);
      if (value !== null) {
        return value;
      }
    }
    return null;
  }

  if (hasTopLevel(type, '&')) {
    return null;
  }
  if (type.startsWith('(') && type.endsWith(')')) {
    return null;
  }

  switch (lower.replace(/^\\+/, '')) {
    case 'mixed':
    case 'null':
      return 'null';
    case 'bool':
    case 'false':
      return 'false';
    case 'true':
      return 'true';
    case 'int':
      return '0';
    case 'float':
      return '0.0';
    case 'string':
      return "''";
    case 'array':
    case 'iterable':
      return '[]';
    case 'object':
      return 'new \\stdClass()';
    case 'callable':
    case 'closure':
      return 'static function () {}';
    case 'self':
    case 'static':
    case 'parent':
      return isStatic ? null : '$this';
    default:
      return null;
  }
}

function splitTopLevel(typeText: string, separator: string): string[] {
  const parts: string[] = [];
  let depth = 0;
  let start = 0;
  for (let i = 0; i < typeText.length; i++) {
    const char = typeText[i];
    if (char === '(') {
      depth++;
    } else if (char === ')') {
      depth = Math.max(0, depth - 1);
    } else if (char === separator && depth === 0) {
      parts.push(typeText.slice(start, i));
      start = i + 1;
    }
  }
  parts.push(typeText.slice(start));
  return parts;
}

function hasTopLevel(typeText: string, token: string): boolean {
  let depth = 0;
  for (let i = 0; i < typeText.length; i++) {
    const char = typeText[i];
    if (char === '(') {
      depth++;
    } else if (char === ')') {
      depth = Math.max(0, depth - 1);
    } else if (char === token && depth === 0) {
      return true;
    }
  }
  return false;
}
