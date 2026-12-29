/**
 * Game flow: screens S1–S12, saves, ads, analytics.
 * Rules live in core; this file decides what the player sees next.
 */

import { Application, Container, Graphics, Sprite, Text } from 'pixi.js';
import balance from './config/balance.json';
import adsCfg from './config/ads.json';
import {
  claimStreak,
  dailyLevel,
  dateKey,
  isDailyDone,
  isDailyUnlocked,
  pendingStreak,
} from './core/daily';
import {
  boosterCost,
  buyBooster,
  completeLevel,
  openChest,
  spendBooster,
} from './core/economy';
import { getLevel, LAST_LEVEL } from './core/levels';
import {
  buyStep,
  canBuyStep,
  FAMILIARS,
  isZoneOpen,
  LETTERS,
  nextStep,
  pendingLetter,
  ZONES,
} from './core/meta';
import { Rng } from './core/rng';
import {
  createSave,
  pickSave,
  readSave,
  writeSave,
  type BoosterId,
  type Lang,
  type SaveData,
} from './core/save';
import { LevelSession } from './core/session';
import { boardColors, isComplete, type LevelDef, type MechanicId } from './core/state';
import { createAdapter, queryFlag, queryLevel } from './platform/detect';
import type { PlatformAdapter } from './platform/adapter';
import { AdGate } from './services/ads';
import { Analytics, consoleSink } from './services/analytics';
import { audio } from './services/audio';
import { getLang, localized, setLang, t } from './ui/i18n';
import { Button, dimmer, iconButton, label, panel } from './ui/widgets/ui';
import { Animator, ease, timings } from './view/animations';
import { logoMark, zoneTexture } from './view/art/backdrop';
import { LabBackdrop } from './view/lab-backdrop';
import { UI, toNumber } from './view/art/colors';
import { familiarTexture } from './view/art/familiars';
import { chestTexture, handTexture, icons } from './view/art/icons';
import { seedTexture } from './view/art/plants';
import { setPaintScale } from './view/art/paint';
import { BoardView } from './view/board-view';
import { ShelfView } from './view/shelf-view';
import { Ambient } from './view/ambient';
import { resolveLanguage, isRussianHost } from './core/language';
import { frameFor, levelLayout, type Frame } from './view/layout';
import { Particles } from './view/particles';

type ScreenId =
  | 'loading'
  | 'home'
  | 'level'
  | 'win'
  | 'stuck'
  | 'greenhouse'
  | 'daily'
  | 'settings'
  | 'pause'
  | 'mechanic'
  | 'letter'
  | 'reward';

interface Play {
  level: LevelDef;
  session: LevelSession;
  daily: boolean;
  started: number;
  doubled: boolean;
}

const MECHANIC_COPY: Record<MechanicId, { title: 'mechHiddenTitle' | 'mechCurtainTitle' | 'mechIceTitle' | 'mechFixedTitle'; body: 'mechHidden' | 'mechCurtain' | 'mechIce' | 'mechFixed' }> = {
  hidden: { title: 'mechHiddenTitle', body: 'mechHidden' },
  curtain: { title: 'mechCurtainTitle', body: 'mechCurtain' },
  ice: { title: 'mechIceTitle', body: 'mechIce' },
  fixed: { title: 'mechFixedTitle', body: 'mechFixed' },
};

export class Game {
  readonly app = new Application();
  private readonly world = new Container();
  private readonly ui = new Container();
  private readonly overlay = new Container();
  private readonly anim = new Animator();
  private particles = new Particles();
  private backdrop = new LabBackdrop();
  private frame: Frame = frameFor(375, 667);
  private adapter!: PlatformAdapter;
  private analytics!: Analytics;
  private ads!: AdGate;
  private save: SaveData = createSave();
  private screen: ScreenId = 'loading';
  private play: Play | null = null;
  private board: BoardView | null = null;
  private greenhouse: ShelfView | null = null;
  private ambient = new Ambient();
  private hand: Sprite | null = null;
  private time = 0;
  private demo = false;
  private debug = false;
  private e2e = false;
  private forcedLevel: number | null = null;
  private storage = {
    getItem: (k: string) => {
      try {
        return localStorage.getItem(k);
      } catch {
        return null;
      }
    },
    setItem: (k: string, v: string) => {
      try {
        localStorage.setItem(k, v);
      } catch {
        // Private mode.
      }
    },
  };

  async start(host: HTMLElement): Promise<void> {
    this.demo = queryFlag('demo');
    this.debug = queryFlag('debug');
    this.e2e = queryFlag('e2e');
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    setPaintScale(dpr);
    await this.app.init({
      preference: 'webgl',
      resizeTo: window,
      resolution: dpr,
      autoDensity: true,
      antialias: true,
      background: UI.skyTop,
      powerPreference: 'high-performance',
    });
    host.appendChild(this.app.canvas);
    this.app.stage.addChild(this.backdrop, this.ambient, this.world, this.ui, this.overlay, this.particles);
    this.world.addChild(this.particles);
    // Particles sit above the board but the overlay (modals) stays on top.
    this.app.stage.addChild(this.overlay);

    this.adapter = createAdapter();
    await this.adapter.init();
    this.ads = new AdGate(this.adapter.id);
    this.analytics = new Analytics(this.debug ? [consoleSink] : [], () => ({
      platform: this.adapter.id,
    }));
    this.analytics.track('session_start');

    const local = readSave(this.storage);
    const cloud = await this.adapter.loadData();
    this.save = pickSave(local, cloud) ?? createSave();
    const forced = queryLevel();
    if (forced) this.save.level = Math.max(this.save.level, forced);
    this.forcedLevel = forced;

    const lang = resolveLanguage({
      saved: this.save.settings.lang,
      sdkLang: this.adapter.sdkLang ?? null,
      browserLocales: [...(navigator.languages ?? []), navigator.language],
      russianContext: this.adapter.id === 'yandex' || this.adapter.id === 'vk' || this.adapter.id === 'ok' || isRussianHost(location.hostname),
    });
    setLang(lang);
    this.adapter.onPlatformPause?.((paused) => this.onHidden(paused));
    audio.setMusic(this.save.settings.music);
    audio.setSound(this.save.settings.sound);
    if (this.adapter.forcedMute) {
      audio.setMusic(false);
      audio.setSound(false);
    }

    this.layout();
    window.addEventListener('resize', () => this.layout());
    document.addEventListener('visibilitychange', () => this.onHidden(document.hidden));
    window.addEventListener('blur', () => this.onHidden(true));
    window.addEventListener('focus', () => this.onHidden(false));
    window.addEventListener('pointerdown', () => audio.unlock(), { once: true });

    this.app.ticker.add((ticker) => this.tick(ticker.deltaMS));
    this.showLoading();
    await this.waitFonts();
    this.adapter.loadingFinished();
    this.boot();
    this.exposeDebug();
  }

