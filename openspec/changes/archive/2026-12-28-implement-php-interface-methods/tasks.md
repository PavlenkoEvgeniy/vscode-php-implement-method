# Tasks

## 1. Project scaffold

- [x] 1.1 Create `package.json`, `tsconfig.json`, `vitest.config.ts`, `esbuild.mjs`, `.gitignore`, `.vscodeignore`, and VS Code launch/task files for `php-implement-method`; verify `npm install` succeeds and `npm run typecheck` reports no errors on an empty `src/extension.ts`.
- [x] 1.2 Add OpenSpec project config and change artifacts; verify `openspec validate implement-php-interface-methods` passes.

## 2. PHP parser and modern syntax

- [x] 2.1 Implement `src/php/parser.ts` with PHP 8.6 configuration, namespace/use resolution, declarations (`class`, `interface`, `trait`, `enum`), `extends`/`implements`/trait uses, methods, raw parameters and return types; verify parser unit tests cover namespaces, aliases, grouped uses, enum/class interfaces, and method signatures.
- [x] 2.2 Implement `src/php/normalize.ts` for PHP 8.6 partial application placeholders and `final` promoted properties, plus DNF fallback, preserving source offsets; verify tests parse PHP 8.5 (pipe, clone-with, property hooks, asymmetric visibility) and PHP 8.6 (`foo(?, 1)`, `bar(b: ?, ...)`, `final` promoted property) samples and that extracted raw signatures keep the original text.
- [x] 2.3 Add parse-failure handling and tests; verify invalid PHP returns `{ ok: false }` and valid modern files still discover declarations.

## 3. Interface resolution and missing-method planning

- [x] 3.1 Implement `src/php/resolver.ts` with `TypeLookup`, recursive interface resolution (including `extends`), and built-in interface lookup; verify tests cover same-file interfaces, inheritance chains, built-ins, duplicate method names, and unresolved interfaces.
- [x] 3.2 Add `src/php/builtinInterfaces.ts` from PHP reflection; verify tests resolve `Iterator`, `Countable`, `ArrayAccess`, `JsonSerializable`, `BackedEnum`, and `DateTimeInterface` signatures.
- [x] 3.3 Implement existing-method collection from target, resolved traits, and parent classes (case-insensitive) and missing-method planning in `src/php/plan.ts`; verify tests cover existing methods, trait/parent methods, deduplication across interfaces, and already-complete targets.
- [x] 3.4 Build a workspace type lookup for VS Code (active document + workspace PHP files excluding `vendor`, on-demand short-name lookup including `vendor`); verify command-flow tests and manual smoke tests resolve cross-file interfaces.

## 4. Stub generation and insertion

- [x] 4.1 Implement `src/php/generator.ts` with `public`/`static`, by-ref return, raw parameter/default/variadic preservation, return type preservation, TODO comments, `throw` and `return` stub bodies, safe placeholder selection, and `never`/class/intersection fallbacks; verify generator unit tests cover each case and `php -l` accepts generated files.
- [x] 4.2 Implement `src/php/insertion.ts` to append methods before the closing brace with detected indentation, brace style, EOL, blank separators, and empty-body handling; verify insertion tests cover spaces, tabs, CRLF, empty bodies, and multiple methods.

## 5. VS Code integration

- [x] 5.1 Implement `src/commands/implementMethods.ts` and `src/extension.ts` for both commands, target selection (cursor preference and picker), method multi-select, "Implement all", settings (`phpImplementMethod.stubBody`), messages, warnings for unresolved interfaces, and a single `WorkspaceEdit`; verify command-flow tests cover all branches with a mocked VS Code API.
- [x] 5.2 Contribute commands, context menus, command palette entries, configuration schema, activation, and package metadata in `package.json`; verify `npm run package` creates a VSIX and `code --install-extension` can install it.
- [x] 5.3 Create `images/icon.png` and verify it is included in the VSIX.

## 6. Tests, CI, and documentation

- [x] 6.1 Add unit, command-flow, and PHP-lint integration tests; verify `npm test` and `npm run typecheck` pass and generated fixtures pass `php -l`.
- [x] 6.2 Add `.github/workflows/ci.yml` running typecheck, tests, package, and VSIX upload on push/PR; verify the workflow file is valid and CI is green after push.
- [x] 6.3 Write `README.md`, `CHANGELOG.md`, `GLOSSARY.md`, `LICENSE`, and ADRs covering parsing, resolution, and stub style; verify documented commands and examples match tested behavior.

## 7. Publication and release

- [x] 7.1 Initialize git, create public repository `PavlenkoEvgeniy/vscode-php-implement-method`, commit on a feature branch, push, open a PR, and merge into `main`; verify `main` is up to date and CI passes.
- [x] 7.2 Build the release VSIX, tag `v0.1.0`, create GitHub release with notes and VSIX asset; verify release and asset URLs are reachable.
- [x] 7.3 Update the task journal with decisions, checks, and release links; verify the journal is committed and pushed.

## Workflow follow-up

- Sync the delta spec into `openspec/specs/php-interface-methods/spec.md` and archive the change.
- Verify `openspec validate --specs` after archive.
