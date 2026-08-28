# AI Image Automation

Windows app that generates reusable transparent PNG elements. V1 does not composite onto laptop/phone banners.

End-user instructions (non-technical, screen-by-screen): [docs/user-guide.md](docs/user-guide.md).

## CLI (development)

```bash
npm install
npm test
npm run generate -- --job ./data/jobs/examples-set-001.json
```

Credentials: `config/secrets.json` (copy from `config/secrets.example.json`). If that file is missing or incomplete, the CLI also reads `.env`. Do not commit secrets.

Generated PNGs: `outputs/{jobId}/{elementId}/element.png`.

## Desktop (Windows)

```bash
npm run desktop
```

Opens Generate, Catalog, and Settings. Dev mode uses `.venv-rembg` for cutout when `resources/rembg` is not present.

## Installer

Users should not install Node or Python. The NSIS installer is per-user (`%LOCALAPPDATA%\ElementGen\`) and ships a rembg sidecar.

```bash
npm run bundle:rembg
npm run dist:win
```

`bundle:rembg` builds a portable CPython + `rembg[cpu]` + `isnet-general-use` tree under `build/rembg`. Do not copy a developer `.venv-rembg` into the installer.

Unsigned builds may show a SmartScreen warning.
