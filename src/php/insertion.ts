import type { PhpTypeDeclaration } from './parser';
import type { GenerateOptions, GeneratedMethod } from './generator';

export interface TextEditPlan {
  startOffset: number;
  endOffset: number;
  newText: string;
}

export interface InsertionOptions {
  eol: string;
  /** Used when the declaration body has no existing members to inspect. */
  fallbackIndentUnit: string;
}

/**
 * Plans a single replacement that appends generated methods at the end of the
 * target class/enum body and normalizes the whitespace before its closing brace.
 */
export function planInsertion(
  source: string,
  target: PhpTypeDeclaration,
  methods: GeneratedMethod[],
  options: InsertionOptions,
): TextEditPlan | null {
  if (methods.length === 0) {
    return null;
  }

  const openBraceOffset = findOpeningBrace(source, target);
  if (openBraceOffset === null || openBraceOffset >= target.closingBraceOffset) {
    return null;
  }

  const closingBraceOffset = target.closingBraceOffset;
  const lineStart = source.lastIndexOf('\n', closingBraceOffset - 1) + 1;
  const beforeBraceOnLine = source.slice(lineStart, closingBraceOffset);
  const closingIndent = /^[ \t]*$/.test(beforeBraceOnLine)
    ? beforeBraceOnLine
    : (beforeBraceOnLine.match(/^[ \t]*/) ?? [''])[0];

  const bodyText = source.slice(openBraceOffset + 1, closingBraceOffset);
  const block = methods.map((method) => method.code).join(`${options.eol}${options.eol}`);

  const bodyContent = trimTrailingWhitespace(bodyText);
  if (bodyContent.length === 0) {
    return {
      startOffset: openBraceOffset + 1,
      endOffset: closingBraceOffset,
      newText: `${options.eol}${block}${options.eol}${closingIndent}`,
    };
  }

  const contentEnd = openBraceOffset + 1 + bodyContent.length;
  return {
    startOffset: contentEnd,
    endOffset: closingBraceOffset,
    newText: `${options.eol}${options.eol}${block}${options.eol}${closingIndent}`,
  };
}

/** Builds generator options for a target without editing the document. */
export function resolveGenerationOptions(
  source: string,
  target: PhpTypeDeclaration,
  options: InsertionOptions,
): GenerateOptions | null {
  const openBraceOffset = findOpeningBrace(source, target);
  if (openBraceOffset === null || openBraceOffset >= target.closingBraceOffset) {
    return null;
  }
  const closingBraceOffset = target.closingBraceOffset;
  const lineStart = source.lastIndexOf('\n', closingBraceOffset - 1) + 1;
  const beforeBraceOnLine = source.slice(lineStart, closingBraceOffset);
  const closingIndent = /^[ \t]*$/.test(beforeBraceOnLine)
    ? beforeBraceOnLine
    : (beforeBraceOnLine.match(/^[ \t]*/) ?? [''])[0];
  const bodyText = source.slice(openBraceOffset + 1, closingBraceOffset);
  const indentUnit = detectIndentUnit(bodyText, closingIndent, options.fallbackIndentUnit);
  return {
    memberIndent: `${closingIndent}${indentUnit}`,
    indentUnit,
    eol: options.eol,
  };
}

export function detectIndentUnit(
  bodyText: string,
  closingIndent: string,
  fallbackIndentUnit: string,
): string {
  const firstNewline = bodyText.indexOf('\n');
  if (firstNewline === -1) {
    return fallbackIndentUnit;
  }

  const lines = bodyText.slice(firstNewline + 1).split(/\r?\n/);
  const spaceCandidates: number[] = [];
  for (const line of lines) {
    if (!/\S/.test(line)) {
      continue;
    }
    const indent = (line.match(/^[ \t]*/) ?? [''])[0];
    if (closingIndent.length > 0 && !indent.startsWith(closingIndent)) {
      continue;
    }
    const extra = closingIndent.length > 0 ? indent.slice(closingIndent.length) : indent;
    if (extra.length === 0) {
      continue;
    }
    if (extra.startsWith('\t')) {
      return '\t';
    }
    if (/^ +$/.test(extra)) {
      spaceCandidates.push(extra.length);
    }
  }

  if (spaceCandidates.length > 0) {
    return ' '.repeat(Math.min(...spaceCandidates));
  }
  return fallbackIndentUnit;
}

function trimTrailingWhitespace(text: string): string {
  let end = text.length;
  while (end > 0 && /\s/.test(text[end - 1])) {
    end--;
  }
  return text.slice(0, end);
}

function findOpeningBrace(source: string, target: PhpTypeDeclaration): number | null {
  const limit = Math.min(target.closingBraceOffset, source.length);
  let i = Math.max(0, target.startOffset);
  while (i < limit) {
    const char = source[i];
    const next = source[i + 1];

    if (char === '/' && next === '/') {
      const newline = source.indexOf('\n', i + 2);
      i = newline === -1 ? limit : newline + 1;
      continue;
    }
    if (char === '/' && next === '*') {
      const end = source.indexOf('*/', i + 2);
      i = end === -1 ? limit : end + 2;
      continue;
    }
    if (char === '#' && next !== '[') {
      const newline = source.indexOf('\n', i + 1);
      i = newline === -1 ? limit : newline + 1;
      continue;
    }
    if (char === '#' && next === '[') {
      // Attribute arguments can contain braces in strings; skip the whole attribute.
      i = skipAttribute(source, i + 2, limit);
      continue;
    }
    if (char === "'" || char === '"') {
      i = skipQuoted(source, i, limit);
      continue;
    }
    if (char === '{') {
      return i;
    }
    i++;
  }
  return null;
}

function skipAttribute(source: string, start: number, limit: number): number {
  let depth = 1;
  let i = start;
  while (i < limit && depth > 0) {
    const char = source[i];
    if (char === "'" || char === '"') {
      i = skipQuoted(source, i, limit);
      continue;
    }
    if (char === '[') {
      depth++;
    } else if (char === ']') {
      depth--;
    }
    i++;
  }
  return i;
}

function skipQuoted(source: string, start: number, limit: number): number {
  const quote = source[start];
  let i = start + 1;
  while (i < limit) {
    const char = source[i];
    if (char === '\\') {
      i += 2;
      continue;
    }
    if (char === quote) {
      return i + 1;
    }
    i++;
  }
  return limit;
}
