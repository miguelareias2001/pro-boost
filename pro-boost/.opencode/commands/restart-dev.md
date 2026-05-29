---
description: Restart this repo's dev instance(s)
---

Run the existing project restart helper:

```bash
npm run dev:restart
```

This stops only this repo's running dev instance(s) and starts the app again.

> Note: this helper relies on macOS/Unix tooling (`lsof` and shell commands), so it may not work on Windows.
