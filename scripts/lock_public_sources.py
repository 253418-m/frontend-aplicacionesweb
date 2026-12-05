"""Actualiza el inventario de las fuentes públicas del frontend."""

from hashlib import sha256
import json
from pathlib import Path


root = Path(__file__).resolve().parents[1]
files = [root / name for name in ("index.qmd", "about.qmd", "_quarto.yml", "styles.css", ".nojekyll")]
for directory in ("posts", "proyectos", "images"):
    files.extend(path for path in (root / directory).rglob("*") if path.is_file()
                 and not any(part.startswith(".") for part in path.relative_to(root).parts))
if any(path.is_symlink() for path in files):
    raise SystemExit("El inventario requiere archivos regulares.")
result = {"contract": "cms-public-sources-v1", "files": {
    file.relative_to(root).as_posix(): sha256(file.read_bytes()).hexdigest() for file in files
}}
(root / "public-sources.lock.json").write_text(json.dumps(result, indent=2, sort_keys=True) + "\n",
                                               encoding="utf-8", newline="\n")
