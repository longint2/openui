---
"@openuidev/lang-core": patch
---

Keep statements referenced by state initializers when merging program edits. Garbage collection now follows retained state declarations as well as the root component, preserving their transitive dependencies.
