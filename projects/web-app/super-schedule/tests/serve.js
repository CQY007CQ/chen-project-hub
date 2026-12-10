#!/usr/bin/env node
/**
 * 极简静态服务器，把 src/ 原样托管出来（只用 Node 内置 http 模块）。
 * 用法：node tests/serve.js [端口]      默认 8123
 * 浏览器打开 http://127.0.0.1:8123/ 即可使用；Service Worker 需要 http 协议，file:// 下不注册。
 */
'use strict';

const http = require('http');
const fs = require('fs');
const path = require('path');

const SRC = path.resolve(__dirname, '..', 'src');

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/manifest+json; charset=utf-8',
  '.png': 'image/png',
  '.bcmap': 'application/octet-stream',
  '.wasm': 'application/wasm',
  '.gz': 'application/gzip'
};

function createServer() {
  return http.createServer((req, res) => {
    const url = decodeURIComponent(req.url.split('?')[0]);
    const file = path.join(SRC, url === '/' ? 'index.html' : url);
    if (!file.startsWith(SRC) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) {
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('404 找不到 ' + url);
      return;
    }
    res.writeHead(200, {
      'Content-Type': MIME[path.extname(file)] || 'application/octet-stream',
      'Cache-Control': 'no-store'
    });
    fs.createReadStream(file).pipe(res);
  });
}

function listen(port) {
  const server = createServer();
  return new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(port, '127.0.0.1', () => resolve(server));
  });
}

module.exports = { createServer, listen, SRC };

if (require.main === module) {
  const port = Number(process.argv[2] || process.env.PORT || 8123);
  listen(port).then(() => {
    console.log('课表已托管：http://127.0.0.1:' + port + '/');
    console.log('按 Ctrl+C 停止。');
  }).catch((e) => {
    if (e.code === 'EADDRINUSE') {
      console.error('端口 ' + port + ' 已被占用，换一个：PORT=8124 node tests/serve.js');
    } else {
      console.error('启动失败：' + e.message);
    }
    process.exit(1);
  });
}
