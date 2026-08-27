import sys
from pathlib import Path

from rembg import new_session, remove


def main() -> None:
    if len(sys.argv) != 4:
        raise SystemExit("usage: rembg-cutout.py MODEL INPUT OUTPUT")
    model, src, dst = sys.argv[1], Path(sys.argv[2]), Path(sys.argv[3])
    session = new_session(model)
    dst.write_bytes(remove(src.read_bytes(), session=session))


if __name__ == "__main__":
    main()
