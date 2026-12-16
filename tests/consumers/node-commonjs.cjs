const assert = require("node:assert/strict");
const { NetworkManager, SignalLevel } = require("netstate");

const network = new NetworkManager();
try {
  assert.equal(network.getStatus().online, true);
  assert.equal(network.getSignalLevel(), SignalLevel.Good);
} finally {
  network.destroy();
}
