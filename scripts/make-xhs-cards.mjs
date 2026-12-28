// Build 3:4 Xiaohongshu carousel images for the launch note.
// Usage: node scripts/make-xhs-cards.mjs
import { chromium } from '@playwright/test';
import { mkdir, readFile } from 'node:fs/promises';
import path from 'node:path';
import { catSVG } from '../src/cat.ts';

const out = path.resolve('launch', 'assets');
await mkdir(out, { recursive: true });
const confirmPng = (await readFile('docs/confirm-435-mobile.png')).toString('base64');
const cat = catSVG('happy');
const catThinking = catSVG('thinking');

const baseCss = `
  * { box-sizing: border-box; }
  html, body { margin: 0; padding: 0; }
  body { width: 1080px; height: 1440px; overflow: hidden; font-family: "Microsoft YaHei", "PingFang SC", sans-serif; color: #3A2A22; }
  .page { position: relative; width: 1080px; height: 1440px; overflow: hidden; padding: 70px 78px; }
  .grain { position: absolute; inset: 0; opacity: .55; background-image: radial-gradient(rgba(255,255,255,.55) 1.6px, transparent 1.8px); background-size: 26px 26px; pointer-events: none; }
  .pill { display: inline-flex; align-items: center; gap: 14px; padding: 18px 30px; border-radius: 999px; font-size: 31px; font-weight: 800; letter-spacing: 3px; }
  .brand-dot { width: 18px; height: 18px; border-radius: 50%; background: #F26B3A; box-shadow: 0 0 0 8px rgba(242,107,58,.16); }
  h1 { margin: 0; font-size: 116px; line-height: 1.16; letter-spacing: -5px; font-weight: 900; }
  .accent { color: #D95122; }
  .cat-art { display: block; width: 100%; height: auto; overflow: visible; }
  .tag { display: inline-flex; align-items: center; gap: 14px; padding: 20px 30px; border-radius: 28px; background: rgba(255,253,248,.86); border: 2px solid rgba(58,42,34,.1); font-size: 34px; font-weight: 750; box-shadow: 0 14px 34px rgba(96,60,34,.1); }
  .tag .num { font-family: Georgia, serif; font-size: 44px; color: #D95122; }
`;

const pages = [];

pages.push({
  name: 'xhs-01-cover.png',
  html: `<!doctype html><html><head><meta charset="utf-8"><style>${baseCss}
    body { background: linear-gradient(138deg, #FFEEDF 0%, #FFDCC6 52%, #F6C8A7 100%); }
    .blob { position: absolute; right: -230px; top: -240px; width: 790px; height: 790px; border-radius: 50%; background: rgba(255,249,239,.45); }
    .page { padding: 70px 78px; }
    .kicker { background: rgba(255,253,248,.7); color: #8B4A2C; }
    h1 { margin-top: 96px; font-size: 125px; width: 980px; position: relative; z-index: 2; }
    .sub { position: relative; z-index: 2; margin-top: 38px; max-width: 760px; font-size: 39px; line-height: 1.62; font-weight: 650; color: #754932; }
    .cat-wrap { position: absolute; right: -56px; bottom: -28px; width: 760px; z-index: 1; filter: drop-shadow(0 30px 28px rgba(104,62,30,.13)); }
    .tags { position: absolute; left: 78px; bottom: 116px; display: flex; flex-direction: column; align-items: flex-start; gap: 18px; z-index: 3; }
    .tag { background: rgba(255,253,248,.92); }
    .tag b { color: #D95122; }
    .who { position: absolute; left: 78px; bottom: 50px; font-size: 27px; font-weight: 700; color: #8A5B42; letter-spacing: 2px; z-index: 3; }
  </style></head><body><div class="page">
    <div class="grain"></div><div class="blob"></div>
    <div class="pill kicker"><span class="brand-dot"></span>毛孩子画像馆 · 小实验</div>
    <h1>画猫画久了，<br>做了只<span class="accent">会算账的猫</span></h1>
    <div class="sub">给午饭拍张照，它先猜菜名；<br>你确认份量，它帮你记个大概。</div>
    <div class="cat-wrap">${cat}</div>
    <div class="tags">
      <div class="tag">免费网页工具 · 不用注册</div>
      <div class="tag">照片<b>不上传</b> · 本机识图</div>
    </div>
    <div class="who">饭团卡路里｜FANTUAN CALORIE</div>
  </div></body></html>`,
});

