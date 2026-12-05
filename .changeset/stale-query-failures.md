---
"@openuidev/lang-core": patch
---

Prevent evicted query requests from publishing stale errors or clearing a replacement request's loading state when a statement with the same cache key is recreated.
