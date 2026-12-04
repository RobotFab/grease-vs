// Editor side of the target rules (src/targetRule.ts, bundled to out/test by npm test). Run: npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import { choiceHolds, isUsbCandidate, onNonUsbPort, portToAttach } from "../out/test/targetRule.mjs";

const usb = (port, fqbn) => ({ port, vid: "0x303A", pid: "0x1001", fqbn });
const nonUsb = (port) => ({ port, vid: null, pid: null });
const DEBUG = "/dev/cu.debug-console";
const BT = "/dev/cu.Bluetooth-Incoming-Port";
const S3 = "/dev/cu.usbmodem1101";
const C6 = "/dev/cu.usbmodem2101";
const FQBN = "esp32:esp32:XIAO_ESP32C6";

test("isUsbCandidate: only a port with a USB vendor ID", () => {
  assert.equal(isUsbCandidate(usb(S3)), true);
  assert.equal(isUsbCandidate(nonUsb(DEBUG)), false);
  assert.equal(isUsbCandidate(null), false);
});

test("onNonUsbPort: listed without a vendor ID; an unlisted port is not judged", () => {
  const listed = [nonUsb(DEBUG), nonUsb(BT), usb(S3)];
  assert.equal(onNonUsbPort({ port: DEBUG, fqbn: FQBN }, listed), true);
  assert.equal(onNonUsbPort({ port: S3, fqbn: FQBN }, listed), false);
  assert.equal(onNonUsbPort({ port: C6, fqbn: FQBN }, listed), false);
  assert.equal(onNonUsbPort({ port: null, fqbn: FQBN }, listed), false);
});

test("choiceHolds: a chosen FQBN on a USB port, no port, or a port gone during a reset", () => {
  const listed = [nonUsb(DEBUG), usb(S3)];
  assert.equal(choiceHolds({ port: S3, fqbn: FQBN, userChosen: true }, listed), true);
  assert.equal(choiceHolds({ port: null, fqbn: FQBN, userChosen: true }, listed), true);
  assert.equal(choiceHolds({ port: C6, fqbn: FQBN, userChosen: true }, listed), true);
});

test("choiceHolds: not on a non-USB port, not without an FQBN, not an automatic pick", () => {
  const listed = [nonUsb(DEBUG), usb(S3)];
  assert.equal(choiceHolds({ port: DEBUG, fqbn: FQBN, userChosen: true }, listed), false);
  assert.equal(choiceHolds({ port: S3, fqbn: null, userChosen: true }, listed), false);
  assert.equal(choiceHolds({ port: S3, fqbn: FQBN, userChosen: false }, listed), false);
});

test("portToAttach: a chosen FQBN with no board behind its port takes the one USB board", () => {
  assert.equal(portToAttach({ port: DEBUG, fqbn: FQBN, userChosen: true }, [nonUsb(DEBUG), usb(S3)]), S3);
  assert.equal(portToAttach({ port: null, fqbn: FQBN, userChosen: true }, [nonUsb(BT), usb(S3)]), S3);
  // Two boards matched on one port count as one port.
  assert.equal(portToAttach({ port: null, fqbn: FQBN, userChosen: true }, [usb(S3, "a:b:c"), usb(S3, "a:b:d")]), S3);
});

test("portToAttach: nothing when the port is a board, there is no choice, or several boards", () => {
  assert.equal(portToAttach({ port: S3, fqbn: FQBN, userChosen: true }, [usb(S3), usb(C6)]), null);
  assert.equal(portToAttach({ port: DEBUG, fqbn: FQBN, userChosen: false }, [nonUsb(DEBUG), usb(S3)]), null);
  assert.equal(portToAttach({ port: DEBUG, fqbn: null, userChosen: true }, [nonUsb(DEBUG), usb(S3)]), null);
  assert.equal(portToAttach({ port: DEBUG, fqbn: FQBN, userChosen: true }, [nonUsb(DEBUG), usb(S3), usb(C6)]), null);
  assert.equal(portToAttach({ port: DEBUG, fqbn: FQBN, userChosen: true }, [nonUsb(DEBUG)]), null);
});
