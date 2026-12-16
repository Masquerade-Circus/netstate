import { describe, expect, test } from "bun:test";
import {
  NetworkError,
  NetworkEvent,
  NetworkManager,
  SignalLevel,
  type NetworkListener,
  type NetworkStatus,
} from "netstate/source";

function eventSource() {
  const listeners = new Map<string, () => void>();
  return {
    listeners,
    addEventListener(event: string, listener: () => void) {
      listeners.set(event, listener);
    },
    removeEventListener(event: string, listener: () => void) {
      if (listeners.get(event) === listener) {
        listeners.delete(event);
      }
    },
  };
}

describe("NetState", () => {
  test("rejects unsupported events without affecting a valid subscription", () => {
    const window = new EventTarget();
    const network = new NetworkManager({ runtime: { isNodeJs: false, window, navigator: { onLine: true } } });
    const observed: boolean[] = [];
    const listener: NetworkListener = (status) => observed.push(status.online);
    const invalid = "unsupported" as NetworkEvent;

    network.on(NetworkEvent.ONLINE, listener);
    expect(() => network.on(invalid, listener)).toThrow(NetworkError);
    expect(() => network.off(invalid, listener)).toThrow(NetworkError);
    window.dispatchEvent(new Event("online"));
    expect(observed).toEqual([true]);
    network.destroy();
  });

  test("keeps browser connectivity usable without the Network Information API", () => {
    const navigator = { onLine: false };
    const network = new NetworkManager({ runtime: { isNodeJs: false, window: new EventTarget(), navigator } });

    expect(network.getStatus().online).toBeFalse();
    expect(network.getSignalLevel()).toBe(SignalLevel.None);
    navigator.onLine = true;
    const status = network.getNetworkStatus();
    expect(status.online).toBeTrue();
    expect(status.effectiveType).toBeUndefined();
    expect(status.downlink).toBeUndefined();
    expect(status.rtt).toBeUndefined();
    expect(status.saveData).toBeUndefined();
    expect(network.getSignalLevel()).toBe(SignalLevel.Good);
    network.destroy();
  });

  test("ignores non-finite metrics when estimating the signal", () => {
    const network = new NetworkManager({
      runtime: {
        isNodeJs: false,
        window: new EventTarget(),
        navigator: { onLine: true, connection: { effectiveType: "4g", downlink: Infinity, rtt: NaN } },
      },
    });

    const status = network.getNetworkStatus();
    expect(status.downlink).toBeUndefined();
    expect(status.rtt).toBeUndefined();
    expect(network.getSignalLevel()).toBe(SignalLevel.Fair);
    network.destroy();
  });

  test("reserves isConnectionPoor for None, even when the browser reports online", () => {
    const connection = { effectiveType: "slow-2g" };
    const network = new NetworkManager({
      runtime: { isNodeJs: false, window: new EventTarget(), navigator: { onLine: true, connection } },
    });

    expect(network.getSignalLevel()).toBe(SignalLevel.None);
    expect(network.isConnectionPoor()).toBeTrue();
    connection.effectiveType = "2g";
    expect(network.getSignalLevel()).toBe(SignalLevel.Poor);
    expect(network.isConnectionPoor()).toBeFalse();
    network.destroy();
  });

  test("returns safe defaults in Node mode", () => {
    const network = new NetworkManager({ runtime: { isNodeJs: true, navigator: null, window: null } });

    const status = network.getNetworkStatus();
    expect(status.online).toBeTrue();
    expect(status.effectiveType).toBeUndefined();
    expect(status.downlink).toBeUndefined();
    expect(status.rtt).toBeUndefined();
    expect(status.saveData).toBeUndefined();
    expect(network.getSignalLevel()).toBe(SignalLevel.Good);
    expect(network.isConnectionPoor()).toBeFalse();
    network.destroy();
  });

  test("reports browser transitions and removes platform listeners on destroy", () => {
    const window = eventSource();
    const connection = Object.assign(eventSource(), { effectiveType: "3g", downlink: 1, rtt: 250, saveData: true });
    const navigator = { onLine: false, connection };
    const network = new NetworkManager({ runtime: { isNodeJs: false, window, navigator } });
    const online: NetworkStatus[] = [];
    const offline: NetworkStatus[] = [];
    const changes: NetworkStatus[] = [];
    network.on(NetworkEvent.ONLINE, (status) => online.push(status));
    network.on(NetworkEvent.OFFLINE, (status) => offline.push(status));
    network.on(NetworkEvent.CHANGE, (status) => changes.push(status));

    expect(network.getNetworkStatus().online).toBeFalse();
    expect(network.getSignalLevel()).toBe(SignalLevel.None);
    navigator.onLine = true;
    window.listeners.get("online")?.();
    expect(online.map((status) => status.online)).toEqual([true]);
    expect(network.getSignalLevel()).toBe(SignalLevel.Fair);

    Object.assign(connection, { effectiveType: "4g", downlink: 6, rtt: 70 });
    connection.listeners.get("change")?.();
    expect(changes).toHaveLength(1);
    expect(changes[0]?.effectiveType).toBe("4g");
    expect(changes[0]?.downlink).toBe(6);
    expect(changes[0]?.rtt).toBe(70);
    expect(changes[0]?.saveData).toBeTrue();
    expect(network.getSignalLevel()).toBe(SignalLevel.Excellent);

    navigator.onLine = false;
    window.listeners.get("offline")?.();
    expect(offline.map((status) => status.online)).toEqual([false]);
    expect(network.isConnectionPoor()).toBeTrue();

    network.destroy();
    expect(window.listeners.size).toBe(0);
    expect(connection.listeners.size).toBe(0);
  });

  test("stops notifying listeners removed via off or the disposer from on", () => {
    const window = new EventTarget();
    const network = new NetworkManager({ runtime: { isNodeJs: false, window, navigator: { onLine: true } } });
    const observed: string[] = [];
    const explicit = () => observed.push("off");
    network.on(network.NetworkEvent.ONLINE, explicit);
    const dispose = network.on(NetworkEvent.ONLINE, () => observed.push("disposer"));
    window.dispatchEvent(new Event("online"));
    expect(observed).toContain("off");
    expect(observed).toContain("disposer");

    network.off(NetworkEvent.ONLINE, explicit);
    dispose();
    observed.length = 0;
    network.on(NetworkEvent.ONLINE, () => observed.push("retained"));
    window.dispatchEvent(new Event("online"));
    expect(observed).toEqual(["retained"]);
    network.destroy();
  });
});