  private async waitFonts(): Promise<void> {
    try {
      await document.fonts.load('800 20px Nunito');
      await document.fonts.ready;
    } catch {
      // System fonts are an acceptable fallback.
    }
  }

  private layout(): void {
    this.frame = frameFor(window.innerWidth, window.innerHeight);
    const { scale, x, outerW, outerH } = this.frame;
    this.backdrop.layout(window.innerWidth, window.innerHeight);
    this.ambient.layout(window.innerWidth, window.innerHeight);
    void outerW;
    void outerH;
    for (const layer of [this.world, this.ui, this.overlay, this.particles]) {
      layer.scale.set(scale);
      layer.position.set(x, 0);
    }
    if (this.screen === 'level' && this.play) this.rebuildLevel(false);
    else if (this.screen !== 'loading') this.render();
  }

  private tick(dt: number): void {
    this.time += dt / 1000;
    this.anim.update(dt);
    this.particles.update(dt);
    this.board?.update(dt, this.time);
    this.greenhouse?.update(this.time);
    this.ambient.update(dt / 1000, this.time);
    this.backdrop.update(this.time);
    if (this.hand) this.hand.y = (this.handBaseY ?? 0) + Math.sin(this.time * 4) * 6;
  }

  private handBaseY = 0;

  private onHidden(hidden: boolean): void {
    audio.setPaused(hidden);
    if (hidden) this.adapter.gameplayStop();
    else if (this.screen === 'level') this.adapter.gameplayStart();
  }

  private persist(): void {
    this.save.updatedAt = Date.now();
    writeSave(this.storage, this.save);
    void this.adapter.saveData(this.save);
  }

  private boot(): void {
    if (this.forcedLevel) {
      this.startLevel(getLevel(this.forcedLevel), false);
      return;
    }
    if (this.save.level < balance.homeFromLevel && !this.save.homeSeen) {
      this.startLevel(getLevel(this.save.level), false);
      return;
    }
    this.save.homeSeen = true;
    this.showHome();
  }

  private clearUi(): void {
    this.anim.clear();
    this.ui.removeChildren().forEach((c) => c.destroy({ children: true }));
    this.overlay.removeChildren().forEach((c) => c.destroy({ children: true }));
  }

  private render(): void {
    if (this.screen === 'home') this.showHome();
    else if (this.screen === 'greenhouse') this.showGreenhouse();
    else if (this.screen === 'settings') this.showSettings('home');
    else if (this.screen === 'daily') this.showDaily();
  }

  // --- Screens ------------------------------------------------------------------------------------

  private showLoading(): void {
    this.screen = 'loading';
    this.clearUi();
    const { w, h } = this.frame;
    const logo = new Sprite(logoMark(120));
    logo.anchor.set(0.5);
    logo.position.set(w / 2, h * 0.38);
    const title = label(t('title'), 32, UI.panel);
    title.position.set(w / 2, h * 0.52);
    const sub = label(t('loading'), 16, UI.seed, '700');
    sub.position.set(w / 2, h * 0.58);
    const bar = new Graphics();
    bar.roundRect(w / 2 - 110, h * 0.64, 220, 14, 7).fill({ color: 0x1b2430, alpha: 0.45 });
    bar.roundRect(w / 2 - 108, h * 0.64 + 2, 140, 10, 5).fill(toNumber(UI.primary));
    this.ui.addChild(logo, title, sub, bar);
  }

  private showHome(): void {
    this.screen = 'home';
    this.play = null;
    this.board = null;
    this.world.removeChildren().forEach((c) => {
      if (c !== this.particles) c.destroy({ children: true });
    });
    this.clearUi();
    const { w, h } = this.frame;
    const zone = isZoneOpen(this.save, 1) ? 1 : 0;
    const logo = new Sprite(logoMark(72));
    logo.anchor.set(0.5);
    logo.position.set(w / 2, 42);
    logo.width = 84;
    logo.height = 84;
    const title = label(t('title'), 26, UI.panel);
    title.position.set(w / 2, 104);
    this.ui.addChild(logo, title);
    this.ui.addChild(this.statChip(w / 2 - 70, 140, String(this.save.seeds), true));
    this.ui.addChild(this.statChip(w / 2 + 70, 140, t('streak', { n: this.save.streak }), false));

    const artTop = 164;
    const artBottom = h - 196;
    const artH = Math.max(180, artBottom - artTop);
    const art = new Sprite(zoneTexture(zone, this.save.meta[zone] ?? 0, 340, Math.round(artH)));
    art.anchor.set(0.5);
    art.position.set(w / 2, artTop + artH / 2);
    this.ui.addChild(art);

    const play = new Button(t('play', { n: Math.min(this.save.level, LAST_LEVEL) }), () =>
      this.startLevel(getLevel(this.save.level), false),
    );
    play.position.set(w / 2, h - 168);
    this.ui.addChild(play);

    const row = [
      { text: t('greenhouse'), fn: () => this.showGreenhouse(), fill: UI.secondary },
      { text: t('dailyTitle'), fn: () => this.showDaily(), fill: UI.panel },
    ];
    row.forEach((item, i) => {
      const b = new Button(item.text, item.fn, { w: 160, h: 46, fill: item.fill, size: 16 });
      b.position.set(w / 2 + (i === 0 ? -86 : 86), h - 108);
      this.ui.addChild(b);
    });

    const gear = iconButton(icons.gear(), () => this.showSettings('home'));
    gear.position.set(w - 36, 36);
    this.ui.addChild(gear);

    if (this.adapter.purchasesEnabled && this.demo) {
      const shop = new Button(t('shop'), () => this.showShop(), { w: 120, h: 40, fill: UI.panel, size: 16 });
      shop.position.set(72, 36);
      this.ui.addChild(shop);
    }

    this.maybeStreak();
    const letter = pendingLetter(this.save);
    if (letter) this.showLetter(letter.afterLevel);
    else if (openChestPreview(this.save)) this.showChest();
  }

  private seedChip(x: number, y: number): Container {
    return this.statChip(x, y, String(this.save.seeds), true);
  }

