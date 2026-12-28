/**
 * Length-preserving source normalizations used as parser fallbacks.
 *
 * php-parser 3.7.0 predates PHP 8.6 partial function application and final
 * promoted properties. We mask only those constructs into equally long,
 * parseable placeholders so AST offsets still address the original source.
 * The original source text is always used for slicing signatures and edits.
 */

/** php-parser 3.7.0 rejects `(A&B)|null` in class-member type guards. */
export function normalizeDnfTypes(source: string): string {
  const parenthesizedIntersection =
    /\([ \t]*[A-Za-z_\\][A-Za-z0-9_\\]*(?:[ \t]*&[ \t]*[A-Za-z_\\][A-Za-z0-9_\\]*)+[ \t]*\)/g;
  return source.replace(parenthesizedIntersection, (match) => {
    return `X${'_'.repeat(Math.max(0, match.length - 1))}`;
  });
}

/**
 * Masks PHP 8.6 syntax that php-parser 3.7.0 does not understand yet:
 * - partial application placeholders: `foo(?, 1)`, `foo(name: ?)`, `foo(1, ...)`
 * - `final` promoted constructor properties: `final public int $x`
 */
export function normalizePhp86(source: string): string {
  const out = source.split('');
  let parenDepth = 0;
  let i = 0;

  while (i < source.length) {
    const char = source[i];
    const next = source[i + 1];

    if (char === "'" || char === '"' || char === '`') {
      i = skipQuoted(source, i, char);
      continue;
    }
    if (char === '/' && next === '/') {
      i = skipToLineEnd(source, i + 2);
      continue;
    }
    if (char === '#' && next !== '[') {
      i = skipToLineEnd(source, i + 1);
      continue;
    }
    if (char === '/' && next === '*') {
      const end = source.indexOf('*/', i + 2);
      i = end === -1 ? source.length : end + 2;
      continue;
    }
    if (char === '<' && source.startsWith('<<<', i)) {
      i = skipHeredoc(source, i);
      continue;
    }

    if (char === '(') {
      parenDepth++;
      i++;
      continue;
    }
    if (char === ')') {
      parenDepth = Math.max(0, parenDepth - 1);
      i++;
      continue;
    }

    if (char === '?' && isPartialApplicationPlaceholder(source, i, parenDepth)) {
      // A literal argument is a valid stand-in and keeps offsets unchanged.
      out[i] = '0';
      i++;
      continue;
    }

    if (source.startsWith('...', i) && isVariadicPlaceholder(source, i)) {
      // `0` plus two spaces is valid in any argument list and stays 3 chars.
      out[i] = '0';
      out[i + 1] = ' ';
      out[i + 2] = ' ';
      i += 3;
      continue;
    }

    if (isWordStart(source, i) && source.startsWith('final', i) && isWordEnd(source, i + 5)) {
      if (parenDepth > 0 && nextWordIsVisibility(source, i + 5)) {
        for (let j = i; j < i + 5; j++) {
          out[j] = ' ';
        }
        i += 5;
        continue;
      }
    }

    i++;
  }

  return out.join('');
}

function isPartialApplicationPlaceholder(source: string, index: number, parenDepth: number): boolean {
  if (parenDepth <= 0) {
    return false;
  }
  const prev = previousSignificantChar(source, index);
  const next = nextSignificantChar(source, index + 1);
  return (prev === '(' || prev === ',' || prev === ':') && (next === ',' || next === ')');
}

function isVariadicPlaceholder(source: string, index: number): boolean {
  if (source[index + 3] === '.') {
    return false;
  }
  const prev = previousSignificantChar(source, index);
  const next = nextSignificantChar(source, index + 3);
  // `foo(...)` alone is a first-class callable in PHP 8.1+, which php-parser
  // already understands; only mask it when it appears as one of several args.
  if (prev === '(' && next === ')') {
    return false;
  }
  return (prev === '(' || prev === ',' || prev === ':') && (next === ',' || next === ')');
}

function previousSignificantChar(source: string, index: number): string | null {
  let i = index - 1;
  while (i >= 0) {
    if (!/\s/.test(source[i])) {
      return source[i];
    }
    i--;
  }
  return null;
}

function nextSignificantChar(source: string, index: number): string | null {
  let i = index;
  while (i < source.length) {
    if (!/\s/.test(source[i])) {
      return source[i];
    }
    i++;
  }
  return null;
}

function nextWordIsVisibility(source: string, index: number): boolean {
  let i = index;
  let found = false;
  while (i < source.length) {
    while (i < source.length && /\s/.test(source[i])) {
      i++;
    }
    let matched = false;
    for (const word of ['public', 'protected', 'private', 'readonly']) {
      if (source.startsWith(word, i) && isWordEnd(source, i + word.length)) {
        found = true;
        i += word.length;
        matched = true;
        break;
      }
    }
    if (!matched) {
      break;
    }
  }
  return found;
}

function isWordStart(source: string, index: number): boolean {
  return index === 0 || !/[A-Za-z0-9_]/.test(source[index - 1]);
}

function isWordEnd(source: string, index: number): boolean {
  return index >= source.length || !/[A-Za-z0-9_]/.test(source[index]);
}

function skipToLineEnd(source: string, index: number): number {
  const newline = source.indexOf('\n', index);
  return newline === -1 ? source.length : newline + 1;
}

function skipQuoted(source: string, start: number, quote: string): number {
  let i = start + 1;
  while (i < source.length) {
    if (source[i] === '\\') {
      i += 2;
      continue;
    }
    if (source[i] === quote) {
      return i + 1;
    }
    i++;
  }
  return source.length;
}

function skipHeredoc(source: string, start: number): number {
  let i = start + 3;
  while (i < source.length && (source[i] === ' ' || source[i] === '\t')) {
    i++;
  }
  let quote: string | null = null;
  if (source[i] === "'" || source[i] === '"') {
    quote = source[i];
    i++;
  }
  const labelStart = i;
  if (!/[A-Za-z_]/.test(source[i] ?? '')) {
    return start + 3;
  }
  i++;
  while (i < source.length && /[A-Za-z0-9_]/.test(source[i])) {
    i++;
  }
  const label = source.slice(labelStart, i);
  if (quote !== null && source[i] === quote) {
    i++;
  }
  const firstNewline = source.indexOf('\n', i);
  if (firstNewline === -1) {
    return source.length;
  }
  i = firstNewline + 1;

  while (i < source.length) {
    const lineEnd = source.indexOf('\n', i);
    const end = lineEnd === -1 ? source.length : lineEnd;
    const line = source.slice(i, end);
    const match = line.match(/^[ \t]*([A-Za-z_][A-Za-z0-9_]*)/);
    if (match && match[1] === label) {
      const after = line.slice(match[0].length);
      if (after.length === 0 || !/[A-Za-z0-9_]/.test(after[0])) {
        return i + match[0].length;
      }
    }
    if (lineEnd === -1) {
      break;
    }
    i = lineEnd + 1;
  }
  return source.length;
}
