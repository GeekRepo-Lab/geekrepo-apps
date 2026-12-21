# geekrepo-apps

Open-source GeekRepo uApps, apps and components. Each device has its own reviewed component source directory and `catalog.json`.

## Plugin IDs

This repository is maintained as a third-party developer example library. The sample components use the reverse of the current GitHub Pages host (`geekrepo-lab.github.io` → `io.github.geekrepo-lab`):

- `Chameleon-Ultra/demo-uapp/manifest.json`: `io.github.geekrepo-lab.demo-uapp`
- `Chameleon-Ultra/demo-uapp-2/manifest.json`: `io.github.geekrepo-lab.demo-uapp-2`

When copying a sample to your own site, replace `plugin_id` with the reverse of your publishing domain (for example `io.github.<your-name>.<app>` or `com.mycompany.<app>`). Use lowercase reverse-domain identifiers with at least one dot; do not use the official reserved prefixes `eth.`, `geekrepo.`, or `fixeve.`. No server registration or approval is required.

## Device sources

- `Chameleon-Ultra/` — Chameleon Ultra source (`catalog.json`, `demo-uapp/`, `demo-uapp-2/`)
- `PandaGP3/` — PandaGP3 source (`catalog.json`)
- `GeekRepo-DevKit/` — GeekRepo-DevKit (ETHS) source (`catalog.json`)
- `KaGongFang/` — KaGongFang NFC Tool source (`catalog.json`)

Each `catalog.json` lists components for its device; component manifests remain in their own subdirectories.

After GitHub Pages is enabled, use:
- Chameleon Ultra component source: `https://geekrepo-lab.github.io/geekrepo-apps/Chameleon-Ultra/catalog.json`
- Chameleon Ultra single component: `https://geekrepo-lab.github.io/geekrepo-apps/Chameleon-Ultra/demo-uapp/manifest.json`
- Device source base (for admin settings): `https://geekrepo-lab.github.io/geekrepo-apps/`