  private statChip(x: number, y: number, text: string, sparks: boolean): Container {
    const root = new Container();
    const bg = new Graphics();
    const width = sparks ? 78 : 118;
    bg.roundRect(-width / 2, -16, width, 32, 16).fill({ color: 0x1a1224, alpha: 0.72 });
    bg.roundRect(-width / 2, -16, width, 32, 16).stroke({ width: 2, color: 0xe0a15a, alpha: 0.8 });
    root.addChild(bg);
    if (sparks) {
      const icon = new Sprite(seedTexture(20));
      icon.anchor.set(0.5);
      icon.position.set(-width / 2 + 18, 0);
      root.addChild(icon);
    }
    const caption = label(text, sparks ? 18 : 14, UI.panel, '800');
    caption.position.set(sparks ? 8 : 0, 0);
    root.addChild(caption);
    root.position.set(x, y);
    return root;
  }

  private showGreenhouse(): void {
    this.screen = 'greenhouse';
    this.clearUi();
    const { w, h } = this.frame;
    const title = label(t('greenhouse'), 28, UI.panel);
    title.position.set(w / 2, 32);
    this.ui.addChild(title, this.seedChip(w / 2, 64));

    ZONES.forEach((zone, i) => {
      const open = isZoneOpen(this.save, i);
      const steps = open ? (this.save.meta[i] ?? 0) : 0;
      const card = new Sprite(zoneTexture(i, steps, 168, 168));
      card.anchor.set(0.5);
      card.position.set(w / 2 + (i === 0 ? -86 : 86), 168);
      card.alpha = open ? 1 : 0.7;
      this.ui.addChild(card);
      const name = label(localized(zone.nameRu, zone.nameEn), 14, UI.panel);
      name.position.set(card.x, 262);
      this.ui.addChild(name);
      const dots = new Graphics();
      for (let s = 0; s < 8; s++) {
        dots.circle(card.x - 28 + s * 8, 280, 2.6).fill(s < steps ? 0xffd45a : 0x5a4638);
      }
      this.ui.addChild(dots);
      if (!open) {
        const lock = label(t('zoneLocked'), 11, UI.seed, '700');
        lock.position.set(card.x, 296);
        this.ui.addChild(lock);
      }
    });

    const next = nextStep(this.save);
    const info = label(
      next
        ? `${localized(next.step.nameRu, next.step.nameEn)} · ${next.step.costSeeds}`
        : t('greenhouseDone'),
      16,
      UI.panel,
    );
    info.position.set(w / 2, 322);
    this.ui.addChild(info);

    if (next) {
      const grow = new Button(
        canBuyStep(this.save) ? t('grow') : t('needSeeds'),
        () => this.grow(),
        { fill: canBuyStep(this.save) ? UI.primary : UI.panelShade },
      );
      grow.position.set(w / 2, 372);
      this.ui.addChild(grow);
    }

    FAMILIARS.forEach((fam, i) => {
      const owned = this.save.familiars.includes(fam.id);
      const pic = new Sprite(familiarTexture(fam.id, 56));
      pic.anchor.set(0.5);
      pic.alpha = owned ? 1 : 0.28;
      pic.position.set(48 + i * 70, 460);
      this.ui.addChild(pic);
      if (owned) {
        pic.eventMode = 'static';
        pic.cursor = 'pointer';
        pic.on('pointertap', () => this.toast(localized(fam.lineRu, fam.lineEn)));
      }
    });

    const back = new Button(t('back'), () => this.showHome(), { w: 160, fill: UI.secondary });
    back.position.set(w / 2, h - 48);
    this.ui.addChild(back);
  }

  private grow(): void {
    const bought = buyStep(this.save);
    if (!bought) return;
    this.analytics.track('meta_step', { step: bought.step.id });
    if (bought.familiar) this.analytics.track('familiar_unlock', { id: bought.familiar.id });
    this.persist();
    audio.bloom();
    this.showGreenhouse();
    if (bought.familiar) {
      this.toast(`${t('familiar')}: ${localized(bought.familiar.nameRu, bought.familiar.nameEn)}`);
    }
  }

  private showDaily(): void {
    this.screen = 'daily';
    this.clearUi();
    const { w, h } = this.frame;
    const card = panel(320, 280);
    card.position.set(w / 2, h / 2 - 20);
    this.ui.addChild(card);
    const title = label(t('dailyTitle'), 26);
    title.position.set(w / 2, h / 2 - 110);
    this.ui.addChild(title);
    const today = dateKey(new Date());
    let body = t('dailyBody', { n: balance.dailySeeds });
    if (!isDailyUnlocked(this.save)) body = t('dailyLocked');
    else if (isDailyDone(this.save, today)) body = t('dailyDone');
    const text = label(body, 16, UI.textSoft, '700');
    text.position.set(w / 2, h / 2 - 40);
    this.ui.addChild(text);
    if (isDailyUnlocked(this.save) && !isDailyDone(this.save, today)) {
      const go = new Button(t('playDaily'), () => this.startLevel(dailyLevel(today), true));
      go.position.set(w / 2, h / 2 + 30);
      this.ui.addChild(go);
    }
    const back = new Button(t('back'), () => this.showHome(), { w: 160, fill: UI.secondary });
    back.position.set(w / 2, h / 2 + 100);
    this.ui.addChild(back);
  }

  private showSettings(from: 'home' | 'pause'): void {
    this.screen = 'settings';
    this.clearUi();
    const { w, h } = this.frame;
    if (from === 'pause') this.overlay.addChild(dimmer(w, h));
    const card = panel(320, 460);
    card.position.set(w / 2, h / 2);
    (from === 'pause' ? this.overlay : this.ui).addChild(card);
    const host = from === 'pause' ? this.overlay : this.ui;
    const title = label(t('settings'), 26);
    title.position.set(w / 2, h / 2 - 170);
    host.addChild(title);

    const rows: { key: 'music' | 'sound' | 'vibration' | 'symbols'; y: number }[] = [
      { key: 'music', y: -110 },
      { key: 'sound', y: -60 },
      { key: 'vibration', y: -10 },
      { key: 'symbols', y: 40 },
    ];
    for (const row of rows) {
      const name = label(t(row.key), 16, UI.text, '700');
      name.anchor.set(0, 0.5);
      name.position.set(w / 2 - 130, h / 2 + row.y);
      const on = this.save.settings[row.key];
      const btn = new Button(on ? t('on') : t('off'), () => this.toggle(row.key, from), {
        w: 84,
        h: 40,
        fill: on ? UI.primary : UI.panelShade,
        size: 16,
      });
      btn.position.set(w / 2 + 90, h / 2 + row.y);
      host.addChild(name, btn);
    }

    const langName = label(t('language'), 16, UI.text, '700');
    langName.anchor.set(0, 0.5);
    langName.position.set(w / 2 - 130, h / 2 + 92);
    host.addChild(langName);
    const pick = (lang: Lang, x: number): void => {
      const btn = new Button(lang === 'ru' ? t('langRu') : t('langEn'), () => {
        this.save.settings.lang = lang;
        setLang(lang);
        this.analytics.track('settings_change', { lang });
        this.persist();
        this.showSettings(from);
      }, { w: 72, h: 40, fill: getLang() === lang ? UI.primary : UI.panelShade, size: 13 });
      btn.position.set(x, h / 2 + 92);
      host.addChild(btn);
    };
    pick('ru', w / 2 + 36);
    pick('en', w / 2 + 114);

    const back = new Button(t('back'), () => (from === 'pause' ? this.showPause() : this.showHome()), {
      w: 160,
      fill: UI.panel,
    });
    back.position.set(w / 2, h / 2 + 170);
    host.addChild(back);
  }

