import { parsePhp, type PhpFile, type PhpTypeDeclaration } from './parser';
import type { TypeLookup } from './resolver';

export interface SourceFile {
  fileName: string;
  source: string;
}

export interface IndexedParseError {
  fileName: string;
  error: string;
}

/**
 * In-memory index of parsed PHP files and their declarations, keyed by
 * lower-cased FQCN for PHP's case-insensitive type names.
 */
export class WorkspaceIndex implements TypeLookup {
  private readonly files = new Map<string, PhpFile>();
  private readonly types = new Map<string, PhpTypeDeclaration>();
  readonly parseErrors: IndexedParseError[] = [];

  addSource(file: SourceFile): PhpFile | null {
    const parsed = parsePhp(file.source, file.fileName);
    if (!parsed.ok) {
      this.parseErrors.push({ fileName: file.fileName, error: parsed.error });
      return null;
    }
    this.addFile(parsed.file);
    return parsed.file;
  }

  addFile(file: PhpFile): void {
    this.files.set(file.fileName, file);
    for (const declaration of file.declarations) {
      this.types.set(declaration.fqcn.toLowerCase(), declaration);
    }
  }

  hasFile(fileName: string): boolean {
    return this.files.has(fileName);
  }

  getFile(fileName: string): PhpFile | undefined {
    return this.files.get(fileName);
  }

  getType(fqcn: string): PhpTypeDeclaration | undefined {
    const canonical = fqcn.replace(/^\\+/, '').trim().toLowerCase();
    return this.types.get(canonical);
  }

  get declarations(): PhpTypeDeclaration[] {
    return [...this.types.values()];
  }
}
