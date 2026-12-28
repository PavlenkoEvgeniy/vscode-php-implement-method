# Design

## Context

This is a greenfield VS Code extension in an empty project, built alongside the existing `vscode-php-getter-setter-generator` extension and following its toolchain: TypeScript, esbuild, Vitest, `@vscode/vsce`, and GitHub Actions. The core must stay testable without the VS Code API, and the extension must work without a PHP binary. See `proposal.md` for motivation and `specs/php-interface-methods/spec.md` for behavior.

## Goals / Non-Goals

**Goals:**
- Keep PHP parsing, interface resolution, planning, stub generation, and insertion in pure TypeScript modules with no `vscode` import.
- Parse PHP 8.5 and 8.6 files by configuring `php-parser` 3.7.0 for PHP 8.6 and adding a length-preserving compatibility normalizer for syntax the upstream parser does not yet recognize.
- Resolve same-file, workspace, vendor, and built-in interfaces with a small resolver abstraction; degrade gracefully on unresolved interfaces.
- Produce deterministic PSR-12 stubs and insert them with a single `WorkspaceEdit`.

**Non-Goals:**
- No abstract parent-class method implementation (only interfaces and inherited interfaces).
- No PHPDoc copying or `{@inheritDoc}` generation in v1.
- No Composer installation, PHP execution, or language server integration at runtime.
- No changes to existing methods, signatures, or trait adaptations.

## Decisions

### Decision: Use `php-parser` 3.7.0 with PHP 8.6 configuration and a compatibility normalizer

Create the parser engine with `parser.version: 806`. `php-parser` 3.7.0 gates PHP 8.4/8.5 syntax behind this version option (its default is 8.3). Because 3.7.0 predates PHP 8.6, add `normalizeModernPhp()`: a same-length lexical mask that replaces PHP 8.6 partial-application placeholders (`?` and `...` in call arguments) with parseable literal placeholders and masks `final` on promoted constructor properties. Offsets stay identical to the original source, so AST locations remain valid for slicing original declarations and signatures.

- **Why**: avoids forking/patching the parser package, supports all PHP 8.5 constructs natively, and lets PHP 8.6 files parse until upstream ships support.
- **Alternatives considered**: pinning an unreleased fork (unmaintained), invoking `php` CLI for tokenization (not available on all user machines), regex-only parsing (unacceptable for nested braces/attributes/DNF types).

### Decision: Slice raw signature text from the original source

Method parameters and return types are stored as normalized raw text taken from original source offsets. Generation reuses the parameter list and return type verbatim, preserving union/intersection/DNF types, defaults, constants, attributes, and by-reference markers.

- **Why**: reconstructing PHP types from AST nodes risks losing syntax such as `?`, parentheses, and constant expressions.
- **Consequence**: multiline parameters are collapsed to a single line with string-aware whitespace normalization.

### Decision: Pure core with a lookup abstraction

`parser.ts` builds a namespace-aware file model (`PhpFile` with declarations, resolved `extends`/`implements`/`uses`, methods). `resolver.ts` accepts a `TypeLookup` (`getType(fqcn)`) and resolves interface closures, built-in interfaces, traits, and parent methods. `plan.ts` computes missing methods; `generator.ts` builds stubs; `insertion.ts` computes the single replacement edit. VS Code-specific code only loads sources, drives QuickPick/edits, and maps editor settings.

- **Why**: unit tests can construct in-memory sources and verify behavior without mocking VS Code; the command layer stays thin.
- **Alternatives considered**: parsing and resolving inside the command (hard to test); indexing all PHP files including `vendor` (slow on large projects).

### Decision: Workspace indexing plus on-demand short-name lookup

On command invocation, parse the active document and workspace `**/*.php` files excluding `node_modules`, `vendor`, `.git`, and build artifacts. For unresolved interface FQCNs, search by short file name (`**/<ShortName>.php`, including `vendor`) and match the fully qualified declaration; cache parsed files for the invocation.

- **Why**: fast for normal projects while still resolving PSR-4 interfaces from `vendor` on demand.
- **Alternatives considered**: scanning every vendor file up front (slow), requiring Composer metadata (fails for non-Composer projects).

### Decision: Bundle built-in interface signatures generated from PHP reflection

Ship a static registry of common internal interfaces (SPL, datetime, array/string/enum interfaces, session/SPL observer, etc.) with tentative PHP 8.x return types. Generate it from `ReflectionClass` during development and check the data in.

- **Why**: classes routinely implement `Iterator`, `Countable`, `ArrayAccess`, `JsonSerializable`, and similar interfaces whose source files are unavailable; runtime must not require PHP.
- **Trade-off**: signatures reflect PHP 8.6; older runtimes may reject newer types, which is acceptable for a modern-PHP extension and documented in the README.

### Decision: Configurable stub body via `phpImplementMethod.stubBody`

`throw` (default) emits `// TODO: Implement name().` plus `throw new \LogicException('Not implemented.');` for non-void methods and only the TODO comment for `void`. `return` emits safe placeholders for scalar/array/nullable/void types and falls back to throwing for class/intersection/`never` types.

- **Why**: throw stubs fail loudly during development; return stubs let generated code type-check immediately. A resource-scoped enum setting is discoverable and requires no extra prompt.
- **Alternatives considered**: prompting each time (friction), empty non-void bodies (runtime TypeError, easy to miss).

### Decision: Native QuickPick and end-of-body insertion

Reuse the companion extension's native single/multi-select QuickPick and single-edit insertion before the closing brace, with indentation/EOL detection.

- **Why**: consistent UX, accessible, minimal UI code, and proven insertion behavior.
- **Trade-off**: no per-interface grouping headers in QuickPick; each item shows `description` with the interface short name and `detail` with the signature.

## Risks / Trade-offs

- **PHP 8.6 syntax beyond partial application/final promoted properties** → parser uses version 8.6 gates; unknown future constructs still fall back to a parse error without editing. Tests cover 8.5 and 8.6 samples listed in the spec.
- **Built-in signatures change across PHP versions** → generated types are conservative/tentative; README notes generated code targets modern PHP.
- **Large workspaces** → initial workspace scan excludes `vendor` and limits file count; vendor resolution is on-demand by short name.
- **False "implemented" when signature is incompatible** → methods are matched by name only (case-insensitive), matching PHP's non-overloading model; existing methods are never overwritten.
- **Unresolved trait/parent methods** → only resolved declarations count; unresolved names are left to normal PHP errors and can be implemented manually.

## Migration Plan

Greenfield release `v0.1.0`: build and test locally, package the VSIX, create the public GitHub repository, push the feature branch, open and merge the PR, tag `v0.1.0`, and publish a GitHub release with the VSIX. Archive the OpenSpec change after syncing the spec.
