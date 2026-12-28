# PHP Implement Method

A VS Code extension that generates stubs for unimplemented PHP interface methods in a class or enum from the editor context menu — inspired by PhpStorm's **Implement Methods** action.

## Features

- Adds two actions to the editor context menu for `.php` files:
  - **Implement interface methods** — choose which missing methods to generate with a multi-select menu.
  - **Implement all interface methods** — generate every missing method in one step.
- Finds classes and enums that declare `implements`, prefers the declaration containing the cursor, and shows a picker when a file has several candidates.
- Resolves interfaces through PHP namespace and `use` rules, including aliases and grouped imports:
  - declarations in the active file,
  - workspace `.php` files (excluding `vendor` during the initial scan),
  - files found on demand by interface short name, including `vendor` packages,
  - a bundled registry of PHP built-in interfaces such as `Iterator`, `Countable`, `ArrayAccess`, `JsonSerializable`, `BackedEnum`, and `DateTimeInterface`.
- Follows interface inheritance (`interface B extends A`) and treats methods supplied by used traits and parent classes as already implemented.
- Compares method names case-insensitively (PHP method names are case-insensitive) and never duplicates existing methods or methods required by several interfaces.
- Preserves interface signatures verbatim: visibility, `static`, by-reference returns, parameter types, default values, by-reference/variadic parameters, parameter attributes, and nullable/union/intersection/DNF return types.
- Generates PSR-12-compatible stubs with TODO comments. By default non-void methods throw `\LogicException`; `void` methods stay empty apart from the TODO. Set `phpImplementMethod.stubBody` to `return` to generate safe placeholder returns instead.
- Parses modern PHP up to PHP 8.6 syntax: pipe operator, `clone()` with properties, property hooks, asymmetric visibility, partial function application placeholders, and `final` promoted properties.
- Works offline; no PHP binary is required to generate methods.

## Usage

1. Open a `.php` file containing a class or enum that implements an interface.
2. Put the cursor inside the target class/enum, or right-click in the editor.
3. Choose **Implement interface methods** or **Implement all interface methods**.
4. For **Implement interface methods**, tick the methods you want in the multi-select menu and press **Enter**.

For example, given:

```php
<?php

interface UserRepository
{
    public function find(int $id): ?User;
    public function save(User $user): void;
}

class DatabaseUserRepository implements UserRepository
{
}
```

Choosing **Implement all interface methods** with default settings produces:

```php
<?php

interface UserRepository
{
    public function find(int $id): ?User;
    public function save(User $user): void;
}

class DatabaseUserRepository implements UserRepository
{
    public function find(int $id): ?User
    {
        // TODO: Implement find().
        throw new \LogicException('Not implemented.');
    }

    public function save(User $user): void
    {
        // TODO: Implement save().
    }
}
```

With `"phpImplementMethod.stubBody": "return"`, `find()` returns `null` instead:

```php
    public function find(int $id): ?User
    {
        // TODO: Implement find().
        return null;
    }
```

## Resolution rules

| Situation | Behavior |
| --- | --- |
| Same-file interface | Resolved directly from the active document |
| Imported interface | Resolved with `namespace`, `use`, alias, and grouped-`use` rules |
| Workspace interface | Found in workspace `.php` files; `vendor` is excluded from the initial scan and searched on demand by `<ShortName>.php` |
| Built-in interface | Resolved from the bundled PHP 8.6 reflection registry, without a PHP binary |
| Interface inheritance | Methods from parent interfaces are included recursively |
| Existing method | Skipped (case-insensitive) when declared by the class/enum, a resolved used trait, or a resolved parent class |
| Same method in two interfaces | Included once |
| Unresolved interface | Reported as a warning; resolvable interfaces still generate methods |
| All methods already implemented | Information message, no edits |
| Parse failure | Error message, no edits |

## Generation rules

