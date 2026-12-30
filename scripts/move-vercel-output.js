const fs = require('fs');
const path = require('path');

const src = path.join(__dirname, '..', 'client2', '.vercel', 'output');
const destRoot = path.join(__dirname, '..', '.vercel');
const dest = path.join(destRoot, 'output');

if (!fs.existsSync(src)) {
  console.error(`Brak katalogu build output: ${src}`);
  process.exit(1);
}

fs.mkdirSync(destRoot, { recursive: true });
fs.rmSync(dest, { recursive: true, force: true });
fs.renameSync(src, dest);
console.log(`Przeniesiono Vercel Build Output do ${dest}`);
