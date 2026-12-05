---
"@openuidev/lang-core": patch
---

Compare query snapshots without JSON serialization so null, NaN, signed zero and undefined properties remain distinct, while unchanged cyclic and bigint data keep stable snapshots.