  private toggle(key: 'music' | 'sound' | 'vibration' | 'symbols', from: 'home' | 'pause'): void {
    this.save.settings[key] = !this.save.settings[key];
    if (key === 'music') audio.setMusic(this.save.settings.music);
    if (key === 'sound') audio.setSound(this.save.settings.sound);
    this.analytics.track('settings_change', { [key]: this.save.settings[key] });
    this.persist();
    if (key === 'symbols') this.board?.setSymbols(this.symbolsOn());
    this.showSettings(from);
  }

  private symbolsOn(): boolean {
    if (!this.play) return this.save.settings.symbols;
    const colors = boardColors(this.play.session.board.flasks).length;
    return this.save.settings.symbols || colors >= balance.symbolsFromColors;
  }

  // --- Level --------------------------------------------------------------------------------------

  private startLevel(level: LevelDef, daily: boolean): void {
    this.play = {
      level,
      session: new LevelSession(level),
      daily,
      started: performance.now(),
      doubled: false,
    };
    this.analytics.track('level_start', {
      level: level.id,
      difficulty: level.difficulty,
      daily,
    });
    if (!this.adapter.gameplayStartsOnInput) this.adapter.gameplayStart();
    this.rebuildLevel(true);
    const unseen = level.mechanics.find((m) => !this.save.seenMechanics.includes(m));
    if (unseen) this.showMechanic(unseen);
  }

  private rebuildLevel(fresh: boolean): void {
    if (!this.play) return;
    this.screen = 'level';
    this.clearUi();
    this.particles.clearAll();
    this.world.removeChildren().forEach((c) => {
      if (c !== this.particles) c.destroy({ children: true });
    });
    const layout = levelLayout(this.frame, this.play.session.board.rows);
    this.greenhouse = new ShelfView(this.anim, this.particles);
    const colors = boardColors(this.play.level.flasks);
    const bloomed = new Set(
      this.play.session.board.flasks.filter(isComplete).map((f) => f.layers[0]!),
    );
    this.greenhouse.show(colors, bloomed, layout.greenhouse);
    this.board = new BoardView(this.anim, this.particles, {
      onPourSound: () => audio.pour(),
      onCompleteSound: (combo) => {
        audio.complete(combo);
        this.buzz(10);
      },
      onBloom: (color) => {
        audio.bloom();
        void this.greenhouse?.bloom(color);
      },
    });
    this.board.build(this.play.session.board, layout, this.symbolsOn());
    this.board.onTap = (i) => void this.onFlask(i);
    this.world.addChild(this.greenhouse, this.board);
    this.drawLevelHud(layout);
    if (fresh && this.play.level.id === 1 && !this.play.daily) this.showHand();
  }

  private drawLevelHud(layout: ReturnType<typeof levelLayout>): void {
    if (!this.play) return;
    const { w } = this.frame;
    const title = label(
      this.play.daily ? t('daily') : t('level', { n: this.play.level.id }),
      22,
      UI.panel,
    );
    title.position.set(w / 2, layout.topBar.y + 22);
    this.ui.addChild(title);
    if (this.play.level.difficulty === 'hard' || this.play.level.difficulty === 'superhard') {
      const tag = label(t(this.play.level.difficulty), 13, UI.seed, '700');
      tag.position.set(w / 2, layout.topBar.y + 44);
      this.ui.addChild(tag);
    }
    this.ui.addChild(this.seedChip(64, layout.topBar.y + 28));
    const pause = iconButton(icons.pause(), () => this.showPause());
    pause.position.set(w - 36, layout.topBar.y + 28);
    this.ui.addChild(pause);

    const bar = layout.boosters;
    const items: { id: BoosterId; icon: Sprite['texture']; x: number }[] = [
      { id: 'undo', icon: icons.undo(), x: bar.x + 48 },
      { id: 'hint', icon: icons.hint(), x: w / 2 },
      { id: 'extraFlask', icon: icons.flask(), x: bar.x + bar.w - 48 },
    ];
    for (const item of items) {
      const btn = iconButton(item.icon, () => void this.useBooster(item.id), 56);
      btn.position.set(item.x, bar.y + 32);
      const badge = new Graphics();
      badge.circle(0, 0, 11).fill(toNumber(UI.secondary));
      badge.circle(0, 0, 11).stroke({ width: 2, color: toNumber(UI.outline) });
      badge.position.set(item.x + 18, bar.y + 50);
      const count = label(String(this.save.boosters[item.id]), 13, UI.text);
      count.position.set(badge.x, badge.y);
      this.ui.addChild(btn, badge, count);
    }
  }

  private showHand(): void {
    if (!this.board || !this.play) return;
    const slot = this.board.flasks[0];
    if (!slot) return;
    this.hand = new Sprite(handTexture());
    this.hand.anchor.set(0.2, 0);
    this.hand.position.set(slot.homeX + 18, slot.homeY - 28);
    this.handBaseY = this.hand.y;
    this.ui.addChild(this.hand);
    this.analytics.track('ftue_step', { step: 'hand' });
  }

