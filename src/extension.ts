import * as vscode from 'vscode';
import {
  runImplementAllInterfaceMethods,
  runImplementInterfaceMethods,
} from './commands/implementMethods';

export function activate(context: vscode.ExtensionContext): void {
  context.subscriptions.push(
    vscode.commands.registerCommand('phpImplementMethod.implementInterfaceMethods', () =>
      runImplementInterfaceMethods(),
    ),
    vscode.commands.registerCommand('phpImplementMethod.implementAllInterfaceMethods', () =>
      runImplementAllInterfaceMethods(),
    ),
  );
}

export function deactivate(): void {
  // No resources to release.
}
