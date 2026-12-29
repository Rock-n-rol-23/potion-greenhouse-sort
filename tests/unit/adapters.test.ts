import { afterEach, describe, expect, it, vi } from 'vitest';
import { GameDistributionAdapter } from '../../src/platform/gamedistribution';
import { PokiAdapter } from '../../src/platform/poki';
import { VkAdapter } from '../../src/platform/vk';
import { YandexAdapter } from '../../src/platform/yandex';

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('platform adapters', () => {
  it('reads the Yandex language from the SDK and calls ready plus gameplay marks', async () => {
    const ready = vi.fn();
    const start = vi.fn();
    const stop = vi.fn();
    vi.stubGlobal('window', {
      YaGames: {
        init: async () => ({
          environment: { i18n: { lang: 'ru' } },
          features: { LoadingAPI: { ready }, GameplayAPI: { start, stop } },
          adv: {
            showFullscreenAdv: () => undefined,
            showRewardedVideo: () => undefined,
          },
          getPlayer: async () => ({
            getData: async () => ({}),
            setData: async () => undefined,
          }),
        }),
      },
    });
    vi.stubGlobal('document', { querySelector: () => null, head: { appendChild: () => undefined }, createElement: () => ({}) });
    const adapter = new YandexAdapter();
    await adapter.init();
    expect(adapter.sdkLang).toBe('ru');
    expect(adapter.getLang()).toBe('ru');
    adapter.loadingFinished();
    adapter.gameplayStart();
    adapter.gameplayStop();
    expect(ready).toHaveBeenCalledOnce();
    expect(start).toHaveBeenCalledOnce();
    expect(stop).toHaveBeenCalledOnce();
  });

  it('does not fire Poki gameplay events twice in a row', async () => {
    const gameplayStart = vi.fn();
    const gameplayStop = vi.fn();
    vi.stubGlobal('window', {
      PokiSDK: {
        init: async () => undefined,
        gameLoadingFinished: () => undefined,
        gameplayStart,
        gameplayStop,
        commercialBreak: async () => undefined,
        rewardedBreak: async () => true,
      },
    });
    const adapter = new PokiAdapter();
    await adapter.init();
    adapter.gameplayStart();
    adapter.gameplayStart();
    adapter.gameplayStop();
    adapter.gameplayStop();
    expect(gameplayStart).toHaveBeenCalledOnce();
    expect(gameplayStop).toHaveBeenCalledOnce();
    expect(adapter.gameplayStartsOnInput).toBe(true);
  });

  it('takes the VK language from launch params', async () => {
    vi.stubGlobal('window', {
      vkBridge: {
        send: async (method: string) => {
          if (method === 'VKWebAppGetLaunchParams') return { vk_language: 'ru' };
          return { result: true };
        },
      },
    });
    const adapter = new VkAdapter('vk');
    await adapter.init();
    expect(adapter.getLang()).toBe('ru');
  });

  it('keeps GameDistribution ads off until the owner sets a game id', async () => {
    const adapter = new GameDistributionAdapter();
    await adapter.init();
    expect(await adapter.showInterstitial()).toBe(false);
    expect(await adapter.showRewarded()).toBe(false);
  });
});
