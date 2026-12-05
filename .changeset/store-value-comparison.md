---
"@openuidev/lang-core": patch
---

Fix state updates being suppressed for Dates, Maps, Sets, and objects with different undefined-valued keys. Restrict shallow equality to plain objects with matching own keys, and record explicitly set undefined values.
