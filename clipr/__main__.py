"""Allow `python -m clipr URL` (works even if the `clipr` script isn't on PATH)."""
import sys

from clipr.cli import main

if __name__ == "__main__":
    sys.exit(main())
