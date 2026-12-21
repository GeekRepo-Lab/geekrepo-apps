# geekrepo-apps

Open-source GeekRepo uApps, apps and components. Each device has its own reviewed component source directory and `catalog.json`.

## Plugin IDs

This repository is maintained as a third-party developer example library. The sample components use the reverse of the current GitHub Pages host (`geekrepo-lab.github.io` → `io.github.geekrepo-lab`):

- `Chameleon-Ultra/chameleon-device-info/manifest.json`: `io.github.geekrepo-lab.chameleon-device-info`
- `Chameleon-Ultra/demo-uapp/manifest.json`: `io.github.geekrepo-lab.demo-uapp`
- `Chameleon-Ultra/demo-uapp-2/manifest.json`: `io.github.geekrepo-lab.demo-uapp-2`

When copying a sample to your own site, replace `plugin_id` with the reverse of your publishing domain (for example `io.github.<your-name>.<app>` or `com.mycompany.<app>`). Use lowercase reverse-domain identifiers with at least one dot; do not use the official reserved prefixes `eth.`, `geekrepo.`, or `fixeve.`. No server registration or approval is required.

## First third-party component per device

The first third-party uApp published on GitHub for each device must be a single-page **Device Info** component in the `developer` category (Development / Debugging). It reads and displays all publicly readable device information on one page as a read-only developer onboarding component, even when the official system settings page provides similar information. New device integrations and the first third-party uApp for any device must follow this rule.

- Chameleon Ultra reference: `Chameleon-Ultra/chameleon-device-info/` (`io.github.geekrepo-lab.chameleon-device-info`, category `developer`)
- Shared icon: every device info uApp must copy `shared/device-info-icon.svg` to its own `assets/icon.svg` unchanged.

## Open in Browser button

Every third-party uApp must include a header icon button (`eth-header-icon-btn eth-header-icon-btn--open-browser`) in the top-right `.eth-page-header-icons` area, using the `↗️` emoji and localized `title`/`aria-label` (`Open in Browser` / `在浏览器中打开` / `在瀏覽器中開啟`). Clicking it must open the component's own standalone HTTPS page in a new window/system browser (`target="_blank" rel="noopener noreferrer"`). Official examples use their GitHub Pages URL; self-hosted developers use their own page URL.

## Standalone page behavior

When a third-party uApp is opened directly in a browser (`window.parent === window`), it must adapt its own header controls because the gated official runtime/SDK is unavailable cross-origin:

- Hide the **Open in Browser** button.
- Provide an independent **language** icon button (`🌐`) that opens a dropdown for `简体中文` / `繁體中文` / `English`; the selection applies to the page immediately and persists in standalone mode.
- Provide the **connect** chain-link icon button (`eth-header-icon-btn--connect`) in the top-right header to connect the device directly in the browser (Web Bluetooth / Web Serial when available) and confirm before disconnecting. The Chameleon Ultra reference page implements a self-contained protocol transport in `transport.js`; pages should not reference official `runtime/*` scripts that require a controller session.

## Device sources

- `Chameleon-Ultra/` — Chameleon Ultra source (`catalog.json`, `chameleon-device-info/`, `demo-uapp/`, `demo-uapp-2/`)
- `PandaGP3/` — PandaGP3 source (`catalog.json`)
- `GeekRepo-DevKit/` — GeekRepo-DevKit (ETHS) source (`catalog.json`)
- `KaGongFang/` — KaGongFang NFC Tool source (`catalog.json`)

Each `catalog.json` lists components for its device; component manifests remain in their own subdirectories.

After GitHub Pages is enabled, use:
- Chameleon Ultra component source: `https://geekrepo-lab.github.io/geekrepo-apps/Chameleon-Ultra/catalog.json`
- Chameleon Ultra first component (device info): `https://geekrepo-lab.github.io/geekrepo-apps/Chameleon-Ultra/chameleon-device-info/manifest.json`
- Chameleon Ultra sample component: `https://geekrepo-lab.github.io/geekrepo-apps/Chameleon-Ultra/demo-uapp/manifest.json`
- Device source base (for admin settings): `https://geekrepo-lab.github.io/geekrepo-apps/`
