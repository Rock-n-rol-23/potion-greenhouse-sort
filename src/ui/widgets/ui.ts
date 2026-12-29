/** Small Pixi widgets: labels, buttons, panels, toggles. */

import { Container, Graphics, Sprite, Text, type TextStyleOptions } from 'pixi.js';
import { UI, toNumber } from '../../view/art/colors';
import { audio } from '../../services/audio';

export const FONT = 'Nunito, system-ui, "Segoe UI", Roboto, Arial, sans-serif';

export function label(
  text: string,
  size: number,
  color: string = UI.text,
  weight: TextStyleOptions['fontWeight'] = '800',
): Text {
  const node = new Text({
    text,
    style: {
      fontFamily: FONT,
      fontSize: size,
      fontWeight: weight,
      fill: color,
      align: 'center',
    },
  });
  node.anchor.set(0.5);
  return node;
}

export function panel(w: number, h: number, radius = 18): Graphics {
  const g = new Graphics();
  g.roundRect(-w / 2, -h / 2, w, h, radius).fill(toNumber(UI.panel));
  g.roundRect(-w / 2, -h / 2, w, h, radius).stroke({ width: 3, color: toNumber(UI.outline) });
  g.roundRect(-w / 2 + 4, -h / 2 + 4, w - 8, 10, 8).fill({ color: 0xffffff, alpha: 0.35 });
  return g;
}

export interface ButtonOpts {
  w?: number;
  h?: number;
  fill?: string;
  textColor?: string;
  size?: number;
}

export class Button extends Container {
  private readonly bg = new Graphics();
  private readonly caption: Text;
  private readonly w: number;
  private readonly h: number;
  private readonly fill: string;

  constructor(text: string, onTap: () => void, opts: ButtonOpts = {}) {
    super();
    this.w = opts.w ?? 220;
    this.h = opts.h ?? 52;
    this.fill = opts.fill ?? UI.primary;
    this.caption = label(text, opts.size ?? 20, opts.textColor ?? UI.text);
    this.addChild(this.bg, this.caption);
    this.redraw(1);
    this.eventMode = 'static';
    this.cursor = 'pointer';
    this.on('pointertap', () => {
      audio.click();
      onTap();
    });
    this.on('pointerdown', () => this.redraw(0.96));
    this.on('pointerup', () => this.redraw(1));
    this.on('pointerupoutside', () => this.redraw(1));
  }

  setText(text: string): void {
    this.caption.text = text;
  }

  private redraw(scale: number): void {
    const w = this.w * scale;
    const h = this.h * scale;
    this.bg.clear();
    this.bg.roundRect(-w / 2, -h / 2 + 3, w, h, 16).fill(toNumber('#1B2430'));
    this.bg.roundRect(-w / 2, -h / 2, w, h, 16).fill(toNumber(this.fill));
    this.bg.roundRect(-w / 2, -h / 2, w, h, 16).stroke({ width: 3, color: toNumber(UI.outline) });
    this.bg.roundRect(-w / 2 + 8, -h / 2 + 5, w - 16, 8, 6).fill({ color: 0xffffff, alpha: 0.28 });
  }
}

export function iconButton(texture: Sprite['texture'], onTap: () => void, size = 48): Container {
  const root = new Container();
  const bg = new Graphics();
  bg.circle(0, 0, size / 2).fill(toNumber(UI.panel));
  bg.circle(0, 0, size / 2).stroke({ width: 3, color: toNumber(UI.outline) });
  const icon = new Sprite(texture);
  icon.anchor.set(0.5);
  icon.width = size * 0.62;
  icon.height = size * 0.62;
  root.addChild(bg, icon);
  root.eventMode = 'static';
  root.cursor = 'pointer';
  root.hitArea = { contains: (x: number, y: number) => x * x + y * y <= (size / 2 + 4) ** 2 };
  root.on('pointertap', () => {
    audio.click();
    onTap();
  });
  return root;
}

export function dimmer(w: number, h: number, onTap?: () => void): Graphics {
  const g = new Graphics();
  g.rect(0, 0, w, h).fill({ color: 0x0b1218, alpha: 0.62 });
  g.eventMode = 'static';
  if (onTap) g.on('pointertap', onTap);
  return g;
}
