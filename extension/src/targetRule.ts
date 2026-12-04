/**
 * targetRule.ts
 * ─────────────
 * When a board choice (the Developer's, or an agent's) holds against the
 * automatic pick. Only a USB port can hold a board: macOS always lists
 * /dev/cu.debug-console and a Bluetooth port, a Windows desktop a legacy COM1
 * and each Bluetooth serial link its own COM port, Linux a real ttyS0 or a
 * Raspberry Pi's ttyAMA0. None of them has a USB vendor ID and none is ever
 * unplugged, so a choice on one of them would hold the target there for good:
 * PortGoneTimer never fires. Pure, so it can be tested on its own.
 */

import type { BoardCandidate } from "./arduinoCli";
import type { Target } from "./boards";

/** A port arduino-cli lists with a USB vendor ID: the only kind that can be a board. */
export function isUsbCandidate(c: Pick<BoardCandidate, "vid"> | null | undefined): boolean {
  return !!c?.vid;
}

/**
 * The target's port is listed now, without a USB vendor ID. A port that is
 * not listed at all is not judged here: PortGoneTimer clears it.
 */
export function onNonUsbPort(target: Target | null | undefined, candidates: BoardCandidate[]): boolean {
  const port = target?.port;
  return !!port && candidates.some((c) => c.port === port && !isUsbCandidate(c));
}

/**
 * A choice holds against the automatic pick while it names a board: it has
 * an FQBN, and its port is a USB port (or none yet, or one briefly gone
 * while the board resets).
 */
export function choiceHolds(target: Target | null | undefined, candidates: BoardCandidate[]): boolean {
  return !!target?.userChosen && !!target.fqbn && !onNonUsbPort(target, candidates);
}

/**
 * A chosen FQBN with no board behind its port (nothing was plugged in when
 * it was chosen, or the port is not a USB port) takes the port of the one USB
 * board plugged in. Returns that port, or null when there is none, or more
 * than one to choose from.
 */
export function portToAttach(target: Target | null | undefined, candidates: BoardCandidate[]): string | null {
  if (!target?.userChosen || !target.fqbn) return null;
  if (target.port && !onNonUsbPort(target, candidates)) return null;
  const ports = new Set(candidates.filter(isUsbCandidate).map((c) => c.port));
  return ports.size === 1 ? [...ports][0] : null;
}
