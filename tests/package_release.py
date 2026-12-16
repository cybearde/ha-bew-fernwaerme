"""Bundle only runtime files and verify release and frontend versions."""
import json
import os
from pathlib import Path
from zipfile import ZipFile, ZIP_DEFLATED

root = Path("custom_components/bew_fernwaerme")
version = json.loads((root / "manifest.json").read_text())["version"]
assert os.environ.get("RELEASE_TAG", "v" + version) == "v" + version
assert f"?v={version}\"" in (root / "__init__.py").read_text()
files = [
    "__init__.py", "api.py", "config_flow.py", "diagnostics.py", "readings.py",
    "sensor.py", "manifest.json", "fernwaerme-card.js", "translations/de.json",
    "translations/en.json", "brand/icon.png",
]
with ZipFile("bew_fernwaerme.zip", "w", ZIP_DEFLATED) as archive:
    for name in files:
        archive.write(root / name)
with ZipFile("bew_fernwaerme.zip") as archive:
    assert archive.testzip() is None
    assert len(archive.namelist()) == len(files)
print(f"Verified v{version} with {len(files)} integration files")
