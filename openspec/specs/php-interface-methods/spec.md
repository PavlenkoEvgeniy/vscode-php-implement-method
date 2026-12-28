# php-interface-methods Specification

## Purpose

Lets PHP developers generate stubs for unimplemented interface methods in a class or enum directly from the VS Code editor, without hand-copying signatures.

## Requirements

### Requirement: Editor commands for PHP files

The extension SHALL contribute two editor context-menu commands for PHP files: "Implement interface methods" and "Implement all interface methods". Both SHALL also be available from the command palette while a PHP editor is active.

#### Scenario: Commands appear in a PHP editor context menu
- **WHEN** the user opens the context menu in the editor of a `.php` file
- **THEN** the menu shows "Implement interface methods" and "Implement all interface methods"

#### Scenario: Commands are hidden for non-PHP files
- **WHEN** the user opens the editor context menu in a file that is not a PHP file
- **THEN** neither implementation command is shown

#### Scenario: Invoking a command without an active PHP editor
- **WHEN** an implementation command is executed while the active editor is not a PHP file
- **THEN** the extension shows a message that a PHP file must be opened and makes no edits

### Requirement: Target class or enum selection

The extension SHALL find classes and enums in the active file that declare `implements`. It SHALL prefer the declaration containing the cursor; when the cursor is outside all candidates and several exist, it SHALL ask the user to choose one.

#### Scenario: Single implementing class is used automatically
- **WHEN** the active PHP file contains one class implementing an interface
- **THEN** the extension targets that class without a class picker

#### Scenario: Cursor inside one of several implementing declarations
- **WHEN** the file contains two classes implementing interfaces and the cursor is inside the second class
- **THEN** the extension targets the second class without a class picker

#### Scenario: Cursor outside several implementing declarations
- **WHEN** the file contains two classes implementing interfaces and the cursor is outside both
- **THEN** the extension shows a single-select picker listing both classes

#### Scenario: File has no implementing declaration
- **WHEN** the PHP file contains no class or enum with an `implements` clause
- **THEN** the extension shows an information message and makes no edits

### Requirement: Resolve interface declarations

The extension SHALL resolve each implemented interface name using PHP namespace and `use` rules. It SHALL look in the active file, workspace PHP files, files found by interface short name (including `vendor`), and a bundled registry of PHP built-in interfaces.

#### Scenario: Interface declared in the same file
- **WHEN** a class implements `FooInterface` declared in the same file
- **THEN** the extension reads the interface methods from that declaration

#### Scenario: Imported or aliased interface from another file
- **WHEN** a class imports `App\Contracts\FooInterface as Foo` and implements `Foo`
- **THEN** the extension resolves the fully qualified `App\Contracts\FooInterface`, finds its declaration, and reads its methods

#### Scenario: Built-in PHP interface
- **WHEN** a class implements `\Iterator`, `\Countable`, or `\JsonSerializable`
- **THEN** the extension obtains the method signatures from the bundled built-in interface registry

#### Scenario: Interface inheritance
- **WHEN** interface `B` extends interface `A` and a class implements only `B`
- **THEN** the missing-method plan includes unimplemented methods from both `B` and `A`, without duplicates

#### Scenario: Interface cannot be resolved
- **WHEN** an implemented interface cannot be found in any source
- **THEN** the extension warns that the interface could not be resolved and continues with any interfaces it did resolve

### Requirement: Compute missing interface methods

The extension SHALL treat a method as already implemented when the target class, any resolved used trait, or any resolved parent class declares a method with the same name compared case-insensitively. Missing methods SHALL be de-duplicated across interfaces.

#### Scenario: Existing method is not generated again
- **WHEN** the target already declares `foo()` and the interface declares `foo()`
- **THEN** `foo()` is excluded from the missing-method list

#### Scenario: Method name comparison is case-insensitive
- **WHEN** the target declares `FOO()` and the interface declares `foo()`
- **THEN** `foo()` is treated as implemented

#### Scenario: Trait or parent provides the method
- **WHEN** a resolved used trait or parent class provides a method required by the interface
- **THEN** that method is excluded from the missing-method list

#### Scenario: Same method required by two interfaces
- **WHEN** two implemented interfaces both declare a method with the same name
- **THEN** the missing-method list contains that method only once

#### Scenario: All interface methods already exist
- **WHEN** every resolved interface method is already implemented
- **THEN** the extension shows an information message and makes no edits

### Requirement: Method selection menu

For "Implement interface methods", the extension SHALL show a multi-select QuickPick of missing methods, each pre-selected so confirming implements all of them. Cancelling or confirming an empty selection SHALL make no edits. "Implement all interface methods" SHALL skip this picker.

#### Scenario: Missing methods are listed and pre-selected
- **WHEN** the user runs "Implement interface methods" for a class with two missing methods
- **THEN** a multi-select menu lists both methods with both pre-selected

#### Scenario: User selects a subset
- **WHEN** the user unchecks one method and confirms
- **THEN** only the checked method is generated

#### Scenario: User cancels selection
- **WHEN** the user dismisses the method menu or confirms with nothing selected
- **THEN** the document is left unchanged

