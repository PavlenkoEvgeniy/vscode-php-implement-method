# Generate throwing stubs by default with an optional return style

Generated non-void stubs throw `\LogicException('Not implemented.')` by default and `void` stubs contain only a TODO comment, so an accidental call to an unimplemented method fails loudly. The `phpImplementMethod.stubBody` setting (`throw` default, or `return`) lets developers generate type-valid placeholder returns (`0`, `0.0`, `''`, `false`, `true`, `[]`, `new \stdClass()`, `null`, `$this`) where a safe value exists. `never`, class, intersection, and static `self`/`static` returns still throw because no safe object can be invented.

Making this a resource-scoped setting rather than a per-invocation prompt keeps the common flow to one picker while letting a workspace choose its convention. The trade-off is a small amount of placeholder inference logic and a second documented behavior surface.

**Considered Options**: always throw (no type-checked stubs); always return defaults (silent wrong values); prompting every time (friction); empty bodies (runtime TypeError in non-void methods).
