// AI Tether side of the target rules (server/lib/targetRules.mjs). Run: npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import { decideTargetPost, detectPick } from "../server/lib/targetRules.mjs";

const DEBUG = "/dev/cu.debug-console";
const S3 = "/dev/cu.usbmodem1101";
const C6 = "/dev/cu.usbmodem2101";
const FQBN = "esp32:esp32:XIAO_ESP32C6";
const S3_FQBN = "esp32:esp32:esp32s3";

test("POST /target: a chip fix from an editor always applies", () => {
  assert.deepEqual(
    decideTargetPost({ port: S3, fqbn: FQBN }, "developer", { port: S3, fqbn: S3_FQBN, auto: true, chipFix: true }, true),
    { apply: true, by: "extension" },
  );
});

test("POST /target: an automatic pick does not replace a choice that names a board", () => {
  assert.deepEqual(
    decideTargetPost({ port: S3, fqbn: FQBN }, "developer", { port: C6, fqbn: S3_FQBN, auto: true }, true),
    { apply: false },
  );
  assert.deepEqual(
    decideTargetPost({ port: S3, fqbn: FQBN }, "agent", { port: C6, fqbn: S3_FQBN, auto: true }, true),
    { apply: false },
  );
});

test("POST /target: an automatic pick replaces a choice with no FQBN or on a non-USB port", () => {
  assert.deepEqual(
    decideTargetPost({ port: S3, fqbn: null }, "developer", { port: S3, fqbn: S3_FQBN, auto: true }, true),
    { apply: true, by: "extension" },
  );
  assert.deepEqual(
    decideTargetPost({ port: DEBUG, fqbn: FQBN }, "agent", { port: S3, fqbn: S3_FQBN, auto: true, notABoard: DEBUG }, true),
    { apply: true, by: "extension" },
  );
});

test("POST /target: the chosen FQBN taking the board's port stays the chooser's", () => {
  assert.deepEqual(
    decideTargetPost({ port: DEBUG, fqbn: FQBN }, "developer", { port: S3, fqbn: FQBN, auto: true, notABoard: DEBUG }, true),
    { apply: true, by: "developer" },
  );
  assert.deepEqual(
    decideTargetPost({ port: null, fqbn: FQBN }, "agent", { port: S3, fqbn: FQBN, auto: true }, true),
    { apply: true, by: "agent" },
  );
});

test("POST /target: notABoard counts only from an editor, and only for the target's port", () => {
  assert.deepEqual(
    decideTargetPost({ port: DEBUG, fqbn: FQBN }, "agent", { port: S3, fqbn: S3_FQBN, auto: true, notABoard: DEBUG }, false),
    { apply: false },
  );
  assert.deepEqual(
    decideTargetPost({ port: S3, fqbn: FQBN }, "agent", { port: C6, fqbn: S3_FQBN, auto: true, notABoard: DEBUG }, true),
    { apply: false },
  );
});

test("POST /target: a clear always applies; who set the target", () => {
  assert.deepEqual(decideTargetPost({ port: S3, fqbn: FQBN }, "agent", { port: null, fqbn: null, auto: true }, true), {
    apply: true,
    by: "extension",
  });
  assert.deepEqual(decideTargetPost({ port: null, fqbn: null }, "extension", { port: S3, fqbn: FQBN }, true), {
    apply: true,
    by: "developer",
  });
  assert.deepEqual(decideTargetPost({ port: null, fqbn: null }, "extension", { port: S3, fqbn: FQBN, by: "agent" }, true), {
    apply: true,
    by: "agent",
  });
  assert.deepEqual(decideTargetPost({ port: null, fqbn: null }, "extension", { port: S3, fqbn: FQBN }, false), {
    apply: true,
    by: "agent",
  });
});

const board = (port, fqbn, sure = true) => ({ port, fqbn, sure });

test("detectBoards pick: nothing unless exactly one USB board", () => {
  assert.equal(detectPick({ port: null, fqbn: null }, "extension", [], new Set()), null);
  assert.equal(detectPick({ port: null, fqbn: null }, "extension", [board(S3, S3_FQBN), board(C6, FQBN)], new Set()), null);
});

test("detectBoards pick: a chosen FQBN with no board behind its port takes the board's port", () => {
  assert.deepEqual(detectPick({ port: DEBUG, fqbn: FQBN }, "agent", [board(C6, FQBN)], new Set([DEBUG])), {
    port: C6,
    fqbn: FQBN,
    by: "agent",
  });
  assert.deepEqual(detectPick({ port: null, fqbn: FQBN }, "developer", [board(C6, null, false)], new Set()), {
    port: C6,
    fqbn: FQBN,
    by: "developer",
  });
});

test("detectBoards pick: a target that names no board becomes the board when its FQBN is sure", () => {
  assert.deepEqual(detectPick({ port: null, fqbn: null }, "extension", [board(S3, S3_FQBN)], new Set()), {
    port: S3,
    fqbn: S3_FQBN,
    by: "extension",
  });
  assert.deepEqual(detectPick({ port: DEBUG, fqbn: FQBN }, "extension", [board(S3, S3_FQBN)], new Set([DEBUG])), {
    port: S3,
    fqbn: S3_FQBN,
    by: "extension",
  });
  assert.equal(detectPick({ port: null, fqbn: null }, "extension", [board(S3, S3_FQBN, false)], new Set()), null);
});

test("detectBoards pick: a target on a USB board stays", () => {
  assert.equal(detectPick({ port: S3, fqbn: FQBN }, "extension", [board(C6, FQBN)], new Set([DEBUG])), null);
  assert.equal(detectPick({ port: S3, fqbn: FQBN }, "agent", [board(C6, FQBN)], new Set([DEBUG])), null);
});
