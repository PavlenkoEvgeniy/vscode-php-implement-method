# PHP Implement Method

A VS Code extension that generates stubs for unimplemented PHP interface methods in a class or enum. This glossary defines the language used in the specs, design documents, and code.

## Language

**PHP file**:
A document with PHP language mode whose contents are parsed for declarations and methods.
_Avoid_: Source file, script

**Target**:
The class or enum that receives generated methods, chosen by cursor position or a picker.
_Avoid_: Owner, container, selected class

**Interface method**:
A method declared by an interface, including methods inherited from parent interfaces.
_Avoid_: Contract method, abstract method (unqualified)

**Missing method**:
An interface method whose name does not match any method on the target, its resolved traits, or its resolved parent classes, compared case-insensitively.
_Avoid_: Unimplemented method (ambiguous), abstract method

**Interface resolution**:
Finding the declaration of an implemented interface using PHP namespace and `use` rules, workspace sources, on-demand short-name lookup, or the bundled built-in registry.
_Avoid_: Lookup, import search

**Built-in interface**:
A PHP internal interface such as `Iterator`, `Countable`, or `JsonSerializable`, resolved from bundled PHP 8.6 reflection data without a PHP binary.
_Avoid_: Native interface, internal contract

**Stub**:
A generated method implementation body that contains a TODO comment and either a `\LogicException` throw or a placeholder return. Signatures are copied from the interface.
_Avoid_: Boilerplate, skeleton (unqualified)

**Stub body style**:
The configured body style selected by `phpImplementMethod.stubBody`: `throw` or `return`.
_Avoid_: Body mode, implementation style

**Placeholder return**:
A type-valid default value (`0`, `''`, `false`, `[]`, `null`, `$this`, etc.) returned by a stub in `return` style when no safe value exists and the stub throws instead.
_Avoid_: Default return, dummy value

**Compatibility normalizer**:
A length-preserving transformation that masks PHP 8.6 syntax unknown to `php-parser` 3.7.0 (`?` and `...` partial application placeholders, `final` promoted properties) so AST offsets still address the original source.
_Avoid_: Workaround, polyfill
