import type { MethodSignature, PhpTypeDeclaration } from './parser';
import { BUILTIN_INTERFACE_NAMES, BUILTIN_INTERFACES } from './builtinInterfaces';

export interface ResolvedInterface {
  name: string;
  methods: MethodSignature[];
  extends: string[];
}

export interface TypeLookup {
  /** Looks up a declaration by FQCN, case-insensitively; returns undefined when unknown. */
  getType(fqcn: string): PhpTypeDeclaration | undefined;
}

export interface MissingMethod {
  /** FQCN of the interface that declared the missing method. */
  interfaceName: string;
  method: MethodSignature;
}

export interface ImplementationPlan {
  target: PhpTypeDeclaration;
  missing: MissingMethod[];
  /** Interfaces or parent interfaces that could not be found. */
  unresolvedInterfaces: string[];
}

interface ResolutionResult {
  resolved: ResolvedInterface | null;
  unresolved: string[];
}

/**
 * Resolves interface closures and computes which interface methods are still
 * missing from a target class or enum.
 */
export class InterfaceResolver {
  constructor(private readonly lookup: TypeLookup) {}

  resolveInterface(fqcn: string): ResolvedInterface | null {
    return this.resolveInternal(fqcn, new Set()).resolved;
  }

  planFor(target: PhpTypeDeclaration): ImplementationPlan {
    const implemented = collectImplementedMethodNames(target, this.lookup);
    const missing: MissingMethod[] = [];
    const missingNames = new Set<string>();
    const unresolved: string[] = [];
    const unresolvedNames = new Set<string>();

    for (const interfaceName of target.implements) {
      const result = this.resolveInternal(interfaceName, new Set());
      for (const name of result.unresolved) {
        const key = name.toLowerCase();
        if (!unresolvedNames.has(key)) {
          unresolvedNames.add(key);
          unresolved.push(name);
        }
      }
      if (!result.resolved) {
        continue;
      }
      for (const method of result.resolved.methods) {
        const key = method.name.toLowerCase();
        if (implemented.has(key) || missingNames.has(key)) {
          continue;
        }
        missingNames.add(key);
        missing.push({ interfaceName: result.resolved.name, method });
      }
    }

    return { target, missing, unresolvedInterfaces: unresolved };
  }

  private resolveInternal(
    fqcn: string,
    visiting: Set<string>,
  ): ResolutionResult {
    const canonical = stripLeadingBackslash(fqcn.trim());
    const key = canonical.toLowerCase();
    if (visiting.has(key)) {
      return { resolved: null, unresolved: [] };
    }

    const declaration = this.lookup.getType(canonical);
    if (declaration && declaration.kind === 'interface') {
      visiting.add(key);
      const extendsNames = [...declaration.extends];
      const methods: MethodSignature[] = declaration.methods.map((method) => ({
        name: method.name,
        isStatic: method.isStatic,
        byRef: method.byRef,
        parameters: [...method.parameters],
        returnType: method.returnType,
      }));
      const unresolved: string[] = [];
      for (const parentName of extendsNames) {
        const parent = this.resolveInternal(parentName, visiting);
        mergeMethods(methods, parent.resolved?.methods ?? []);
        unresolved.push(...parent.unresolved);
      }
      visiting.delete(key);
      return {
        resolved: {
          name: declaration.fqcn,
          methods: dedupeMethods(methods),
          extends: extendsNames,
        },
        unresolved: uniqueNames(unresolved),
      };
    }

    const builtinName = BUILTIN_INTERFACE_NAMES.get(key);
    if (builtinName) {
      visiting.add(key);
      const builtin = BUILTIN_INTERFACES[builtinName];
      const methods: MethodSignature[] = builtin.methods.map((method) => ({
        name: method.name,
        isStatic: method.isStatic,
        byRef: method.byRef,
        parameters: [...method.parameters],
        returnType: method.returnType,
      }));
      const unresolved: string[] = [];
      for (const parentName of builtin.extends) {
        const parent = this.resolveInternal(parentName, visiting);
        mergeMethods(methods, parent.resolved?.methods ?? []);
        unresolved.push(...parent.unresolved);
      }
      visiting.delete(key);
      return {
        resolved: {
          name: builtinName,
          methods: dedupeMethods(methods),
          extends: [...builtin.extends],
        },
        unresolved: uniqueNames(unresolved),
      };
    }

    return { resolved: null, unresolved: [canonical] };
  }
}

/** Collects method names from a declaration, its resolved traits, and its resolved ancestors. */
export function collectImplementedMethodNames(
  declaration: PhpTypeDeclaration,
  lookup: TypeLookup,
): Set<string> {
  const names = new Set<string>();
  const visited = new Set<string>();

  const visit = (current: PhpTypeDeclaration): void => {
    const key = current.fqcn.toLowerCase();
    if (visited.has(key)) {
      return;
    }
    visited.add(key);
    for (const method of current.methods) {
      // Interface methods must be implemented as public; a private/protected
      // method with the same name does not satisfy the interface.
      if (method.visibility === 'public') {
        names.add(method.name.toLowerCase());
      }
    }
    for (const traitName of current.uses) {
      const trait = lookup.getType(traitName);
      if (trait) {
        visit(trait);
      }
    }
    if (current.kind === 'class') {
      for (const parentName of current.extends) {
        const parent = lookup.getType(parentName);
        if (parent) {
          visit(parent);
        }
      }
    }
  };

  visit(declaration);
  return names;
}

function mergeMethods(target: MethodSignature[], source: MethodSignature[]): void {
  const existing = new Set(target.map((method) => method.name.toLowerCase()));
  for (const method of source) {
    const key = method.name.toLowerCase();
    if (!existing.has(key)) {
      existing.add(key);
      target.push(method);
    }
  }
}

function dedupeMethods(methods: MethodSignature[]): MethodSignature[] {
  const result: MethodSignature[] = [];
  const seen = new Set<string>();
  for (const method of methods) {
    const key = method.name.toLowerCase();
    if (seen.has(key)) {
      continue;
    }
    seen.add(key);
    result.push(method);
  }
  return result;
}

function uniqueNames(names: string[]): string[] {
  const result: string[] = [];
  const seen = new Set<string>();
  for (const name of names) {
    const key = name.toLowerCase();
    if (seen.has(key)) {
      continue;
    }
    seen.add(key);
    result.push(name);
  }
  return result;
}

function stripLeadingBackslash(name: string): string {
  return name.replace(/^\\+/, '');
}
