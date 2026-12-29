import { Game } from './app';
import './fonts.css';

const host = document.getElementById('game');
if (!host) throw new Error('Missing #game');
const game = new Game();
void game.start(host);