  private async onFlask(index: number): Promise<void> {
    if (!this.play || !this.board || this.screen !== 'level') return;
    if (this.adapter.gameplayStartsOnInput) this.adapter.gameplayStart();
    if (this.board.animating) {
      this.board.requestTap(index);
      return;
    }
    audio.unlock();
    this.hand?.destroy();
    this.hand = null;
    const before = this.play.session.selected;
    const result = this.play.session.tap(index);
    const view = this.board.flasks[index];
    if (result.type === 'select') {
      if (before !== null) this.board.flasks[before]?.deselect();
      view?.select();
      audio.select();
    } else if (result.type === 'deselect') {
      view?.deselect();
    } else if (result.type === 'switch') {
      this.board.flasks[result.from]?.deselect();
      view?.select();
      audio.select();
    } else if (result.type === 'invalid') {
      view?.shake();
      audio.invalid();
    } else if (result.type === 'pour') {
      if (before !== null) this.board.flasks[before]?.deselect();
      this.board.highlight(null);
      await this.board.playPour(result.outcome, result.combo);
      this.play.session.board.flasks.forEach((f, i) => this.board?.flasks[i]?.sync(f));
      if (result.outcome.win) await this.onWin();
      else if (this.play.session.stuck) this.showStuck();
    }
  }

  private async useBooster(id: BoosterId): Promise<void> {
    if (!this.play || !this.board || this.board.animating || this.screen !== 'level') return;
    if (id === 'undo' && !this.play.session.canUndo) return;
    if (id === 'extraFlask' && !this.play.session.canAddFlask) return;
    if (this.save.boosters[id] <= 0) {
      this.offerBooster(id);
      return;
    }
    if (!spendBooster(this.save, id)) return;
    this.applyBooster(id);
  }

  private applyBooster(id: BoosterId): void {
    if (!this.play || !this.board) return;
    this.play.session.used[id === 'extraFlask' ? 'extraFlask' : id]++;
    this.analytics.track('booster_use', { booster: id, level: this.play.level.id });
    if (id === 'undo') {
      this.play.session.undo();
      this.board.snap(this.play.session.board, levelLayout(this.frame, this.play.session.board.rows), this.symbolsOn());
    } else if (id === 'hint') {
      this.board.highlight(this.play.session.hint());
    } else if (id === 'extraFlask') {
      this.play.session.addFlask();
      this.rebuildLevel(false);
    }
    this.persist();
    this.refreshBoosterCounts();
  }

  private refreshBoosterCounts(): void {
    // Counts are labels; easiest is to redraw the HUD without rebuilding the board.
    if (this.screen === 'level' && this.play) {
      this.ui.removeChildren().forEach((c) => c.destroy({ children: true }));
      this.drawLevelHud(levelLayout(this.frame, this.play.session.board.rows));
    }
  }

  private offerBooster(id: BoosterId): void {
    const { w, h } = this.frame;
    this.overlay.addChild(dimmer(w, h, () => this.overlay.removeChildren()));
    const card = panel(300, 240);
    card.position.set(w / 2, h / 2);
    this.overlay.addChild(card);
    const title = label(t(id === 'undo' ? 'undo' : id === 'hint' ? 'hint' : 'extra'), 22);
    title.position.set(w / 2, h / 2 - 70);
    this.overlay.addChild(title);
    const cost = boosterCost(id);
    const buy = new Button(t('buy', { n: cost }), () => {
      if (!buyBooster(this.save, id)) {
        this.toast(t('needSeeds'));
        return;
      }
      this.overlay.removeChildren().forEach((c) => c.destroy({ children: true }));
      void this.useBooster(id);
    }, { w: 220 });
    buy.position.set(w / 2, h / 2 - 10);
    this.overlay.addChild(buy);
    if (this.ads.canRewardedBooster(id)) {
      this.analytics.track('rewarded_offer', { place: 'booster', booster: id });
      const ad = new Button(t('double').replace('×2', '+1'), () => void this.rewardBooster(id), {
        w: 220,
        fill: UI.secondary,
      });
      ad.position.set(w / 2, h / 2 + 52);
      this.overlay.addChild(ad);
    }
  }

  private async rewardBooster(id: BoosterId): Promise<void> {
    const ok = await this.showRewarded();
    if (!ok) return;
    this.ads.markRewardedBooster(id);
    this.save.boosters[id]++;
    this.analytics.track('rewarded_complete', { place: 'booster', booster: id });
    this.persist();
    this.overlay.removeChildren().forEach((c) => c.destroy({ children: true }));
    void this.useBooster(id);
  }

  private showPause(): void {
    if (!this.play) return;
    this.screen = 'pause';
    this.adapter.gameplayStop();
    const { w, h } = this.frame;
    this.overlay.removeChildren().forEach((c) => c.destroy({ children: true }));
    this.overlay.addChild(dimmer(w, h));
    const card = panel(300, 340);
    card.position.set(w / 2, h / 2);
    this.overlay.addChild(card);
    const title = label(t('pause'), 26);
    title.position.set(w / 2, h / 2 - 120);
    this.overlay.addChild(title);
    const actions: [string, () => void, string][] = [
      [t('resume'), () => this.resumeLevel(), UI.primary],
      [t('restart'), () => this.restartLevel(), UI.secondary],
      [t('settings'), () => this.showSettings('pause'), UI.panel],
      [t('home'), () => this.leaveToHome(), UI.panel],
    ];
    actions.forEach(([text, fn, fill], i) => {
      const b = new Button(text, fn, { w: 220, h: 46, fill, size: 18 });
      b.position.set(w / 2, h / 2 - 60 + i * 56);
      this.overlay.addChild(b);
    });
  }

  private resumeLevel(): void {
    this.screen = 'level';
    this.overlay.removeChildren().forEach((c) => c.destroy({ children: true }));
    this.adapter.gameplayStart();
  }

  private restartLevel(): void {
    if (!this.play) return;
    this.analytics.track('level_restart', { level: this.play.level.id });
    this.play.session.restart();
    this.rebuildLevel(false);
  }

  private leaveToHome(): void {
    this.adapter.gameplayStop();
    this.save.homeSeen = true;
    this.persist();
    this.showHome();
  }

