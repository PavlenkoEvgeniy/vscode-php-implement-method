# Proposal

## Why

When a PHP class starts implementing an interface, PHP requires every interface method to exist. Writing those stubs by hand is repetitive and error-prone, especially for inherited interfaces, imported namespaces, and PHP 8.x parameter/return types. The companion getter/setter extension already shows the desired editor-native workflow; this project adds the matching **Implement interface methods** action for PHP.

## What Changes

- Add a VS Code extension for `.php` files with two editor context-menu and command-palette actions:
  - **Implement interface methods** — choose which missing methods to generate with a multi-select QuickPick.
  - **Implement all interface methods** — generate every missing method without an extra picker.
- Discover classes and enums that declare `implements`, prefer the declaration containing the cursor, and show a picker when several are present.
- Resolve interface names through same-file declarations, workspace PHP files, PSR-4-style files (including `vendor` files found by name), and a bundled registry of common PHP built-in interfaces (`Iterator`, `Countable`, `ArrayAccess`, `JsonSerializable`, etc.).
- Follow interface inheritance chains (`interface B extends A`), and treat methods provided by used traits and parent classes as already implemented; compare method names case-insensitively and never duplicate existing methods.
- Generate PSR-12-compatible stubs that preserve parameter lists, defaults, by-reference/variadic markers, `static`, and declared return types. Default bodies throw `\LogicException` for non-void methods and contain a TODO comment for `void`; a `phpImplementMethod.stubBody` setting (`throw` default, or `return`) can generate placeholder returns instead.
- Parse modern PHP, including PHP 8.5 syntax (pipe operator, `clone()` with properties, property hooks, asymmetric visibility) and PHP 8.6 syntax (partial function application placeholders, `final` promoted properties), with a length-preserving compatibility layer around `php-parser` 3.7.0.
- Add unit, command-flow, and PHP-lint integration tests; GitHub Actions CI; packaging, documentation, glossary, ADRs, OpenSpec specs, and an extension icon.
- Publish the extension as a public GitHub repository, merge the feature branch, and release `v0.1.0` with a `.vsix` asset.

## Capabilities

### New Capabilities

- `php-interface-methods`: editor commands, target and method selection, interface resolution, missing-method planning, stub generation, modern-PHP parsing, and insertion behavior for implementing PHP interface methods.

### Modified Capabilities

<!-- None: this is a new standalone extension. -->

## Impact

- New TypeScript VS Code extension `php-implement-method` (publisher `PavlenkoEvgeniy`), bundled with esbuild and depending on `php-parser` 3.7.0.
- Adds the `phpImplementMethod.stubBody` setting and the `phpImplementMethod.implementInterfaceMethods` / `phpImplementMethod.implementAllInterfaceMethods` commands.
- Public repository `https://github.com/PavlenkoEvgeniy/vscode-php-implement-method`, CI workflow, and release `v0.1.0`.
- No existing project code is modified; the extension parses PHP without requiring a PHP binary at runtime.
