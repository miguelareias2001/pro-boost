#!/usr/bin/env python3
"""PreToolUse hook: block Write/Edit on .env files."""
import sys
import json

try:
    data = json.load(sys.stdin)
    path = data.get("file_path", "")
    blocked = [".env.local", ".env.production", ".env.example"]
    if any(b in path for b in blocked):
        print(json.dumps({
            "decision": "block",
            "reason": "Edit .env files manually to avoid credential accidents"
        }))
except Exception:
    pass  # parse error = allow (don't block legitimate tool calls)