  private showStuck(): void {
    if (!this.play) return;
    this.screen = 'stuck';
    this.adapter.gameplayStop();
    this.analytics.track('level_fail_deadlock', {
      level: this.play.level.id,
      moves: this.play.session.moves,
    });
    const { w, h } = this.frame;
    this.overlay.removeChildren().forEach((c) => c.destroy({ children: true }));
    this.overlay.addChild(dimmer(w, h));
    const card = panel(320, 380);
    card.position.set(w / 2, h / 2);
    this.overlay.addChild(card);
    const title = label(t('noMoves'), 26);
    title.position.set(w / 2, h / 2 - 140);
    const hint = label(t('noMovesHint'), 14, UI.textSoft, '700');
    hint.position.set(w / 2, h / 2 - 104);
    this.overlay.addChild(title, hint);

    const undo = new Button(t('undo'), () => {
      this.overlay.removeChildren().forEach((c) => c.destroy({ children: true }));
      this.screen = 'level';
      void this.useBooster('undo');
    }, { w: 240, h: 46 });
    undo.position.set(w / 2, h / 2 - 56);
    this.overlay.addChild(undo);

    if (this.play.session.canAddFlask) {
      this.analytics.track('rewarded_offer', { place: 'stuck' });
      const ad = new Button(t('rewardedFlask'), () => void this.stuckFlask(), { w: 240, h: 46, fill: UI.secondary, size: 16 });
      ad.position.set(w / 2, h / 2);
      this.overlay.addChild(ad);
    }
    if (this.play.session.canShuffle) {
      const sh = new Button(t('shuffle'), () => this.stuckShuffle(), { w: 240, h: 46, fill: UI.panel, size: 16 });
      sh.position.set(w / 2, h / 2 + 56);
      this.overlay.addChild(sh);
    }
    const again = new Button(t('restart'), () => this.restartLevel(), { w: 240, h: 46, fill: UI.panel });
    again.position.set(w / 2, h / 2 + 112);
    this.overlay.addChild(again);
  }

  private async stuckFlask(): Promise<void> {
    const ok = await this.showRewarded();
    if (!ok || !this.play) return;
    this.ads.markRewarded();
    this.analytics.track('rewarded_complete', { place: 'stuck' });
    this.play.session.addFlask();
    this.screen = 'level';
    this.rebuildLevel(false);
    this.adapter.gameplayStart();
  }

  private stuckShuffle(): void {
    if (!this.play) return;
    const ok = this.play.session.shuffle(new Rng(Date.now() >>> 0));
    if (!ok) {
      this.toast(t('needSeeds'));
      return;
    }
    this.screen = 'level';
    this.rebuildLevel(false);
    this.adapter.gameplayStart();
  }

  private async onWin(): Promise<void> {
    if (!this.play) return;
    this.adapter.gameplayStop();
    audio.win();
    this.buzz(20);
    await this.greenhouse?.victoryWave();
    this.bloomReady = true;
    const duration = Math.round(performance.now() - this.play.started);
    this.analytics.track('level_complete', {
      level: this.play.level.id,
      difficulty: this.play.level.difficulty,
      moves: this.play.session.moves,
      duration_ms: duration,
      boosters_used: this.play.session.boostersUsed,
      daily: this.play.daily,
    });

    if (this.play.daily) {
      const today = dateKey(new Date());
      if (!isDailyDone(this.save, today)) {
        this.save.seeds += balance.dailySeeds;
        this.save.dailyDoneDate = today;
        this.analytics.track('daily_complete', { seeds: balance.dailySeeds });
      }
      this.persist();
      this.showDailyWin();
      return;
    }

    const used = this.play.session.boostersUsed > 0;
    const reward = completeLevel(this.save, this.play.level, used);
    if (this.save.level >= balance.homeFromLevel) this.save.homeSeen = true;
    this.persist();
    this.showWin(reward.total, reward.bonus);
  }

  private showWin(seeds: number, bonus: number): void {
    this.screen = 'win';
    const { w, h } = this.frame;
    this.overlay.removeChildren().forEach((c) => c.destroy({ children: true }));
    this.overlay.addChild(dimmer(w, h));
    const card = panel(320, 340);
    card.position.set(w / 2, h / 2);
    card.scale.set(0.86);
    this.overlay.addChild(card);
    void this.anim.to(card.scale, { x: 1, y: 1 }, timings.winScreen, ease.outBack);
    const title = label(t('winTitle'), 22);
    title.position.set(w / 2, h / 2 - 120);
    const gain = label(t('winSeeds', { n: seeds }), 20, '#8A5A12');
    gain.position.set(w / 2, h / 2 - 78);
    this.overlay.addChild(title, gain);
    if (bonus > 0) {
      const b = label(t('winBonus', { n: bonus }), 14, UI.textSoft, '700');
      b.position.set(w / 2, h / 2 - 52);
      this.overlay.addChild(b);
    }
    const next = nextStep(this.save);
    const progress = label(
      next
        ? canBuyStep(this.save)
          ? t('stepReady')
          : t('toStep', {
              name: localized(next.step.nameRu, next.step.nameEn),
              n: Math.max(0, next.step.costSeeds - this.save.seeds),
            })
        : t('greenhouseDone'),
      14,
      UI.textSoft,
      '700',
    );
    progress.position.set(w / 2, h / 2 - 22);
    this.overlay.addChild(progress);

    const go = new Button(t('next'), () => void this.afterWin(), { w: 240 });
    go.position.set(w / 2, h / 2 + 40);
    this.overlay.addChild(go);
    if (this.play && !this.play.doubled && seeds > 0) {
      this.analytics.track('rewarded_offer', { place: 'win' });
      const dbl = new Button(t('double'), () => void this.doubleWin(seeds), { w: 240, fill: UI.secondary, size: 16 });
      dbl.position.set(w / 2, h / 2 + 100);
      this.overlay.addChild(dbl);
    }
  }

  private async doubleWin(seeds: number): Promise<void> {
    const ok = await this.showRewarded();
    if (!ok || !this.play) return;
    this.play.doubled = true;
    this.save.seeds += seeds;
    this.ads.markRewarded();
    this.analytics.track('rewarded_complete', { place: 'win' });
    this.persist();
    this.showWin(seeds * 2, 0);
  }

  private async afterWin(): Promise<void> {
    if (!this.play) return;
    const finished = this.play.level.id;
    if (this.ads.canInterstitial(finished, this.save.noAds)) {
      const shown = await this.showInterstitial();
      if (shown) {
        this.ads.markInterstitial();
        this.analytics.track('interstitial_shown', { level: finished });
      }
    }
    const chest = openChest(this.save);
    if (chest) {
      this.persist();
      this.pendingAfterChest = true;
      this.showChestReward(chest.seeds, chest.booster);
      return;
    }
    this.continueAfterWin();
  }

  private pendingAfterChest = false;
  bloomReady = false;

  private continueAfterWin(): void {
    const letter = pendingLetter(this.save);
    if (letter) {
      this.showLetter(letter.afterLevel, true);
      return;
    }
    if (this.save.homeSeen && this.save.level >= balance.homeFromLevel && canBuyStep(this.save)) {
      this.showHome();
      return;
    }
    this.startLevel(getLevel(this.save.level), false);
  }