pages.push({
  name: 'xhs-02-confirm.png',
  html: `<!doctype html><html><head><meta charset="utf-8"><style>${baseCss}
    body { background: linear-gradient(156deg, #FFF8EF 0%, #FCE7D6 100%); }
    .blob { position: absolute; left: -240px; top: 530px; width: 820px; height: 820px; border-radius: 50%; background: rgba(111,148,101,.12); }
    .blob2 { position: absolute; right: -250px; top: -290px; width: 700px; height: 700px; border-radius: 50%; background: rgba(242,107,58,.1); }
    h1 { margin-top: 46px; position: relative; z-index: 2; font-size: 84px; width: 960px; }
    .sub { position: relative; z-index: 2; margin-top: 16px; color: #775B46; font-size: 35px; font-weight: 650; }
    .phone { position: absolute; left: 72px; bottom: 42px; width: 440px; border: 14px solid #3A2A22; border-radius: 56px; overflow: hidden; background: #FBF4E8; box-shadow: 0 42px 80px rgba(71,44,27,.28); z-index: 2; }
    .phone img { display: block; width: 100%; height: auto; }
    .note { position: absolute; right: 46px; bottom: 172px; width: 292px; padding: 28px 28px 26px; border-radius: 34px; background: #FFFDF8; box-shadow: 0 22px 50px rgba(76,47,28,.18); transform: rotate(4deg); z-index: 3; font-size: 32px; font-weight: 750; line-height: 1.55; }
    .note .big { display: block; font-family: Georgia, serif; font-size: 76px; color: #D95122; line-height: 1.05; margin-bottom: 10px; }
  </style></head><body><div class="page">
    <div class="grain"></div><div class="blob"></div><div class="blob2"></div>
    <h1>先给候选，<br><span class="accent">份量你说了算</span></h1>
    <div class="sub">认不准就改；混合菜可以再加一道。</div>
    <div class="phone"><img src="data:image/png;base64,${confirmPng}" alt=""></div>
    <div class="note"><span class="big">435</span>大卡<br>一份半番茄炒蛋<br>+ 一碗白米饭</div>
  </div></body></html>`,
});

pages.push({
  name: 'xhs-03-test.png',
  html: `<!doctype html><html><head><meta charset="utf-8"><style>${baseCss}
    body { background: linear-gradient(146deg, #F0F6EA 0%, #E1EED8 58%, #F6E9CF 100%); }
    .ring { position: absolute; right: -190px; top: -160px; width: 610px; height: 610px; border-radius: 50%; border: 52px solid rgba(255,253,248,.45); }
    .ring2 { position: absolute; left: -210px; bottom: -260px; width: 600px; height: 600px; border-radius: 50%; border: 52px solid rgba(111,148,101,.12); }
    .kicker { background: rgba(255,253,248,.7); color: #4F6A45; }
    h1 { position: relative; z-index: 2; margin-top: 82px; font-size: 115px; }
    .big-num { display: inline-block; margin-top: 22px; font-family: Georgia, serif; font-size: 250px; line-height: 1; letter-spacing: -10px; color: #D95122; position: relative; z-index: 2; }
    .big-num small { font-family: "Microsoft YaHei", sans-serif; font-size: 53px; letter-spacing: 0; color: #3A2A22; margin-left: 22px; }
    .sub { position: relative; z-index: 2; margin-top: 12px; max-width: 800px; font-size: 42px; line-height: 1.55; color: #4F5F46; font-weight: 650; }
    .cat-wrap { position: absolute; right: -28px; bottom: 66px; width: 450px; z-index: 2; filter: drop-shadow(0 22px 20px rgba(62,85,48,.14)); }
    .fine { position: absolute; left: 78px; bottom: 82px; width: 560px; font-size: 31px; line-height: 1.6; color: #52634A; font-weight: 650; z-index: 3; }
    .fine b { color: #3A2A22; }
  </style></head><body><div class="page">
    <div class="grain"></div><div class="ring"></div><div class="ring2"></div>
    <div class="pill kicker"><span class="brand-dot"></span>上线前的小样本实测</div>
    <h1>18 张饭菜照，<br>本喵第一眼对了</h1>
    <div class="big-num">13<small>张</small></div>
    <div class="sub">给三个候选的话，15 张能选到对的。<br>混合菜和包子还会认错。</div>
    <div class="fine">不是中餐准确率报告，只是上线前的冒烟测试。<b>所以永远留着“搜菜名”的后路。</b></div>
    <div class="cat-wrap">${catThinking}</div>
  </div></body></html>`,
});

const browser = await chromium.launch({ channel: 'chrome', headless: true });
const page = await browser.newPage({ viewport: { width: 1080, height: 1440 }, deviceScaleFactor: 1 });
for (const p of pages) {
  await page.setContent(p.html, { waitUntil: 'load' });
  await page.screenshot({ path: path.join(out, p.name) });
  console.log('wrote', p.name);
}
await browser.close();
