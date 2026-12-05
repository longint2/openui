---
"@openuidev/lang-core": patch
---

Honor explicit null and undefined values in local evaluation scope, including injected `$value` bindings, instead of falling back to a stored value with the same name.
