#!/usr/bin/env python3
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent / "backend"))
from app.main import startup_event

if __name__ == "__main__":
    startup_event()
    print("Database initialized and seeded with default portfolio, watchlist, and alert rules.")
