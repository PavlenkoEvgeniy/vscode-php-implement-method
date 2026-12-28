import * as vscode from 'vscode';
import { parsePhp, type PhpTypeDeclaration } from '../php/parser';
import { generateMethods, type StubBodyStyle } from '../php/generator';
import { planInsertion, resolveGenerationOptions, type InsertionOptions } from '../php/insertion';
import { formatMethodSignature, interfaceShortName } from '../php/plan';
import type { ImplementationPlan, MissingMethod } from '../php/resolver';
import {
  createWorkspaceContext,
  planWithWorkspaceDiscovery,
  type WorkspaceContext,
} from '../vscode/workspace';

interface TargetQuickPickItem extends vscode.QuickPickItem {
  target: PhpTypeDeclaration;
}

interface MethodQuickPickItem extends vscode.QuickPickItem {
  missing: MissingMethod;
}

export async function runImplementInterfaceMethods(): Promise<void> {
  await runImplementation(false);
}

export async function runImplementAllInterfaceMethods(): Promise<void> {
  await runImplementation(true);
}

async function runImplementation(implementAll: boolean): Promise<void> {
  const editor = vscode.window.activeTextEditor;
  if (!editor || editor.document.languageId !== 'php') {
    void vscode.window.showInformationMessage(
      'Open a PHP file to implement interface methods.',
    );
    return;
  }

  const document = editor.document;
  const source = document.getText();
  const parsed = parsePhp(source, document.fileName);
  if (!parsed.ok) {
    void vscode.window.showErrorMessage(`Failed to parse PHP file: ${parsed.error}`);
    return;
  }

  const targets = parsed.file.declarations.filter(
    (declaration) =>
      (declaration.kind === 'class' || declaration.kind === 'enum') &&
      declaration.implements.length > 0,
  );
  if (targets.length === 0) {
    void vscode.window.showInformationMessage(
      'No PHP classes or enums implementing interfaces were found in this file.',
    );
    return;
  }

  const cursorOffset = getCursorOffset(editor);
  const target =
    targets.find(
      (candidate) =>
        cursorOffset >= candidate.startOffset && cursorOffset <= candidate.closingBraceOffset,
    ) ??
    (targets.length === 1 ? targets[0] : await pickTarget(targets, document, implementAll));
  if (!target) {
    return;
  }

  const context = await createWorkspaceContext(document, parsed.file);
  const plan = await planWithWorkspaceDiscovery(context, target);

  if (plan.missing.length === 0) {
    void vscode.window.showInformationMessage(
      `No missing interface methods in ${target.name}.`,
    );
    warnUnresolved(plan);
    return;
  }

  let selected: MissingMethod[];
  if (implementAll) {
    selected = plan.missing;
  } else {
    const items: MethodQuickPickItem[] = plan.missing.map((missing) => ({
      label: `${missing.method.name}()`,
      description: interfaceShortName(missing.interfaceName),
      detail: formatMethodSignature(missing.method),
      picked: true,
      missing,
    }));
    const picked = await vscode.window.showQuickPick(items, {
      canPickMany: true,
      title: `Implement interface methods — ${target.name}`,
      placeHolder: 'Select methods to implement (Space to toggle, Enter to confirm)',
    });
    if (!picked || picked.length === 0) {
      return;
    }
    selected = picked.map((item) => item.missing);
  }

  const insertionOptions: InsertionOptions = {
    eol: document.eol === vscode.EndOfLine.CRLF ? '\r\n' : '\n',
    fallbackIndentUnit:
      editor.options.insertSpaces === false
        ? '\t'
        : ' '.repeat(typeof editor.options.tabSize === 'number' ? editor.options.tabSize : 4),
  };
  const generateOptions = resolveGenerationOptions(source, target, insertionOptions);
  if (!generateOptions) {
    void vscode.window.showErrorMessage(`Could not locate the body of ${target.name}.`);
    return;
  }
  generateOptions.stubBody = resolveStubBodyStyle(document);

  const methods = generateMethods(selected, generateOptions);
  if (methods.length === 0) {
    return;
  }

  const insertion = planInsertion(source, target, methods, insertionOptions);
  if (!insertion) {
    void vscode.window.showErrorMessage(`Could not plan insertion into ${target.name}.`);
    return;
  }

  const edit = new vscode.WorkspaceEdit();
  edit.replace(
    document.uri,
    new vscode.Range(
      document.positionAt(insertion.startOffset),
      document.positionAt(insertion.endOffset),
    ),
    insertion.newText,
  );

  const applied = await vscode.workspace.applyEdit(edit);
  if (!applied) {
    void vscode.window.showErrorMessage('Failed to apply generated interface methods.');
    return;
  }

  const count = methods.length;
  void vscode.window.showInformationMessage(
    `Implemented ${count} interface ${count === 1 ? 'method' : 'methods'} in ${target.name}.`,
  );
  warnUnresolved(plan);
}

async function pickTarget(
  targets: PhpTypeDeclaration[],
  document: vscode.TextDocument,
  implementAll: boolean,
): Promise<PhpTypeDeclaration | undefined> {
  const items: TargetQuickPickItem[] = targets.map((target) => ({
    label: target.name,
    description: target.kind,
    detail: `Line ${document.positionAt(target.startOffset).line + 1} · implements ${target.implements.join(', ')}`,
    target,
  }));
  const picked = await vscode.window.showQuickPick(items, {
    title: implementAll ? 'Implement all interface methods' : 'Implement interface methods',
    placeHolder: 'Select a class or enum',
  });
  return picked?.target;
}

function resolveStubBodyStyle(document: vscode.TextDocument): StubBodyStyle {
  const configured = vscode.workspace
    .getConfiguration('phpImplementMethod', document.uri)
    .get<string>('stubBody', 'throw');
  return configured === 'return' ? 'return' : 'throw';
}

function getCursorOffset(editor: vscode.TextEditor): number {
  const active = editor.selection?.active;
  if (!active || typeof editor.document.offsetAt !== 'function') {
    return 0;
  }
  return editor.document.offsetAt(active);
}

function warnUnresolved(plan: ImplementationPlan): void {
  if (plan.unresolvedInterfaces.length === 0) {
    return;
  }
  const names = plan.unresolvedInterfaces.join(', ');
  const label = plan.unresolvedInterfaces.length === 1 ? 'interface' : 'interfaces';
  void vscode.window.showWarningMessage(`Could not resolve ${label}: ${names}.`);
}

export { createWorkspaceContext };
export type { WorkspaceContext };
