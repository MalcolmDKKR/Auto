'use strict';
/* Генерация PNG-иконок из SVG. Запускается в GitHub Actions при деплое.
   Локально (по желанию): npm i sharp && node tools/make-icons.cjs */
const path=require('path');
const fs=require('fs');
const sharp=require('sharp');
const root=path.join(__dirname,'..');
const icons=path.join(root,'icons');
const jobs=[
['icon.svg','icon-192.png',192],
['icon.svg','icon-512.png',512],
['icon-maskable.svg','icon-maskable-192.png',192],
['icon-maskable.svg','icon-maskable-512.png',512],
['icon-maskable.svg','apple-touch-icon.png',180]
];
(async()=>{
fs.mkdirSync(icons,{recursive:true});
for(const [src,out,size] of jobs){
await sharp(path.join(icons,src)).resize(size,size).png().toFile(path.join(icons,out));
console.log('✓',out,size+'x'+size);
}
console.log('Иконки готовы.');
})().catch(e=>{console.error('Ошибка генерации иконок:',e);process.exit(1);});
