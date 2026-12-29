import { defineConfig, type Plugin } from 'vite';

/** SDK scripts of the platforms. They are added to index.html only in the platform builds. */
const SDK_SCRIPTS: Record<string, string> = {
  poki: 'https://game-cdn.poki.com/scripts/v2/poki-sdk.js',
  yandex: '/sdk.js',
  crazygames: 'https://sdk.crazygames.com/crazygames-sdk-v3.js',
  vk: 'https://unpkg.com/@vkontakte/vk-bridge/dist/browser.min.js',
  ok: 'https://unpkg.com/@vkontakte/vk-bridge/dist/browser.min.js',
};

function platformSdk(src: string | undefined): Plugin {
  return {
    name: 'platform-sdk',
    transformIndexHtml: () =>
      src ? [{ tag: 'script', attrs: { src }, injectTo: 'head-prepend' as const }] : [],
  };
}

export default defineConfig(({ mode }) => ({
  // Relative by default, so the same build works from any folder (platform archives, Pages).
  // The Pages workflow sets BASE_PATH=/potion-greenhouse-sort/.
  base: process.env.BASE_PATH ?? './',
  define: {
    __BUILD_PLATFORM__: JSON.stringify(mode in SDK_SCRIPTS ? mode : ''),
  },
  plugins: [platformSdk(SDK_SCRIPTS[mode])],
  build: {
    target: 'es2022',
    chunkSizeWarningLimit: 1200,
    assetsInlineLimit: 0,
  },
  test: {
    environment: 'node',
  },
}));
