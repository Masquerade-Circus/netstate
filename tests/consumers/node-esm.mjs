import assert from "node:assert/strict";
import { NetworkManager, SignalLevel } from "netstate";

const network = new NetworkManager();
try {
  assert.equal(network.getStatus().online, true);
  assert.equal(network.getSignalLevel(), SignalLevel.Good);
} finally {
  network.destroy();
}
