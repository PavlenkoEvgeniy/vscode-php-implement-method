import type { MethodSignature } from './parser';
import type { InterfaceResolver, MissingMethod } from './resolver';

/** Filters a plan's missing methods to the ones selected by the user (case-insensitive). */
export function selectMissingMethods(
  missing: MissingMethod[],
  selectedNames: Iterable<string>,
): MissingMethod[] {
  const selected = new Set<string>();
  for (const name of selectedNames) {
    selected.add(name.toLowerCase());
  }
  return missing.filter((item) => selected.has(item.method.name.toLowerCase()));
}

/** Formats a method signature for QuickPick details and diagnostics. */
export function formatMethodSignature(method: MethodSignature): string {
  const modifier = method.isStatic ? 'public static' : 'public';
  const reference = method.byRef ? '&' : '';
  const parameters = method.parameters.join(', ');
  const returnType = method.returnType ? `: ${method.returnType}` : '';
  return `${modifier} function ${reference}${method.name}(${parameters})${returnType}`;
}

/** Returns the interface short name used in QuickPick descriptions. */
export function interfaceShortName(fqcn: string): string {
  const index = fqcn.lastIndexOf('\\');
  return index === -1 ? fqcn : fqcn.slice(index + 1);
}

export function planMissingMethods(
  resolver: InterfaceResolver,
  target: Parameters<InterfaceResolver['planFor']>[0],
): ReturnType<InterfaceResolver['planFor']> {
  return resolver.planFor(target);
}
