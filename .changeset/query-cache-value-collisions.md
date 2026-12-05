---
"@openuidev/lang-core": patch
---

Prevent distinct query arguments or dependencies from sharing cached results when strings resemble special-value markers or objects contain an own `__proto__` key. Preserve cache sharing for equivalent objects with reordered keys.
