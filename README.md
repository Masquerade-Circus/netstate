# NetState

NetState helps your app react when a browser goes offline, reconnects, or reports a change in connection quality. It combines connectivity events and available browser metrics so you can update a status indicator or adapt how much data your app loads.

## Quick start: report connectivity changes

```sh
npm install netstate
```

```js
import { NetworkEvent, NetworkManager } from "netstate";

const network = new NetworkManager();
const report = ({ online }) => console.log(online ? "Online" : "Offline");

report(network.getStatus());
network.on(NetworkEvent.ONLINE, report);
network.on(NetworkEvent.OFFLINE, report);

// Call network.destroy() when the consumer is disposed.
```

In a browser, this reports the current connectivity hint and prints a new status when the browser reports going online or offline.

## Choose an entry point

### Node.js: ESM or CommonJS

The package manifest in this repository declares Node.js `>=22.0.0`. For a published version, check its own manifest. The support policy covers only branches in Active LTS or Maintenance LTS, starting with the oldest branch still in LTS that meets the declared minimum. Check the [official Node.js release schedule](https://nodejs.org/en/about/previous-releases#release-schedule) when choosing a version.

The `netstate` entry loads compiled JavaScript and provides TypeScript declarations for both module formats. Use either ESM, as in the quick start, or CommonJS in your application.

```js
const { NetworkManager, SignalLevel } = require("netstate");
const network = new NetworkManager();
console.log(network.getSignalLevel() === SignalLevel.Good); // true in Node.js
network.destroy();
```

By default, Node.js returns `{ online: true }` and `SignalLevel.Good` without subscribing to platform events. These defaults do not check network access.

### Browser: classic scripts

Load ToolRoom first, then NetState. With no CommonJS or AMD loader, the scripts expose `Toolroom` and `NetState` respectively. The NetState UMD bundle also supports CommonJS and AMD, where it resolves `toolroom` through the loader.

```html
<script src="https://unpkg.com/toolroom@1.0.3/dist/index.min.js"></script>
<script src="https://unpkg.com/netstate@1.0.0/dist/index.min.js"></script>
<script>
  const network = new NetState.NetworkManager();
  console.log(network.getStatus().online);
  network.destroy();
</script>
```

### Bun and TypeScript-aware tools

Use `netstate/source` to load the original TypeScript with Bun or a tool that transpiles TypeScript dependencies. Use the compiled `netstate` entry for ordinary Node.js execution.

```ts
import { NetworkManager, type NetworkStatus } from "netstate/source";

const network = new NetworkManager();
const status: NetworkStatus = network.getStatus();
network.destroy();
```

## API

| Member | Behavior |
| --- | --- |
| `new NetworkManager(options?: NetworkManagerOptions)` | Uses the current runtime by default. Pass `{ runtime: { isNodeJs, navigator, window } }` to supply a different environment. Omitted or nullish platform objects fall back to the corresponding globals. |
| `getNetworkStatus(): NetworkStatus` | Returns `online` plus available connection metrics in a browser. Uses `{ online: true }` in Node.js or without a navigator. |
| `getStatus(): NetworkStatus` | Alias for `getNetworkStatus()`. |
| `getSignalLevel(): SignalLevel` | Estimates a level from the reported connectivity and metrics. |
| `isConnectionPoor(): boolean` | Returns `true` only for `SignalLevel.None`. The `Poor` level does not trigger this check. |
| `on(event: NetworkEvent, listener: NetworkListener): () => void` | Subscribes to an event and returns a function that removes the subscription. The listener receives the current status when the event fires. |
| `off(event: NetworkEvent, listener: NetworkListener): void` | Removes that listener from the selected event. |
| `destroy(): void` | Removes platform listeners and clears subscriptions. Call it when the consumer is disposed. |

`NetworkEvent` is available as a named export and as `network.NetworkEvent`. Its values are `ONLINE` (`online`), `OFFLINE` (`offline`), and `CHANGE` (`change`, from the connection object when available). An unsupported event passed to `on` or `off` throws the exported `NetworkError`.

`NetworkListener` has the signature `(status: NetworkStatus) => void`. `NetworkStatus` includes `online: boolean` and the optional fields `effectiveType: string`, `downlink: number` (Mbps), `rtt: number` (ms), and `saveData: boolean`. `NetworkManagerOptions` and `NetworkManagerRuntime` describe the optional runtime override. In a browser without the Network Information API, the status still includes `online`. NetState ignores non-finite numeric metrics.

### How the estimate works

| Condition | `SignalLevel` |
| --- | --- |
| Offline or `slow-2g` | `None` (0) |
| Online without an effective type | `Good` (3) |
| `4g`, downlink above 5 Mbps and RTT below 100 ms | `Excellent` (4) |
| Other `4g` with downlink at least 2 Mbps | `Good` (3) |
| Remaining `4g` | `Fair` (2) |
| `3g` with downlink at least 1 Mbps | `Fair` (2) |
| Other reported types or remaining `3g` | `Poor` (1) |

Browser connectivity is a hint. NetState sends no probes and cannot tell whether a particular host or service is reachable.

## Develop

1. Fork the [source repository on GitHub](https://github.com/Masquerade-Circus/netstate) and clone your fork.
2. Update the source, tests, or docs for your change.
3. From the package root, install dependencies, build, and run the tests:

   ```sh
   npm ci
   bun run build
   bun run test
   ```

4. Open a pull request with the change and describe how you checked it.

## License and origin

NetState is licensed under Apache-2.0. See [LICENSE](LICENSE).

This code was extracted from the Network module (`valyrian.js/network`) from [Valyrian.js](https://github.com/Masquerade-Circus/valyrian.js) so other frameworks and tools can reuse its connectivity events and connection-quality estimates without the framework.
