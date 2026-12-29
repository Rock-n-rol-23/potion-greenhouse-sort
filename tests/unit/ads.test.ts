import { describe, expect, it, vi } from 'vitest';
import { AdGate } from '../../src/services/ads';

describe('interstitial gate (MON-03)', () => {
  it('waits until level 6 and 180 seconds of the session', () => {
    vi.spyOn(performance, 'now').mockReturnValue(10_000);
    const gate = new AdGate('local');
    expect(gate.canInterstitial(5, false)).toBe(false);
    expect(gate.canInterstitial(6, false)).toBe(false);
    vi.spyOn(performance, 'now').mockReturnValue(10_000 + 180_000);
    expect(gate.canInterstitial(6, false)).toBe(true);
    expect(gate.canInterstitial(6, true)).toBe(false);
    vi.restoreAllMocks();
  });

  it('keeps a 120 s cooldown, except on Poki where the platform decides', () => {
    let now = 0;
    vi.spyOn(performance, 'now').mockImplementation(() => now);
    const local = new AdGate('local');
    now = 200_000;
    expect(local.canInterstitial(8, false)).toBe(true);
    local.markInterstitial();
    now = 200_000 + 60_000;
    expect(local.canInterstitial(9, false)).toBe(false);
    now = 200_000 + 121_000;
    expect(local.canInterstitial(9, false)).toBe(true);

    now = 0;
    const poki = new AdGate('poki');
    now = 200_000;
    poki.markInterstitial();
    now = 200_000 + 1_000;
    expect(poki.canInterstitial(9, false)).toBe(true);
    vi.restoreAllMocks();
  });

  it('blocks an interstitial for 60 s after a rewarded ad', () => {
    let now = 0;
    vi.spyOn(performance, 'now').mockImplementation(() => now);
    const gate = new AdGate('local');
    now = 200_000;
    gate.markRewarded();
    now = 200_000 + 30_000;
    expect(gate.canInterstitial(10, false)).toBe(false);
    now = 200_000 + 61_000;
    expect(gate.canInterstitial(10, false)).toBe(true);
    vi.restoreAllMocks();
  });
});
