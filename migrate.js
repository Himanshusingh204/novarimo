const fs = require('fs');
const path = require('path');

const targetDir = 'i:\\Web devlopment\\elegant-ecommerce';
const clientDir = path.join(targetDir, 'client');

if (!fs.existsSync(clientDir)) {
  fs.mkdirSync(clientDir);
}

const itemsToMove = [
  'src',
  'public',
  'index.html',
  'vite.config.js',
  'package.json',
  'package-lock.json',
  'eslint.config.js',
  '.gitignore',
  'node_modules'
];

itemsToMove.forEach(item => {
  const oldPath = path.join(targetDir, item);
  const newPath = path.join(clientDir, item);
  if (fs.existsSync(oldPath)) {
    fs.renameSync(oldPath, newPath);
    console.log(`Moved ${item} to client`);
  }
});
