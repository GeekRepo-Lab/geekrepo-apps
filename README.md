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
- Help tip: every device info uApp must include the official-style yellow `使用帮助` box at the top plus the 📜 header help button explaining that the component is an example app demonstrating how to read device information.

## Open in Browser button

Every third-party uApp must include a header icon button (`eth-header-icon-btn eth-header-icon-btn--open-browser`) in the top-right `.eth-page-header-icons` area, using the `↗️` emoji and localized `title`/`aria-label` (`Open in Browser` / `在浏览器中打开` / `在瀏覽器中開啟`). Clicking it must open the component's own standalone HTTPS page in a new window/system browser (`target="_blank" rel="noopener noreferrer"`). Official examples use their GitHub Pages URL; self-hosted developers use their own page URL.

## Standalone page behavior

Standalone pages must run through the GeekRepo framework rather than implementing their own connection, protocol or language logic:

- In the embedded controller iframe, **Open in Browser** calls `EthsThirdParty.standaloneLaunch()` to obtain a short-lived framework launch URL and opens that URL in a new browser tab; when the page is standalone (`window.parent === window`) the button is hidden.
- The standalone launch URL carries a framework-issued launch credential. The page loads the public framework bootstrap `https://lab.geekrepo.com/static/bridge/eths_third_party_standalone.js`, exchanges the credential for a short-lived runtime token and the account's **authorized device profile list**, and loads the official framework i18n, Device Hub/Broker, device Profile, `eth_standalone_connect` and `eth_standalone_lang` modules.
- Connection is verified again by the framework after the device is identified (authorized device serial / product entitlement / ban check), and device commands follow the framework third-party command policy. If the framework/account has no connection permission for the device, the connect entry is hidden or the connection is refused and closed; opening the GitHub Pages URL directly without a framework launch credential does not load device modules and cannot connect.
- The header **connect** button (`eth-header-icon-btn--connect`) and standalone **language** dropdown (`🌐`) are provided by the framework modules, not by page-specific implementations. The page only keeps its component UI, read-only device-info task list and the official-style **Help** tip (`使用帮助` yellow box + 📜 icon).
- When embedded, the page header reuses the official back-to-home behavior: a left `.eth-page-header-back` arrow plus clickable icon/title (`h2.is-back-home`) sends `eth-open-page` → `home`; the back entry is hidden when opened standalone.
- The footer must not hardcode copyright text: load `https://lab.geekrepo.com/site-config.php?scope=thirdparty` (`window.ETH_SITE`) and render only `copyright` using `copyrightEnabled` / `copyrightMobileEnabled`; third-party pages must not display or receive any ICP/APP/public-security filing fields from the site config. Embedded pages read the shell `platform` from the `EthsThirdParty.state()` response (`android`/`ios` apply the mobile toggle, other platforms and standalone browsers follow the non-mobile rule). Hide the footer when copyright is disabled or empty.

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
