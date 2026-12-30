# geekrepo-apps

[简体中文](#简体中文) | [English](#english)

## 简体中文

开源 GeekRepo uApp、应用与组件仓库。每款设备拥有独立的已审核组件源码目录与 `catalog.json`。

### 许可

本仓库现有全部文件与组件采用 GNU Affero General Public License v3.0（`AGPL-3.0-only`）授权，完整条款见根目录 `LICENSE`；各组件 `manifest.json` 的 `license` 字段统一为 `AGPL-3.0-only`，自研源码文件头附 `SPDX-License-Identifier: AGPL-3.0-only`。

### 插件 ID

本仓库作为第三方开发者示例库维护。示例组件使用当前 GitHub Pages 主机域名反写（`geekrepo-lab.github.io` → `io.github.geekrepo-lab`）：

- `Chameleon-Ultra/chameleon-device-info/manifest.json`：`io.github.geekrepo-lab.chameleon-device-info`
- `Chameleon-Ultra/chameleon-air-filter/manifest.json`：`io.github.geekrepo-lab.chameleon-air-filter`（空气滤芯读写）

将示例复制到你自己的站点时，请把 `plugin_id` 替换为你发布域名的反写（例如 `io.github.<your-name>.<app>` 或 `com.mycompany.<app>`）。请使用至少包含一个点的小写反向域名标识符；不要使用官方保留前缀 `eth.`、`geekrepo.` 或 `fixeve.`。无需在服务端注册或审批。

### 每台设备的首款第三方组件

每台设备在 GitHub 上发布的首款第三方 uApp 必须是 `developer` 分类（Development / Debugging）的单页**设备信息**（Device Info）组件。即使官方系统设置页提供类似信息，它仍需作为只读的开发者入门组件，在一页内读取并展示所有可公开读取的设备信息。新设备接入以及任意设备的首款第三方 uApp 都必须遵循此规则。

- Chameleon Ultra 参考实现：`Chameleon-Ultra/chameleon-device-info/`（`io.github.geekrepo-lab.chameleon-device-info`，分类 `developer`）
- PcrGP3 参考实现：`PandaGP3/pcrgp-device-info/`（`io.github.geekrepo-lab.pcrgp-device-info`，分类 `developer`）
- 统一图标：每款设备信息 uApp 必须将 `shared/device-info-icon.svg` 原样复制到自身的 `assets/icon.svg`。
- 帮助提示：每款设备信息 uApp 必须在顶部包含官方样式的黄色「使用帮助」框以及 📜 页头帮助按钮，说明该组件是演示如何读取设备信息的示例应用。

### 「在浏览器中打开」按钮

每款第三方 uApp 必须在右上角 `.eth-page-header-icons` 区域包含一个页头图标按钮（`eth-header-icon-btn eth-header-icon-btn--open-browser`），使用 `↗️` emoji，并提供本地化的 `title`/`aria-label`（`Open in Browser` / `在浏览器中打开` / `在瀏覽器中開啟`）。点击后必须在新窗口或系统浏览器中打开该组件自身的独立 HTTPS 页面（`target="_blank" rel="noopener noreferrer"`）。官方示例使用其 GitHub Pages 地址；自托管开发者使用自己的页面地址。

### 独立页行为

独立页必须通过 GeekRepo 框架运行，不得自行实现连接、协议或语言逻辑：

- 在嵌入的控制端 iframe 中，**在浏览器中打开** 会调用 `EthsThirdParty.standaloneLaunch()` 获取短时框架启动链接，并在新的浏览器标签页中打开该链接；当页面处于独立打开状态（`window.parent === window`）时，该按钮隐藏。
- 独立启动链接携带框架签发的启动凭据。页面加载公开框架引导脚本 `https://lab.geekrepo.com/static/bridge/eths_third_party_standalone.js`，将凭据换取短时运行令牌与账号的**已授权设备 Profile 列表**，并加载官方框架 i18n、Device Hub/Broker、设备 Profile、`eth_standalone_connect` 与 `eth_standalone_lang` 模块。
- 识别设备后，框架会再次校验连接（已授权设备序列号 / 产品权益 / 封禁检查），设备命令遵循框架第三方命令策略。若框架或账号没有该设备的连接权限，则隐藏连接入口或拒绝并关闭连接；没有框架启动凭据而直接打开 GitHub Pages 地址时，页面不加载设备模块、无法连接，顶部连接与语言按钮仍显示但处于置灰禁用状态且不可点击。
- 页头**连接**按钮（`eth-header-icon-btn--connect`）与独立页**语言**下拉（`🌐`）由框架模块提供，而非页面自行实现。页面仅保留自身组件 UI、只读设备信息任务列表与官方样式的**使用帮助**提示（黄色「使用帮助」框 + 📜 图标）。
- 嵌入态下，页头复用官方返回首页行为：左侧 `.eth-page-header-back` 箭头以及可点击的图标/标题（`h2.is-back-home`）发送 `eth-open-page` → `home`；独立打开时隐藏返回入口。
- 页脚不得硬编码版权文本：加载 `https://lab.geekrepo.com/site-config.php?scope=thirdparty`（`window.ETH_SITE`），仅使用 `copyrightEnabled` / `copyrightMobileEnabled` 渲染 `copyright`；第三方页面不得显示或接收站点配置中的任何 ICP/APP/公安备案字段。嵌入态页面从 `EthsThirdParty.state()` 响应中读取壳 `platform`（`android`/`ios` 时应用移动端开关，其他平台与独立浏览器遵循非移动端规则）。当版权关闭或为空时隐藏页脚。

### 设备源码目录

- `Chameleon-Ultra/` — Chameleon Ultra 源码（`catalog.json`、`chameleon-device-info/`、`chameleon-air-filter/`）
- `PandaGP3/` — PcrGP3（PandaGP3）源码（`catalog.json`、`pcrgp-device-info/`）
- `GeekRepo-DevKit/` — GeekRepo-DevKit（ETHS）源码（`catalog.json`）
- `KaGongFang/` — KaGongFang NFC Tool 源码（`catalog.json`）
- `AmiLoop/` — AmiLoop 源码（`catalog.json`）
- `Proxmark3/` — Proxmark3 源码（`catalog.json`）

各 `catalog.json` 列出对应设备的组件；组件 manifest 保留在各自的子目录中。

启用 GitHub Pages 后使用以下地址：

- Chameleon Ultra 组件源码：`https://geekrepo-lab.github.io/geekrepo-apps/Chameleon-Ultra/catalog.json`
- Chameleon Ultra 首款组件（设备信息）：`https://geekrepo-lab.github.io/geekrepo-apps/Chameleon-Ultra/chameleon-device-info/manifest.json`
- Chameleon Ultra 空气滤芯读写：`https://geekrepo-lab.github.io/geekrepo-apps/Chameleon-Ultra/chameleon-air-filter/manifest.json`
- 设备源码根地址（用于后台设置）：`https://geekrepo-lab.github.io/geekrepo-apps/`

[返回顶部](#geekrepo-apps)

## English

Open-source GeekRepo uApps, apps and components. Each device has its own reviewed component source directory and `catalog.json`.

### License

All existing files and components in this repository are licensed under the GNU Affero General Public License v3.0 (`AGPL-3.0-only`). The full terms are in the root `LICENSE`; every component `manifest.json` declares `AGPL-3.0-only`, and self-authored source files carry `SPDX-License-Identifier: AGPL-3.0-only` in their headers.

### Plugin IDs

This repository is maintained as a third-party developer example library. The sample components use the reverse of the current GitHub Pages host (`geekrepo-lab.github.io` → `io.github.geekrepo-lab`):

- `Chameleon-Ultra/chameleon-device-info/manifest.json`: `io.github.geekrepo-lab.chameleon-device-info`
- `Chameleon-Ultra/chameleon-air-filter/manifest.json`: `io.github.geekrepo-lab.chameleon-air-filter` (Air Filter Read & Write)

When copying a sample to your own site, replace `plugin_id` with the reverse of your publishing domain (for example `io.github.<your-name>.<app>` or `com.mycompany.<app>`). Use lowercase reverse-domain identifiers with at least one dot; do not use the official reserved prefixes `eth.`, `geekrepo.`, or `fixeve.`. No server registration or approval is required.

### First third-party component per device

The first third-party uApp published on GitHub for each device must be a single-page **Device Info** component in the `developer` category (Development / Debugging). It reads and displays all publicly readable device information on one page as a read-only developer onboarding component, even when the official system settings page provides similar information. New device integrations and the first third-party uApp for any device must follow this rule.

- Chameleon Ultra reference: `Chameleon-Ultra/chameleon-device-info/` (`io.github.geekrepo-lab.chameleon-device-info`, category `developer`)
- PcrGP3 reference: `PandaGP3/pcrgp-device-info/` (`io.github.geekrepo-lab.pcrgp-device-info`, category `developer`)
- Shared icon: every device info uApp must copy `shared/device-info-icon.svg` to its own `assets/icon.svg` unchanged.
- Help tip: every device info uApp must include the official-style yellow `使用帮助` box at the top plus the 📜 header help button explaining that the component is an example app demonstrating how to read device information.

### Open in Browser button

Every third-party uApp must include a header icon button (`eth-header-icon-btn eth-header-icon-btn--open-browser`) in the top-right `.eth-page-header-icons` area, using the `↗️` emoji and localized `title`/`aria-label` (`Open in Browser` / `在浏览器中打开` / `在瀏覽器中開啟`). Clicking it must open the component's own standalone HTTPS page in a new window/system browser (`target="_blank" rel="noopener noreferrer"`). Official examples use their GitHub Pages URL; self-hosted developers use their own page URL.

### Standalone page behavior

Standalone pages must run through the GeekRepo framework rather than implementing their own connection, protocol or language logic:

- In the embedded controller iframe, **Open in Browser** calls `EthsThirdParty.standaloneLaunch()` to obtain a short-lived framework launch URL and opens that URL in a new browser tab; when the page is standalone (`window.parent === window`) the button is hidden.
- The standalone launch URL carries a framework-issued launch credential. The page loads the public framework bootstrap `https://lab.geekrepo.com/static/bridge/eths_third_party_standalone.js`, exchanges the credential for a short-lived runtime token and the account's **authorized device profile list**, and loads the official framework i18n, Device Hub/Broker, device Profile, `eth_standalone_connect` and `eth_standalone_lang` modules.
- Connection is verified again by the framework after the device is identified (authorized device serial / product entitlement / ban check), and device commands follow the framework third-party command policy. If the framework/account has no connection permission for the device, the connect entry is hidden or the connection is refused and closed; when the GitHub Pages URL is opened directly without a framework launch credential, no device modules are loaded and connection is impossible, while the header connect and language buttons remain visible but greyed out, disabled and not clickable.
- The header **connect** button (`eth-header-icon-btn--connect`) and standalone **language** dropdown (`🌐`) are provided by the framework modules, not by page-specific implementations. The page only keeps its component UI, read-only device-info task list and the official-style **Help** tip (`使用帮助` yellow box + 📜 icon).
- When embedded, the page header reuses the official back-to-home behavior: a left `.eth-page-header-back` arrow plus clickable icon/title (`h2.is-back-home`) sends `eth-open-page` → `home`; the back entry is hidden when opened standalone.
- The footer must not hardcode copyright text: load `https://lab.geekrepo.com/site-config.php?scope=thirdparty` (`window.ETH_SITE`) and render only `copyright` using `copyrightEnabled` / `copyrightMobileEnabled`; third-party pages must not display or receive any ICP/APP/public-security filing fields from the site config. Embedded pages read the shell `platform` from the `EthsThirdParty.state()` response (`android`/`ios` apply the mobile toggle, other platforms and standalone browsers follow the non-mobile rule). Hide the footer when copyright is disabled or empty.

### Device sources

- `Chameleon-Ultra/` — Chameleon Ultra source (`catalog.json`, `chameleon-device-info/`, `chameleon-air-filter/`)
- `PandaGP3/` — PcrGP3 (PandaGP3) source (`catalog.json`, `pcrgp-device-info/`)
- `GeekRepo-DevKit/` — GeekRepo-DevKit (ETHS) source (`catalog.json`)
- `KaGongFang/` — KaGongFang NFC Tool source (`catalog.json`)
- `AmiLoop/` — AmiLoop source (`catalog.json`)
- `Proxmark3/` — Proxmark3 source (`catalog.json`)

Each `catalog.json` lists components for its device; component manifests remain in their own subdirectories.

After GitHub Pages is enabled, use:
- Chameleon Ultra component source: `https://geekrepo-lab.github.io/geekrepo-apps/Chameleon-Ultra/catalog.json`
- Chameleon Ultra first component (device info): `https://geekrepo-lab.github.io/geekrepo-apps/Chameleon-Ultra/chameleon-device-info/manifest.json`
- Chameleon Ultra Air Filter Read & Write: `https://geekrepo-lab.github.io/geekrepo-apps/Chameleon-Ultra/chameleon-air-filter/manifest.json`
- Device source base (for admin settings): `https://geekrepo-lab.github.io/geekrepo-apps/`

[Back to top](#geekrepo-apps)