| Aspect | Behavior |
| --- | --- |
| Visibility | Generated methods are always `public` (required by PHP interfaces) |
| Static methods | Interface `static` methods generate `public static` methods |
| Parameters | Parameter list, types, defaults, `&`, `...`, and attributes are preserved from the interface |
| Return types | Declared return type is preserved verbatim, including `?`, unions, intersections, and DNF types |
| By-reference return | Preserved as `function &name(...)`; return-style placeholders use a temporary variable |
| Default body (`throw`) | Non-void methods contain `// TODO: Implement name().` + `throw new \LogicException('Not implemented.');`; `void` methods contain only the TODO comment |
| Return body (`return`) | Emits type-appropriate placeholders: `0`, `0.0`, `''`, `false`, `true`, `[]`, `new \stdClass()`, `null`, or `$this`; class, intersection, and `never` return types throw |
| Placement | Appended at the end of the class/enum body, one blank line after existing members, methods in interface declaration order |
| Formatting | PSR-12 braces, indentation detected from the target body (fallback: editor tab settings, then four spaces), document line endings |
| Duplicates | Existing methods are skipped case-insensitively; methods already generated in the same run are not repeated |

## Configuration

| Setting | Default | Description |
| --- | --- | --- |
| `phpImplementMethod.stubBody` | `throw` | Body style for generated stubs. `throw` fails loudly at runtime; `return` emits safe placeholder return values where possible. |

Example `.vscode/settings.json`:

```json
{
  "phpImplementMethod.stubBody": "return"
}
```

## Modern PHP support

The parser uses `php-parser` **3.7.0** configured for PHP **8.6**, so it understands PHP 8.4/8.5 features such as property hooks, asymmetric visibility, the pipe operator, and `clone()` with properties. Since `php-parser` 3.7.0 was released before PHP 8.6, the extension also applies a length-preserving compatibility normalization for PHP 8.6 syntax that the upstream parser does not yet recognize:

- partial function application placeholders: `foo(?, 1)`, `foo(name: ?)`, `bar(name: ?, ...)`
- `final` promoted constructor properties: `__construct(final public string $name)`

The normalization changes only the temporary copy used for parsing; generated signatures and edits are sliced from your original source, so `?` placeholders and `final` modifiers are preserved verbatim. Tests cover PHP 8.5 and PHP 8.6 samples with `php -l`.

## Requirements

- VS Code 1.85 or newer.
- A `.php` file open in the editor.
- No PHP binary is needed at runtime.

## Installation

### From a GitHub release

Download the latest `.vsix` from [Releases](https://github.com/PavlenkoEvgeniy/vscode-php-implement-method/releases), then run:

```bash
code --install-extension php-implement-method-0.1.0.vsix
```

### From source

```bash
git clone https://github.com/PavlenkoEvgeniy/vscode-php-implement-method.git
cd vscode-php-implement-method
npm install
npm run package
code --install-extension php-implement-method-0.1.0.vsix
```

### Development

Open the repository in VS Code and press `F5` to launch an Extension Development Host, or run:

```bash
npm install        # install dependencies
npm run build      # bundle src/extension.ts and php-parser into dist/extension.js
npm run watch      # rebuild on changes
npm run typecheck  # tsc --noEmit
npm test           # run unit, command-flow, and PHP-lint integration tests
npm run package    # build and create a .vsix package
```

Parsing, normalization, interface resolution, planning, generation, and insertion live in `src/php/` and have no VS Code API dependency. Generated fixtures are additionally syntax-checked with `php -l` when PHP is available locally.

## Limitations

- Only interfaces implemented directly by the target class/enum are considered; abstract methods inherited from an abstract parent class are not generated.
- PHPDoc blocks and `{@inheritDoc}` are not copied from interfaces yet.
- Methods are matched by name only (case-insensitive); existing methods with incompatible signatures are not rewritten or flagged.
- Trait method aliases (`use T { foo as bar; }`) and `insteadof` adaptations are not modeled.
- Built-in interface signatures are generated from PHP 8.6 reflection and include tentative PHP 8.x return types; generated code targets modern PHP.
- Newest PHP syntax depends on the bundled `php-parser` version and the compatibility normalizer; unparseable files produce an error message and are left untouched.

## Documentation

- [`GLOSSARY.md`](GLOSSARY.md) — domain terms used by the project.
- [`docs/adr/`](docs/adr/) — architecture decision records.
- [`openspec/`](openspec/) — behavior specs and change history.

## License

[MIT](LICENSE)
