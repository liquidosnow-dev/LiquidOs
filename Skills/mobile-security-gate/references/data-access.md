# Data Access & Input Validation Gate

- Enforce `validateSqlRuleS4()` AST lexical checks before executing SQL against read-only Substrate handles.
- Reject chained statements (`;`), mutating opcodes (`DROP`, `DELETE`, `UPDATE`, `INSERT`, `ALTER`, `ATTACH`), and malformed expressions fail-closed.
- Validate canonicalization (`AN-EVC-001` / RFC 8785) against duplicate keys, malformed Unicode surrogates, non-finite numbers, and deeply nested payloads.
