import type { MethodSignature } from './parser';

export interface BuiltinInterface {
  /** Resolved FQCNs of parent interfaces. */
  extends: string[];
  methods: MethodSignature[];
}

/**
 * Signatures of PHP built-in interfaces, generated once from PHP 8.6
 * ReflectionClass data (including tentative return types). Bundled so the
 * extension works without a PHP binary and resolves interfaces such as
 * Iterator, Countable, ArrayAccess, and JsonSerializable offline.
 */
export const BUILTIN_INTERFACES: Record<string, BuiltinInterface> = {
  "ArrayAccess": {
    "extends": [],
    "methods": [
      {
        "name": "offsetExists",
        "isStatic": false,
        "byRef": false,
        "parameters": [
          "mixed $offset"
        ],
        "returnType": "bool"
      },
      {
        "name": "offsetGet",
        "isStatic": false,
        "byRef": false,
        "parameters": [
          "mixed $offset"
        ],
        "returnType": "mixed"
      },
      {
        "name": "offsetSet",
        "isStatic": false,
        "byRef": false,
        "parameters": [
          "mixed $offset",
          "mixed $value"
        ],
        "returnType": "void"
      },
      {
        "name": "offsetUnset",
        "isStatic": false,
        "byRef": false,
        "parameters": [
          "mixed $offset"
        ],
        "returnType": "void"
      }
    ]
  },
  "BackedEnum": {
    "extends": [
      "UnitEnum"
    ],
    "methods": [
      {
        "name": "from",
        "isStatic": true,
        "byRef": false,
        "parameters": [
          "string|int $value"
        ],
        "returnType": "static"
      },
      {
        "name": "tryFrom",
        "isStatic": true,
        "byRef": false,
        "parameters": [
          "string|int $value"
        ],
        "returnType": "static"
      },
      {
        "name": "cases",
        "isStatic": true,
        "byRef": false,
        "parameters": [],
        "returnType": "array"
      }
    ]
  },
  "Countable": {
    "extends": [],
    "methods": [
      {
        "name": "count",
        "isStatic": false,
        "byRef": false,
        "parameters": [],
        "returnType": "int"
      }
    ]
  },
  "DOMChildNode": {
    "extends": [],
    "methods": [
      {
        "name": "remove",
        "isStatic": false,
        "byRef": false,
        "parameters": [],
        "returnType": "void"
      },
      {
        "name": "before",
        "isStatic": false,
        "byRef": false,
        "parameters": [
          "...$nodes"
        ],
        "returnType": "void"
      },
      {
        "name": "after",
        "isStatic": false,
        "byRef": false,
        "parameters": [
          "...$nodes"
        ],
        "returnType": "void"
      },
      {
        "name": "replaceWith",
        "isStatic": false,
        "byRef": false,
        "parameters": [
          "...$nodes"
        ],
        "returnType": "void"
      }
    ]
  },
  "DOMParentNode": {
    "extends": [],
    "methods": [
      {
        "name": "append",
        "isStatic": false,
        "byRef": false,
        "parameters": [
          "...$nodes"
        ],
        "returnType": "void"
      },
      {
        "name": "prepend",
        "isStatic": false,
        "byRef": false,
        "parameters": [
          "...$nodes"
        ],
        "returnType": "void"
      },
      {
        "name": "replaceChildren",
        "isStatic": false,
        "byRef": false,
        "parameters": [
          "...$nodes"
        ],
        "returnType": "void"
      }
    ]
  },
  "DateTimeInterface": {
    "extends": [],
    "methods": [
      {
        "name": "format",
        "isStatic": false,
        "byRef": false,
        "parameters": [
          "string $format"
        ],
        "returnType": "string"
      },
      {
        "name": "getTimezone",
        "isStatic": false,
        "byRef": false,
        "parameters": [],
        "returnType": "DateTimeZone|false"
      },
      {
        "name": "getOffset",
        "isStatic": false,
        "byRef": false,
        "parameters": [],
        "returnType": "int"
      },
      {
        "name": "getTimestamp",
        "isStatic": false,
        "byRef": false,
        "parameters": [],
        "returnType": "int"
      },
      {
        "name": "getMicrosecond",
        "isStatic": false,
        "byRef": false,
        "parameters": [],
        "returnType": "int"
      },
      {
        "name": "diff",
        "isStatic": false,
        "byRef": false,
        "parameters": [
          "DateTimeInterface $targetObject",
          "bool $absolute = false"
        ],
        "returnType": "DateInterval"
      },
      {
        "name": "__wakeup",
        "isStatic": false,
        "byRef": false,
        "parameters": [],
        "returnType": "void"
      },
      {
        "name": "__serialize",
        "isStatic": false,
        "byRef": false,
        "parameters": [],
        "returnType": "array"
      },
      {
        "name": "__unserialize",
        "isStatic": false,
        "byRef": false,
        "parameters": [
          "array $data"
        ],
        "returnType": "void"
      }
    ]
  },
  "Dom\\ChildNode": {
    "extends": [],
    "methods": [
      {
        "name": "remove",
        "isStatic": false,
        "byRef": false,
        "parameters": [],
        "returnType": "void"
      },
      {
        "name": "before",
        "isStatic": false,
        "byRef": false,
        "parameters": [
          "Dom\\Node|string ...$nodes"
        ],
        "returnType": "void"
      },
      {
        "name": "after",
        "isStatic": false,
        "byRef": false,
        "parameters": [
          "Dom\\Node|string ...$nodes"
        ],
        "returnType": "void"
      },
      {
        "name": "replaceWith",
        "isStatic": false,
        "byRef": false,
        "parameters": [
          "Dom\\Node|string ...$nodes"
        ],
        "returnType": "void"
      }
    ]
  },
  "Dom\\ParentNode": {
    "extends": [],
    "methods": [
      {
        "name": "append",
        "isStatic": false,
        "byRef": false,
        "parameters": [
          "Dom\\Node|string ...$nodes"
        ],
        "returnType": "void"
      },
      {
        "name": "prepend",
        "isStatic": false,
        "byRef": false,
        "parameters": [
          "Dom\\Node|string ...$nodes"
        ],
        "returnType": "void"
      },
      {
        "name": "replaceChildren",
        "isStatic": false,
        "byRef": false,
        "parameters": [
          "Dom\\Node|string ...$nodes"
        ],
        "returnType": "void"
      },
      {
        "name": "querySelector",
        "isStatic": false,
        "byRef": false,
        "parameters": [
          "string $selectors"
        ],
        "returnType": "?Dom\\Element"
      },
      {
        "name": "querySelectorAll",
        "isStatic": false,
        "byRef": false,
        "parameters": [
          "string $selectors"
        ],
        "returnType": "Dom\\NodeList"
      }
    ]
  },
  "Io\\Poll\\Handle": {
    "extends": [],
    "methods": []
  },
  "Iterator": {
    "extends": [
      "Traversable"
    ],
    "methods": [
      {
        "name": "current",
        "isStatic": false,
        "byRef": false,
        "parameters": [],
        "returnType": "mixed"
      },
      {
        "name": "next",
        "isStatic": false,
        "byRef": false,
        "parameters": [],
        "returnType": "void"
      },
      {
        "name": "key",
        "isStatic": false,
        "byRef": false,
        "parameters": [],
        "returnType": "mixed"
      },
      {
        "name": "valid",
        "isStatic": false,
        "byRef": false,
        "parameters": [],
        "returnType": "bool"
      },
      {
        "name": "rewind",
        "isStatic": false,
        "byRef": false,
        "parameters": [],
        "returnType": "void"
      }
    ]
  },
  "IteratorAggregate": {
    "extends": [
      "Traversable"
    ],
    "methods": [
      {
        "name": "getIterator",
        "isStatic": false,
        "byRef": false,
        "parameters": [],
        "returnType": "Traversable"
      }
    ]
  },
  "JsonSerializable": {
    "extends": [],
    "methods": [
      {
        "name": "jsonSerialize",
        "isStatic": false,
        "byRef": false,
        "parameters": [],
        "returnType": "mixed"
      }
    ]
  },
  "OuterIterator": {
    "extends": [
      "Iterator",
      "Traversable"
    ],
    "methods": [
      {
        "name": "getInnerIterator",
        "isStatic": false,
        "byRef": false,
        "parameters": [],
        "returnType": "?Iterator"
      },
      {
        "name": "current",
        "isStatic": false,
        "byRef": false,
        "parameters": [],
        "returnType": "mixed"
      },
      {
        "name": "next",
        "isStatic": false,
        "byRef": false,
        "parameters": [],
        "returnType": "void"
      },
      {
        "name": "key",
        "isStatic": false,
        "byRef": false,
        "parameters": [],
        "returnType": "mixed"
      },
      {
        "name": "valid",
        "isStatic": false,
        "byRef": false,
        "parameters": [],
        "returnType": "bool"
      },
      {
        "name": "rewind",
        "isStatic": false,
        "byRef": false,
        "parameters": [],
        "returnType": "void"
      }
    ]
  },
  "Random\\CryptoSafeEngine": {
    "extends": [
      "Random\\Engine"
    ],
    "methods": [
      {
        "name": "generate",
        "isStatic": false,
        "byRef": false,
        "parameters": [],
        "returnType": "string"
      }
    ]
  },
  "Random\\Engine": {
    "extends": [],
    "methods": [
      {
        "name": "generate",
        "isStatic": false,
        "byRef": false,
        "parameters": [],
        "returnType": "string"
      }
    ]
  },
  "RecursiveIterator": {
    "extends": [
      "Iterator",
      "Traversable"
    ],
    "methods": [
      {
        "name": "hasChildren",
        "isStatic": false,
        "byRef": false,
        "parameters": [],
        "returnType": "bool"
      },
      {
        "name": "getChildren",
        "isStatic": false,
        "byRef": false,
        "parameters": [],
        "returnType": "?RecursiveIterator"
      },
      {
        "name": "current",
        "isStatic": false,
        "byRef": false,
        "parameters": [],
        "returnType": "mixed"
      },
      {
        "name": "next",
        "isStatic": false,
        "byRef": false,
        "parameters": [],
        "returnType": "void"
      },
      {
        "name": "key",
        "isStatic": false,
        "byRef": false,
        "parameters": [],
        "returnType": "mixed"
      },
      {
        "name": "valid",
        "isStatic": false,
        "byRef": false,
        "parameters": [],
        "returnType": "bool"
      },
      {
        "name": "rewind",
        "isStatic": false,
        "byRef": false,
        "parameters": [],
        "returnType": "void"
      }
    ]
  },
  "Reflector": {
    "extends": [
      "Stringable"
    ],
    "methods": [
      {
        "name": "__toString",
        "isStatic": false,
        "byRef": false,
        "parameters": [],
        "returnType": "string"
      }
    ]
  },
  "SeekableIterator": {
    "extends": [
      "Iterator",
      "Traversable"
    ],
    "methods": [
      {
        "name": "seek",
        "isStatic": false,
        "byRef": false,
        "parameters": [
          "int $offset"
        ],
        "returnType": "void"
      },
      {
        "name": "current",
        "isStatic": false,
        "byRef": false,
        "parameters": [],
        "returnType": "mixed"
      },
      {
        "name": "next",
        "isStatic": false,
        "byRef": false,
        "parameters": [],
        "returnType": "void"
      },
      {
        "name": "key",
        "isStatic": false,
        "byRef": false,
        "parameters": [],
        "returnType": "mixed"
      },
      {
        "name": "valid",
        "isStatic": false,
        "byRef": false,
        "parameters": [],
        "returnType": "bool"
      },
      {
        "name": "rewind",
        "isStatic": false,
        "byRef": false,
        "parameters": [],
        "returnType": "void"
      }
    ]
  },
  "Serializable": {
    "extends": [],
    "methods": [
      {
        "name": "serialize",
        "isStatic": false,
        "byRef": false,
        "parameters": [],
        "returnType": null
      },
      {
        "name": "unserialize",
        "isStatic": false,
        "byRef": false,
        "parameters": [
          "string $data"
        ],
        "returnType": null
      }
    ]
  },
  "SessionHandlerInterface": {
    "extends": [],
    "methods": [
      {
        "name": "open",
        "isStatic": false,
        "byRef": false,
        "parameters": [
          "string $path",
          "string $name"
        ],
        "returnType": "bool"
      },
      {
        "name": "close",
        "isStatic": false,
        "byRef": false,
        "parameters": [],
        "returnType": "bool"
      },
      {
        "name": "read",
        "isStatic": false,
        "byRef": false,
        "parameters": [
          "string $id"
        ],
        "returnType": "string|false"
      },
      {
        "name": "write",
        "isStatic": false,
        "byRef": false,
        "parameters": [
          "string $id",
          "string $data"
        ],
        "returnType": "bool"
      },
      {
        "name": "destroy",
        "isStatic": false,
        "byRef": false,
        "parameters": [
          "string $id"
        ],
        "returnType": "bool"
      },
      {
        "name": "gc",
        "isStatic": false,
        "byRef": false,
        "parameters": [
          "int $max_lifetime"
        ],
        "returnType": "int|false"
      }
    ]
  },
  "SessionIdInterface": {
    "extends": [],
    "methods": [
      {
        "name": "create_sid",
        "isStatic": false,
        "byRef": false,
        "parameters": [],
        "returnType": "string"
      }
    ]
  },
  "SessionUpdateTimestampHandlerInterface": {
    "extends": [],
    "methods": [
      {
        "name": "validateId",
        "isStatic": false,
        "byRef": false,
        "parameters": [
          "string $id"
        ],
        "returnType": "bool"
      },
      {
        "name": "updateTimestamp",
        "isStatic": false,
        "byRef": false,
        "parameters": [
          "string $id",
          "string $data"
        ],
        "returnType": "bool"
      }
    ]
  },
  "SplObserver": {
    "extends": [],
    "methods": [
      {
        "name": "update",
        "isStatic": false,
        "byRef": false,
        "parameters": [
          "SplSubject $subject"
        ],
        "returnType": "void"
      }
    ]
  },
  "SplSubject": {
    "extends": [],
    "methods": [
      {
        "name": "attach",
        "isStatic": false,
        "byRef": false,
        "parameters": [
          "SplObserver $observer"
        ],
        "returnType": "void"
      },
      {
        "name": "detach",
        "isStatic": false,
        "byRef": false,
        "parameters": [
          "SplObserver $observer"
        ],
        "returnType": "void"
      },
      {
        "name": "notify",
        "isStatic": false,
        "byRef": false,
        "parameters": [],
        "returnType": "void"
      }
    ]
  },
  "Stringable": {
    "extends": [],
    "methods": [
      {
        "name": "__toString",
        "isStatic": false,
        "byRef": false,
        "parameters": [],
        "returnType": "string"
      }
    ]
  },
  "Throwable": {
    "extends": [
      "Stringable"
    ],
    "methods": [
      {
        "name": "getMessage",
        "isStatic": false,
        "byRef": false,
        "parameters": [],
        "returnType": "string"
      },
      {
        "name": "getCode",
        "isStatic": false,
        "byRef": false,
        "parameters": [],
        "returnType": null
      },
      {
        "name": "getFile",
        "isStatic": false,
        "byRef": false,
        "parameters": [],
        "returnType": "string"
      },
      {
        "name": "getLine",
        "isStatic": false,
        "byRef": false,
        "parameters": [],
        "returnType": "int"
      },
      {
        "name": "getTrace",
        "isStatic": false,
        "byRef": false,
        "parameters": [],
        "returnType": "array"
      },
      {
        "name": "getPrevious",
        "isStatic": false,
        "byRef": false,
        "parameters": [],
        "returnType": "?Throwable"
      },
      {
        "name": "getTraceAsString",
        "isStatic": false,
        "byRef": false,
        "parameters": [],
        "returnType": "string"
      },
      {
        "name": "__toString",
        "isStatic": false,
        "byRef": false,
        "parameters": [],
        "returnType": "string"
      }
    ]
  },
  "Traversable": {
    "extends": [],
    "methods": []
  },
  "UnitEnum": {
    "extends": [],
    "methods": [
      {
        "name": "cases",
        "isStatic": true,
        "byRef": false,
        "parameters": [],
        "returnType": "array"
      }
    ]
  }
};

/** Lower-case built-in FQCN index for case-insensitive lookup. */
export const BUILTIN_INTERFACE_NAMES: Map<string, string> = new Map(
  Object.keys(BUILTIN_INTERFACES).map((name) => [name.toLowerCase(), name]),
);
