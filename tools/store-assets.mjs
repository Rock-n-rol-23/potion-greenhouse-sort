/** Renders store icons and covers from the game's own procedural look. */

import { mkdirSync, writeFileSync } from 'node:fs';
import { chromium } from 'playwright';

const jobs = [
  ['yandex', 'icon-512.png', 512, 512, 'Лунный алембик'],
  ['yandex', 'cover-800x470.png', 800, 470, 'Лунный алембик'],
  ['yandex', 'hero-1560x520.png', 1560, 520, 'Лунный алембик'],
  ['crazygames', 'cover-1920x1080.png', 1920, 1080, 'Moon Alembic'],
  ['crazygames', 'cover-800x1200.png', 800, 1200, 'Moon Alembic'],
  ['crazygames', 'cover-800x800.png', 800, 800, 'Moon Alembic'],
  ['poki', 'thumbnail-628.png', 628, 628, ''],
  ['gamedistribution', 'icon-512.png', 512, 512, 'Moon Alembic'],
  ['gamedistribution', 'cover-512x384.png', 512, 384, 'Moon Alembic'],
  ['vk', 'icon-576.png', 576, 576, 'Лунный алембик'],
  ['vk', 'cover-1200x600.png', 1200, 600, 'Лунный алембик'],
  ['ok', 'icon-576.png', 576, 576, 'Лунный алембик'],
  ['ok', 'cover-1200x600.png', 1200, 600, 'Лунный алембик'],
];

function html(w, h, title) {
  return `<!doctype html><html><body style="margin:0">
  <canvas id="c" width="${w}" height="${h}"></canvas>
  <script>
    const c = document.getElementById('c').getContext('2d');
    const W = ${w}, H = ${h};
    const g = c.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, '#12081F'); g.addColorStop(0.55, '#2A1450'); g.addColorStop(1, '#1A1028');
    c.fillStyle = g; c.fillRect(0, 0, W, H);
    c.fillStyle = '#FFE7B0';
    c.beginPath(); c.arc(W * 0.78, H * 0.22, Math.min(W, H) * 0.08, 0, Math.PI * 2); c.fill();
    c.fillStyle = 'rgba(255,226,160,0.18)';
    c.beginPath(); c.arc(W * 0.78, H * 0.22, Math.min(W, H) * 0.18, 0, Math.PI * 2); c.fill();
    function flask(x, y, s, color) {
      c.save(); c.translate(x, y); c.scale(s, s);
      c.fillStyle = 'rgba(221,243,255,0.92)';
      c.beginPath();
      c.moveTo(-16, -36); c.lineTo(-16, 8);
      c.quadraticCurveTo(-16, 34, 0, 34);
      c.quadraticCurveTo(16, 34, 16, 8);
      c.lineTo(16, -36); c.closePath(); c.fill();
      c.fillStyle = color;
      c.beginPath();
      c.moveTo(-12, 2); c.lineTo(-12, 10);
      c.quadraticCurveTo(0, 28, 12, 10);
      c.lineTo(12, 2); c.closePath(); c.fill();
      c.fillStyle = '#E0A15A'; c.fillRect(-9, -46, 18, 10);
      c.restore();
    }
    const s = Math.min(W, H) / 160;
    flask(W * 0.40, H * 0.64, s, '#F06292');
    flask(W * 0.58, H * 0.64, s, '#8E44D0');
    const title = ${JSON.stringify(title)};
    if (title && W / H > 1.2) {
      c.fillStyle = '#FFF6E4';
      c.font = '800 ' + Math.round(Math.min(W * 0.07, H * 0.09)) + 'px Nunito, sans-serif';
      c.textAlign = 'center';
      c.fillText(title, W / 2, H * 0.18, W * 0.86);
    }
  </script></body></html>`;
}

const browser = await chromium.launch();
for (const [platform, file, w, h, title] of jobs) {
  mkdirSync(`store-assets/${platform}`, { recursive: true });
  const page = await browser.newPage({ viewport: { width: w, height: h } });
  await page.setContent(html(w, h, title));
  await page.locator('#c').screenshot({ path: `store-assets/${platform}/${file}` });
  await page.close();
}
await browser.close();
writeFileSync('store-assets/README.md', 'Черновики иконок и обложек. Перед подачей владелец сверяет размеры с кабинетом площадки и при необходимости перерисовывает обложку.\n');
console.log('store assets written');
