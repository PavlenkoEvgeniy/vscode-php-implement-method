# Resolve interfaces through a pure lookup abstraction

The pure core parses files into declarations with resolved `extends`, `implements`, and trait `uses` names. `InterfaceResolver` accepts a `TypeLookup` (`getType(fqcn)`) and walks interface inheritance chains, trait methods, and parent classes. In the VS Code layer, the lookup is a `WorkspaceIndex` built from the active document plus workspace PHP files (excluding `vendor`), with unresolved short names loaded on demand by `<ShortName>.php` including `vendor`. Built-in PHP interfaces come from a bundled registry generated from PHP 8.6 reflection.

This separation keeps namespace/interface logic unit-testable without mocking VS Code, makes resolution fast for large repositories, and works offline without a PHP binary. The trade-off is that on-demand short-name lookup only finds files named after the interface class (the PSR-4 convention); non-standard file names may be reported as unresolved.

**Considered Options**: scanning every file including `vendor` up front (slow); requiring Composer metadata (breaks non-Composer projects); executing PHP reflection at runtime (unavailable on many user machines); resolving names inside the VS Code command (harder to test).