  private showDailyWin(): void {
    this.screen = 'win';
    const { w, h } = this.frame;
    this.overlay.removeChildren().forEach((c) => c.destroy({ children: true }));
    this.overlay.addChild(dimmer(w, h));
    const card = panel(300, 220);
    card.position.set(w / 2, h / 2);
    this.overlay.addChild(card);
    const title = label(t('dailyWin'), 24);
    title.position.set(w / 2, h / 2 - 40);
    const body = label(t('winSeeds', { n: balance.dailySeeds }), 18);
    body.position.set(w / 2, h / 2);
    const back = new Button(t('home'), () => this.showHome(), { w: 200 });
    back.position.set(w / 2, h / 2 + 48);
    this.overlay.addChild(title, body, back);
    if (!this.dailyDoubled) {
      this.analytics.track('rewarded_offer', { place: 'daily' });
      const dbl = new Button(t('double'), () => void this.doubleDaily(), { w: 200, fill: UI.secondary, size: 15 });
      dbl.position.set(w / 2, h / 2 + 100);
      this.overlay.addChild(dbl);
    }
  }

  private dailyDoubled = false;

  private async doubleDaily(): Promise<void> {
    const ok = await this.showRewarded();
    if (!ok || this.dailyDoubled) return;
    this.dailyDoubled = true;
    this.save.seeds += balance.dailySeeds;
    this.ads.markRewarded();
    this.analytics.track('rewarded_complete', { place: 'daily' });
    this.persist();
    this.showDailyWin();
  }

  private showMechanic(id: MechanicId): void {
    this.screen = 'mechanic';
    const copy = MECHANIC_COPY[id];
    const { w, h } = this.frame;
    this.overlay.addChild(dimmer(w, h, () => this.closeMechanic(id)));
    const card = panel(310, 240);
    card.position.set(w / 2, h / 2);
    this.overlay.addChild(card);
    const title = label(t(copy.title), 24);
    title.position.set(w / 2, h / 2 - 60);
    const body = new Text({
      text: t(copy.body),
      style: { fontFamily: 'Nunito, sans-serif', fontSize: 16, fill: UI.text, align: 'center', wordWrap: true, wordWrapWidth: 260 },
    });
    body.anchor.set(0.5);
    body.position.set(w / 2, h / 2);
    const tip = label(t('tapToClose'), 14, UI.textSoft, '700');
    tip.position.set(w / 2, h / 2 + 70);
    this.overlay.addChild(title, body, tip);
    this.analytics.track('ftue_step', { step: id });
  }

  private closeMechanic(id: MechanicId): void {
    if (!this.save.seenMechanics.includes(id)) this.save.seenMechanics.push(id);
    this.persist();
    this.overlay.removeChildren().forEach((c) => c.destroy({ children: true }));
    this.screen = 'level';
  }

  private showLetter(afterLevel: number, thenPlay = false): void {
    const letter = LETTERS.find((l) => l.afterLevel === afterLevel);
    if (!letter) return;
    this.screen = 'letter';
    const { w, h } = this.frame;
    this.overlay.addChild(dimmer(w, h));
    const card = panel(320, 280);
    card.position.set(w / 2, h / 2);
    this.overlay.addChild(card);
    const title = label(t('letterTitle'), 22);
    title.position.set(w / 2, h / 2 - 90);
    const body = new Text({
      text: localized(letter.textRu, letter.textEn),
      style: {
        fontFamily: 'Nunito, sans-serif',
        fontSize: 16,
        fill: UI.text,
        align: 'center',
        wordWrap: true,
        wordWrapWidth: 270,
      },
    });
    body.anchor.set(0.5);
    body.position.set(w / 2, h / 2 - 10);
    const ok = new Button(t('back'), () => {
      if (!this.save.letters.includes(afterLevel)) this.save.letters.push(afterLevel);
      this.analytics.track('letter_open', { afterLevel });
      this.persist();
      this.overlay.removeChildren().forEach((c) => c.destroy({ children: true }));
      if (thenPlay) this.continueAfterWin();
      else this.screen = 'home';
    }, { w: 180 });
    ok.position.set(w / 2, h / 2 + 90);
    this.overlay.addChild(title, body, ok);
  }

  private showChest(): void {
    const chest = openChest(this.save);
    if (!chest) return;
    this.persist();
    this.showChestReward(chest.seeds, chest.booster);
  }

  private showChestReward(seeds: number, booster: BoosterId): void {
    this.screen = 'reward';
    const { w, h } = this.frame;
    this.overlay.removeChildren().forEach((c) => c.destroy({ children: true }));
    this.overlay.addChild(dimmer(w, h));
    const pic = new Sprite(chestTexture(true));
    pic.anchor.set(0.5);
    pic.position.set(w / 2, h / 2 - 70);
    const title = label(t('chestTitle'), 26, UI.panel);
    title.position.set(w / 2, h / 2 + 10);
    const body = label(t('chestBody', { seeds }), 16, UI.seed);
    body.position.set(w / 2, h / 2 + 42);
    const ok = new Button(t('claim'), () => {
      this.overlay.removeChildren().forEach((c) => c.destroy({ children: true }));
      if (this.pendingAfterChest) {
        this.pendingAfterChest = false;
        this.continueAfterWin();
      } else this.screen = 'home';
    }, { w: 180 });
    ok.position.set(w / 2, h / 2 + 88);
    this.overlay.addChild(pic, title, body, ok);
    this.analytics.track('rewarded_offer', { place: 'chest' });
    const extra = new Button(t('chestAd'), () => void this.chestExtra(booster), {
      w: 220,
      h: 42,
      fill: UI.secondary,
      size: 14,
    });
    extra.position.set(w / 2, h / 2 + 136);
    this.overlay.addChild(extra);
  }

  private async chestExtra(booster: BoosterId): Promise<void> {
    const ok = await this.showRewarded();
    if (!ok) return;
    this.save.boosters[booster] += 1;
    this.ads.markRewarded();
    this.analytics.track('rewarded_complete', { place: 'chest' });
    this.persist();
    this.overlay.removeChildren().forEach((c) => c.destroy({ children: true }));
    if (this.pendingAfterChest) {
      this.pendingAfterChest = false;
      this.continueAfterWin();
    } else this.screen = 'home';
  }

