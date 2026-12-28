// QA fixtures only. Photos remain copyright of their respective authors on Pexels/Unsplash.
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';

const out = path.resolve('qa', 'fixtures');
await mkdir(out, { recursive: true });
const pexels = (id) => `https://images.pexels.com/photos/${id}/pexels-photo-${id}.jpeg?auto=compress&cs=tinysrgb&w=900`;
const unsplash = (id) => `https://images.unsplash.com/${id}?w=900&q=80&auto=format&fit=crop`;
const items = [
  ['salad-unsplash.jpg', unsplash('photo-1546069901-ba9599a7e63c'), ['蔬菜沙拉']],
  ['burger.jpg', pexels(1639557), ['汉堡']],
  ['pizza.jpg', pexels(315755), ['披萨']],
  ['dumplings.jpg', pexels(7287727), ['猪肉白菜饺子']],
  ['beef-noodles.jpg', pexels(7492301), ['红烧牛肉面', '清汤面']],
  ['mapo-tofu.jpg', pexels(34618075), ['麻婆豆腐']],
  ['szechuan-chicken-fried-rice.jpg', pexels(6705486), ['宫保鸡丁', '蛋炒饭']],
  ['hotpot.jpg', pexels(20943937), ['火锅']],
  ['egg-fried-rice-1.jpg', pexels(34439457), ['蛋炒饭']],
  ['egg-fried-rice-2.jpg', pexels(27705294), ['蛋炒饭']],
  ['boba-1.jpg', pexels(35815337), ['珍珠奶茶']],
  ['boba-2.jpg', pexels(5335709), ['珍珠奶茶']],
  ['beef-broccoli.jpg', pexels(31867670), ['清炒西兰花', '小炒黄牛肉']],
  ['asian-stirfry.jpg', pexels(9510904), ['清炒西兰花', '小炒黄牛肉']],
  ['bao-buns.jpg', pexels(20219942), ['猪肉包子']],
  ['latte.jpg', unsplash('photo-1495474472287-4d71bcdd2085'), ['拿铁']],
  ['apple.jpg', unsplash('photo-1560806887-1e4cd0b6cbd6'), ['苹果']],
  ['cat.jpg', unsplash('photo-1514888286974-6c03e2ca1dba'), ['__non_food__']],
];
const manifest = [];
for (const [name, url, expected] of items) {
  try {
    const res = await fetch(url, { headers: { 'User-Agent': 'Mozilla/5.0 fantuan-qa' }, signal: AbortSignal.timeout(30_000) });
    if (!res.ok) { console.log('skip', name, res.status); continue; }
    const buf = Buffer.from(await res.arrayBuffer());
    await writeFile(path.join(out, name), buf);
    manifest.push({ name, expected });
    console.log('saved', name, buf.length);
  } catch (err) {
    console.log('skip', name, err.cause?.code || err.message);
  }
}
await writeFile(path.join(out, 'manifest.json'), JSON.stringify(manifest, null, 2));
