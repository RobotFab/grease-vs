/**
 * targetRules.mjs
 * ───────────────
 * Who may change AI Tether's one target (ADR 0008: every editor window and
 * agent share it). A choice, the Developer's or an agent's, wins over an
 * automatic pick (an editor's, or detectBoards'), but only while it names a
 * board. An automatic pick replaces a choice with no FQBN, or one whose port
 * the editor listed without a USB vendor ID (`notABoard`: macOS's
 * debug-console and Bluetooth ports, a desktop's COM1). Those ports are never
 * unplugged, so a choice on one would hold the target there for good. A
 * chosen FQBN keeps its chooser when an automatic pick only gives it the port
 * of the board plugged in. Pure, so the rules can be tested without a server.
 */

/**
 * @param {{ port: string|null, fqbn: string|null }} target  AI Tether's target now
 * @param {"extension"|"developer"|"agent"} targetBy  who set it
 * @param {{ port?: any, fqbn?: any, auto?: any, by?: any, chipFix?: any, notABoard?: any }} body  the POST /target body
 * @param {boolean} fromEditor  the request came from an editor window (x-grease-client: editor)
 * @returns {{ apply: true, by: "extension"|"developer"|"agent" } | { apply: false }}
 */
export function decideTargetPost(target, targetBy, body, fromEditor) {
  const port = body.port ?? null;
  const fqbn = body.fqbn ?? null;
  const clearing = !port && !fqbn;
  // The board on the port is another chip than the target builds for: that always applies.
  if (body.chipFix && fromEditor) return { apply: true, by: "extension" };
  if (body.auto && !clearing && targetBy !== "extension") {
    const portNotABoard = fromEditor && typeof body.notABoard === "string" && body.notABoard === target.port;
    // The chosen FQBN takes the port of the board plugged in: still the chooser's choice.
    if (port && target.fqbn && fqbn === target.fqbn && (!target.port || portNotABoard)) return { apply: true, by: targetBy };
    // A choice that names no board gives way to the automatic pick.
    if (!target.fqbn || portNotABoard) return { apply: true, by: "extension" };
    return { apply: false };
  }
  return { apply: true, by: body.by === "agent" || !fromEditor ? "agent" : body.auto || clearing ? "extension" : "developer" };
}

/**
 * The automatic pick of `detectBoards` (no editor may be open, ADR 0008).
 * With exactly one USB board plugged in: a chosen FQBN with no board behind
 * its port takes that board's port; a target that names no board (no FQBN,
 * or a port with no USB vendor ID) becomes the board, when its FQBN is sure.
 *
 * @param {{ port: string|null, fqbn: string|null }} target  AI Tether's target now
 * @param {"extension"|"developer"|"agent"} targetBy  who set it
 * @param {{ port: string, fqbn: string|null, sure: boolean }[]} usbBoards  the USB boards plugged in now
 * @param {Set<string>} nonUsbPorts  ports listed now without a USB vendor ID
 * @returns {{ port: string, fqbn: string, by: "extension"|"developer"|"agent" } | null}  the new target, or null to keep it
 */
export function detectPick(target, targetBy, usbBoards, nonUsbPorts) {
  if (usbBoards.length !== 1) return null;
  const board = usbBoards[0];
  const onNonUsb = !!target.port && nonUsbPorts.has(target.port);
  if (target.fqbn && targetBy !== "extension" && (!target.port || onNonUsb)) {
    return { port: board.port, fqbn: target.fqbn, by: targetBy };
  }
  if ((!target.fqbn || onNonUsb) && board.sure && board.fqbn) {
    return { port: board.port, fqbn: board.fqbn, by: "extension" };
  }
  return null;
}
