#!/usr/bin/env python3
"""PostToolUse hook: run tsc --noEmit after editing .ts/.tsx files."""
import sys
import json
import subprocess

try:
    data = json.load(sys.stdin)
    path = data.get("file_path", "")
    if not path.endswith((".ts", ".tsx")):
        sys.exit(0)

    result = subprocess.run(
        ["npx", "tsc", "--noEmit", "--pretty"],
        cwd="/Users/miguelareias/Desktop/Projetos/personal-branding-package/pro-boost",
        capture_output=True,
        text=True,
        timeout=30,
    )
    output = (result.stdout + result.stderr).strip()
    if output:
        # Show last 30 lines to avoid flooding
        lines = output.splitlines()
        print("\n[tsc] " + "\n".join(lines[-30:]))
except Exception:
    pass