  private maybeStreak(): void {
    const today = dateKey(new Date());
    const pending = pendingStreak(this.save, today);
    if (pending === null) return;
    this.screen = 'reward';
    const { w, h } = this.frame;
    this.overlay.addChild(dimmer(w, h));
    const card = panel(300, 220);
    card.position.set(w / 2, h / 2);
    this.overlay.addChild(card);
    const title = label(t('streakTitle'), 24);
    title.position.set(w / 2, h / 2 - 50);
    const body = label(t('streakBody', { n: pending }), 18);
    body.position.set(w / 2, h / 2 - 10);
    const ok = new Button(t('claim'), () => {
      const claimed = claimStreak(this.save, today);
      if (claimed) this.analytics.track('streak_claim', { streak: claimed.streak });
      this.persist();
      this.overlay.removeChildren().forEach((c) => c.destroy({ children: true }));
      this.showHome();
    }, { w: 180 });
    ok.position.set(w / 2, h / 2 + 50);
    this.overlay.addChild(title, body, ok);
  }

  private showShop(): void {
    const { w, h } = this.frame;
    this.overlay.addChild(dimmer(w, h, () => this.overlay.removeChildren()));
    const card = panel(320, 300);
    card.position.set(w / 2, h / 2);
    this.overlay.addChild(card);
    const title = label(t('shop'), 24);
    title.position.set(w / 2, h / 2 - 110);
    this.overlay.addChild(title);
    const pack = new Button(this.save.noAds ? t('shopDone') : t('shopPack'), () => {
      this.save.boosters.undo += 3;
      this.save.boosters.hint += 2;
      this.save.seeds += 10;
      this.persist();
      this.toast(t('shopPack'));
    }, { w: 240, size: 16 });
    pack.position.set(w / 2, h / 2 - 40);
    const noAds = new Button(this.save.noAds ? t('shopDone') : t('shopNoAds'), () => {
      this.save.noAds = true;
      this.persist();
      this.showShop();
    }, { w: 240, h: 46, fill: UI.secondary, size: 15 });
    noAds.position.set(w / 2, h / 2 + 20);
    const close = new Button(t('back'), () => this.overlay.removeChildren(), { w: 160, fill: UI.panel });
    close.position.set(w / 2, h / 2 + 90);
    this.overlay.addChild(pack, noAds, close);
  }

  // --- Ads ----------------------------------------------------------------------------------------

  private async showRewarded(): Promise<boolean> {
    audio.setPaused(true);
    this.adapter.gameplayStop();
    let ok = false;
    if (this.demo) ok = await this.demoAd(true);
    else ok = await this.adapter.showRewarded();
    audio.setPaused(false);
    if (this.screen === 'level' || this.screen === 'stuck') this.adapter.gameplayStart();
    return ok;
  }

  private async showInterstitial(): Promise<boolean> {
    audio.setPaused(true);
    let shown = false;
    if (this.demo) shown = await this.demoAd(false);
    else shown = await this.adapter.showInterstitial();
    audio.setPaused(false);
    return shown;
  }

  private demoAd(rewarded: boolean): Promise<boolean> {
    const { w, h } = this.frame;
    this.overlay.addChild(dimmer(w, h));
    const card = panel(300, 200);
    card.position.set(w / 2, h / 2);
    this.overlay.addChild(card);
    const title = label(t('demoAd'), 24);
    title.position.set(w / 2, h / 2 - 40);
    const wait = label(t('demoAdWait', { n: adsCfg.demoAdSeconds }), 16, UI.textSoft, '700');
    wait.position.set(w / 2, h / 2);
    this.overlay.addChild(title, wait);
    return new Promise((resolve) => {
      let left = adsCfg.demoAdSeconds;
      const timer = window.setInterval(() => {
        left--;
        wait.text = t('demoAdWait', { n: Math.max(0, left) });
        if (left > 0) return;
        window.clearInterval(timer);
        const close = new Button(t('demoClose'), () => {
          this.overlay.removeChildren().forEach((c) => c.destroy({ children: true }));
          resolve(true);
        }, { w: 160 });
        close.position.set(w / 2, h / 2 + 50);
        this.overlay.addChild(close);
        if (!rewarded) {
          // Interstitial can be closed; reward is irrelevant.
        }
      }, 1000);
    });
  }

  private toast(text: string): void {
    const { w, h } = this.frame;
    const node = label(text, 15, UI.panel, '700');
    node.position.set(w / 2, h - 120);
    this.overlay.addChild(node);
    window.setTimeout(() => node.destroy(), 1800);
  }

  private buzz(ms: number): void {
    if (!this.save.settings.vibration) return;
    try {
      navigator.vibrate?.(ms);
    } catch {
      // Not supported.
    }
  }

  private exposeDebug(): void {
    if (!this.debug && !this.e2e && !import.meta.env.DEV) return;
    const api = {
      getState: () => ({
        screen: this.screen,
        lang: getLang(),
        level: this.play?.level.id ?? this.save.level,
        saveLevel: this.save.level,
        seeds: this.save.seeds,
        moves: this.play?.session.moves ?? 0,
        won: this.play?.session.won ?? false,
        bloomReady: this.bloomReady,
        animating: this.board?.animating ?? false,
        flasks: this.play?.session.board.flasks.map((f) => ({
          layers: [...f.layers],
          curtain: f.curtain,
          frozen: f.frozen,
        })),
        selected: this.play?.session.selected ?? null,
        scrollWidth: document.documentElement.scrollWidth,
        clientWidth: document.documentElement.clientWidth,
      }),
      tapFlask: (i: number) => this.onFlask(i),
      solve: async () => {
        if (!this.play) return false;
        for (let n = 0; n < 80 && !this.play.session.won; n++) {
          while (this.board?.animating) await wait(40);
          const move = this.play.session.hint();
          if (!move) return false;
          await this.onFlask(move.from);
          await this.onFlask(move.to);
        }
        while (this.board?.animating) await wait(40);
        return this.play.session.won;
      },
      exportAnalytics: () => this.analytics.export(),
    };
    (window as unknown as { __pgs: typeof api; __pgsExportAnalytics: () => unknown }).__pgs = api;
    (window as unknown as { __pgsExportAnalytics: () => unknown }).__pgsExportAnalytics = () =>
      this.analytics.export();
  }
}

function wait(ms: number): Promise<void> {
  return new Promise((resolve) => window.setTimeout(resolve, ms));
}

function openChestPreview(save: SaveData): boolean {
  const next = save.chestLevel + balance.chestEveryLevels;
  return next <= save.level - 1;
}