#### Scenario: Implement all skips the method picker
- **WHEN** the user runs "Implement all interface methods" for a class with missing methods
- **THEN** all missing methods are generated without showing the method picker

### Requirement: Generate method signatures from the interface

A generated method SHALL be `public`, SHALL add `static` when the interface method is static, and SHALL preserve the interface method's `&` return marker, parameter declarations (types, defaults, by-reference, variadic, attributes), and declared return type text. Method names SHALL be preserved.

#### Scenario: Typed method with parameters and return type
- **WHEN** an interface declares `public function find(int $id, bool $strict = false): ?User;`
- **THEN** the generated method has the signature `public function find(int $id, bool $strict = false): ?User`

#### Scenario: Static method
- **WHEN** an interface declares `public static function create(array $data): static;`
- **THEN** the generated method is `public static function create(array $data): static`

#### Scenario: By-reference and variadic parameters
- **WHEN** an interface declares `public function collect(string &$out, int ...$ids): void;`
- **THEN** the generated signature preserves `string &$out` and `int ...$ids`

#### Scenario: Complex return type
- **WHEN** an interface declares a nullable, union, intersection, or DNF return type
- **THEN** the generated signature preserves that return type text

### Requirement: Generate stub bodies

By default, a generated non-void method SHALL include a TODO comment and throw `\LogicException('Not implemented.')`; a `void` method SHALL contain only a TODO comment. The `phpImplementMethod.stubBody` setting (`throw` default, or `return`) SHALL select throw bodies or safe placeholder returns; `never` methods SHALL always throw.

#### Scenario: Default throw body
- **WHEN** the user generates `public function count(): int` with default settings
- **THEN** the body contains `// TODO: Implement count().` followed by `throw new \LogicException('Not implemented.');`

#### Scenario: Void method gets an empty stub
- **WHEN** the user generates `public function reset(): void` with default settings
- **THEN** the body contains the TODO comment and no throw or return statement

#### Scenario: Return-style placeholders are configurable
- **WHEN** `phpImplementMethod.stubBody` is `return` and the interface method returns `int`, `string`, `bool`, `array`, `?User`, or `void`
- **THEN** the generated body returns a type-appropriate placeholder (`0`, `''`, `false`, `[]`, `null`) or stays empty for `void`

#### Scenario: Never return type always throws
- **WHEN** `phpImplementMethod.stubBody` is `return` and the interface method returns `never`
- **THEN** the generated body still throws `\LogicException`

#### Scenario: Class-typed return falls back to throw
- **WHEN** `phpImplementMethod.stubBody` is `return` and the interface method returns a non-null class or intersection type with no safe placeholder
- **THEN** the generated body throws `\LogicException` rather than inventing an object

### Requirement: Insert generated methods into the target body

Generated methods SHALL be appended immediately before the closing brace of the target class or enum. Each method SHALL use PSR-12 brace placement, indentation detected from the target body (falling back to editor tab settings and then four spaces), and the document's line endings. A single blank line SHALL separate generated methods from existing members and from each other.

#### Scenario: Methods are appended before the closing brace
- **WHEN** missing methods are generated for a class with an existing method
- **THEN** the new methods appear after existing members and before the class closing brace

#### Scenario: Tab indentation and CRLF line endings are preserved
- **WHEN** the target body uses tabs and the document uses CRLF
- **THEN** generated methods use tabs and CRLF line endings

#### Scenario: Empty class body
- **WHEN** the target class body has no members
- **THEN** generated methods are inserted inside the braces with valid indentation and line breaks

### Requirement: Parse modern PHP syntax

The extension SHALL parse PHP source using a parser configured for PHP 8.6, including PHP 8.5 pipe expressions, `clone()` with properties, property hooks, asymmetric visibility, and PHP 8.6 partial function application placeholders and `final` promoted properties.

#### Scenario: PHP 8.5 syntax in the same file
- **WHEN** a file contains pipe expressions, `clone()` with properties, property hooks, and asymmetric visibility alongside a class implementing an interface
- **THEN** the extension parses the file and still discovers the class and interface

#### Scenario: PHP 8.6 partial application and final promoted property
- **WHEN** a file contains partial function application placeholders (`foo(?, 1)`, `bar(b: ?, ...)`) or a `final` promoted constructor property
- **THEN** the extension parses the file and still discovers the class and interface

#### Scenario: File cannot be parsed
- **WHEN** the parser reports a fatal parse failure that survives compatibility normalization
- **THEN** the extension shows an error message and makes no edits

### Requirement: Report generation result

After applying edits, the extension SHALL show how many methods were implemented. When one or more interfaces could not be resolved, it SHALL additionally warn the user with their names.

#### Scenario: Success message
- **WHEN** the extension generates two methods for `Demo`
- **THEN** it shows "Implemented 2 interface methods in Demo."

#### Scenario: Partially unresolved interfaces
- **WHEN** one implemented interface resolves and another does not
- **THEN** the extension generates methods from the resolved interface and shows a warning naming the unresolved interface
