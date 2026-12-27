/**
 * Shared cooldown for spatial UI buttons (dock, Regions panel, info card).
 *
 * After a pinch, a hand that drops back down can graze the button directly below in near-field
 * (an accidental poke). Panels that swap in place (dock <-> Regions) make this worse because a
 * new button appears under the finger. Accepting at most one UI press per window prevents those
 * ghost presses; people do not intentionally press two different buttons within 0.8 s.
 */
export class UIPressGuard {
  static windowSec = 0.8
  private static lastAccepted = -100

  /** Returns true (and starts a new window) when the press should be honoured. */
  static accept(): boolean {
    const now = getTime()
    if (now - this.lastAccepted < this.windowSec) return false
    this.lastAccepted = now
    return true
  }

  /** Clears the window (e.g. after a Lens reset). */
  static reset(): void {
    this.lastAccepted = -100
  }
}
