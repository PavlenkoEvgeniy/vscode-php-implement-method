import * as vscode from 'vscode';
import type { PhpFile, PhpTypeDeclaration } from '../php/parser';
import { parsePhp } from '../php/parser';
import { InterfaceResolver, type ImplementationPlan } from '../php/resolver';
import { WorkspaceIndex } from '../php/workspaceIndex';

const WORKSPACE_EXCLUDES =
  '**/{node_modules,vendor,.git,.svn,dist,build,coverage,.vscode-test}/**';
const LOOKUP_EXCLUDES = '**/{node_modules,.git,.svn,.vscode-test}/**';
const MAX_WORKSPACE_FILES = 5000;
const MAX_LOOKUP_FILES = 20;
const MAX_DISCOVERY_ROUNDS = 12;

export interface WorkspaceContext {
  index: WorkspaceIndex;
  resolver: InterfaceResolver;
}

/** Builds an index from the active document and workspace PHP files (excluding vendor). */
export async function createWorkspaceContext(
  document: vscode.TextDocument,
  activeFile: PhpFile,
): Promise<WorkspaceContext> {
  const index = new WorkspaceIndex();
  index.addFile(activeFile);

  try {
    const uris = await vscode.workspace.findFiles(
      '**/*.php',
      WORKSPACE_EXCLUDES,
      MAX_WORKSPACE_FILES,
    );
    for (const uri of uris ?? []) {
      const fileName = uri.fsPath ?? uri.path ?? uri.toString();
      if (fileName === document.fileName || index.hasFile(fileName)) {
        continue;
      }
      const source = await readFile(uri);
      if (source !== null) {
        index.addSource({ fileName, source });
      }
    }
  } catch {
    // Workspace scanning is best-effort; same-file and built-in interfaces still work.
  }

  return { index, resolver: new InterfaceResolver(index) };
}

/**
 * Plans missing methods, loading interface (and parent/trait) files on demand
 * by short name until no new declarations can be found.
 */
export async function planWithWorkspaceDiscovery(
  context: WorkspaceContext,
  target: PhpTypeDeclaration,
): Promise<ImplementationPlan> {
  let plan = context.resolver.planFor(target);

  for (let round = 0; round < MAX_DISCOVERY_ROUNDS; round++) {
    const candidates = collectLookupCandidates(target, plan);
    let loadedAny = false;
    for (const fqcn of candidates) {
      if (context.index.getType(fqcn)) {
        continue;
      }
      const loaded = await loadByShortName(context.index, fqcn);
      if (loaded) {
        loadedAny = true;
      }
    }
    if (!loadedAny) {
      break;
    }
    plan = context.resolver.planFor(target);
  }

  return plan;
}

function collectLookupCandidates(target: PhpTypeDeclaration, plan: ImplementationPlan): string[] {
  const names = new Set<string>();
  const add = (name: string): void => {
    if (name.trim().length > 0) {
      names.add(name.replace(/^\\+/, '').trim());
    }
  };
  for (const name of target.implements) {
    add(name);
  }
  for (const name of target.extends) {
    add(name);
  }
  for (const name of target.uses) {
    add(name);
  }
  for (const name of plan.unresolvedInterfaces) {
    add(name);
  }
  return [...names];
}

async function loadByShortName(index: WorkspaceIndex, fqcn: string): Promise<boolean> {
  const shortName = fqcn.slice(fqcn.lastIndexOf('\\') + 1);
  if (!/^[A-Za-z_][A-Za-z0-9_]*$/.test(shortName)) {
    return false;
  }
  try {
    const uris = await vscode.workspace.findFiles(
      `**/${shortName}.php`,
      LOOKUP_EXCLUDES,
      MAX_LOOKUP_FILES,
    );
    for (const uri of uris ?? []) {
      const fileName = uri.fsPath ?? uri.path ?? uri.toString();
      if (index.hasFile(fileName)) {
        continue;
      }
      const source = await readFile(uri);
      if (source === null) {
        continue;
      }
      const parsed = parsePhp(source, fileName);
      if (parsed.ok) {
        index.addFile(parsed.file);
        if (index.getType(fqcn)) {
          return true;
        }
      }
    }
  } catch {
    // Ignore lookup failures; the caller reports the interface as unresolved.
  }
  return false;
}

async function readFile(uri: vscode.Uri): Promise<string | null> {
  try {
    if (typeof vscode.workspace.fs?.readFile !== 'function') {
      return null;
    }
    const bytes = await vscode.workspace.fs.readFile(uri);
    return new TextDecoder().decode(bytes);
  } catch {
    return null;
  }
}
