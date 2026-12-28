import { Application } from 'pixi.js'
const app = new Application()
await app.init({background:'#1F3B4D',autoDensity:true,resolution:Math.min(2,devicePixelRatio),resizeTo:window})
document.body.append(app.canvas)
