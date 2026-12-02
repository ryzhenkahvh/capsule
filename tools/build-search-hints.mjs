// Build compact CLIP text prototypes once, so browsers need only the existing vision model.
import fs from 'node:fs/promises';
import { AutoTokenizer, CLIPTextModelWithProjection, env } from '@huggingface/transformers';
import path from 'node:path';
const MODEL = 'Xenova/clip-vit-base-patch32';
env.cacheDir = path.resolve('.cache/models');
const colors = ['black', 'white', 'gray', 'brown', 'beige', 'blue', 'green', 'red', 'pink', 'purple', 'yellow', 'orange'];
const categories = { all:'outfit', hoodie:'hoodie', dress:'dress', top:'shirt', sweater:'sweater', outerwear:'jacket', trousers:'trousers', shorts:'shorts', skirt:'skirt', jumpsuit:'jumpsuit', swimwear:'swimsuit', loungewear:'loungewear', sportswear:'sportswear', shoes:'shoes', bag:'handbag', jewelry:'jewelry', hat:'hat', accessory:'fashion accessory' };
const groups = [];
for (const [key, noun] of Object.entries(categories)) {
  for (const color of colors) {
    const plural = ['trousers','shorts','shoes'].includes(noun);
    const article = plural ? '' : 'a ';
    groups.push({ key: `${key}:${color}`, texts: [`a photo of ${article}${color} ${noun}`, `a photo of a person wearing ${article}${color} ${noun}`, `a photo of a person wearing ${color} clothing`] });
  }
}
groups.push({ key:'audience:men', texts:['a photo of a man wearing clothing','a photo of a man','a photo of a male model wearing clothing','a photo of a man wearing a hoodie'] });
groups.push({ key:'audience:women', texts:['a photo of a woman wearing clothing','a photo of a woman','a photo of a female model wearing clothing','a photo of a woman wearing a hoodie'] });
const all = groups.flatMap(x => x.texts);
const tokenizer = await AutoTokenizer.from_pretrained(MODEL);
const model = await CLIPTextModelWithProjection.from_pretrained(MODEL, { dtype:'q8' });
const vectors=[];
for (let i=0;i<all.length;i+=16) {
  const out = await model(tokenizer(all.slice(i,i+16), { padding:true, truncation:true }));
  const dim = out.text_embeds.dims[1], data = out.text_embeds.data;
  for (let j=0;j<out.text_embeds.dims[0];j++) {
    const arr=data.subarray(j*dim,(j+1)*dim); let sum=0; for (const n of arr) sum+=n*n;
    const norm=Math.sqrt(sum); vectors.push(Array.from(arr,x=>x/norm));
  }
}
let cursor=0; const prototypes={};
for (const group of groups) {
  const mean = new Float32Array(512);
  for (let i=0;i<group.texts.length;i++) for (let j=0;j<512;j++) mean[j]+=vectors[cursor+i][j]/group.texts.length;
  cursor+=group.texts.length;
  prototypes[group.key]=Array.from(mean,x=>Number(x.toFixed(6)));
}
await fs.writeFile('data/search-hints.json',JSON.stringify({version:1,model:MODEL,dim:512,colors,categories,prototypes}));
console.log(`Built ${Object.keys(prototypes).length} hint prototypes from ${all.length} captions.`);
