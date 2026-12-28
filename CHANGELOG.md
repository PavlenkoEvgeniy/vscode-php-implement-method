# Changelog

All notable changes to this project are documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [0.1.0] - 2026-12-28

### Added

- Editor context-menu and command-palette actions **Implement interface methods** and **Implement all interface methods** for PHP files.
- Target selection for classes and enums with `implements`, preferring the declaration containing the cursor and showing a picker when several candidates exist.
- Namespace-aware interface resolution from the active file, workspace PHP files, on-demand short-name lookup including `vendor`, and a bundled PHP 8.6 built-in interface registry.
- Recursive interface inheritance resolution and trait/parent-class method detection; missing methods are de-duplicated and compared case-insensitively.
- Multi-select QuickPick for missing methods with pre-selection, plus **Implement all** without an extra picker.
- Signature-preserving stub generation for parameters, defaults, by-reference/variadic markers, attributes, `static`, by-reference returns, and nullable/union/intersection/DNF return types.
- `phpImplementMethod.stubBody` setting with `throw` (default) and `return` placeholder styles.
- PSR-12 insertion at the end of the target body with indentation, brace style, and EOL preservation.
- PHP 8.5 syntax support via `php-parser` 3.7.0 configured for PHP 8.6, plus a length-preserving compatibility normalizer for PHP 8.6 partial function application placeholders and `final` promoted properties.
- Unit, command-flow, and `php -l` integration tests; GitHub Actions CI; extension icon; README, glossary, ADRs, and OpenSpec specification.

[0.1.0]: https://github.com/PavlenkoEvgeniy/vscode-php-implement-method/releases/tag/v0.1.0
