const http = require('http');
const fs = require('fs');
const path = require('path');
const pug = require('pug');
const auth = require('http-auth');

const port = process.env.PORT || 8000;
const logFile = path.join(__dirname, 'data', 'log.json');
const renderIndex = pug.compileFile(path.join(__dirname, 'views', 'index.pug'));

const basic = auth.basic({
  realm: 'Daily Log'
}, (username, password, callback) => {
  callback(username === 'user' && password === 'pass1234');
});

function loadLogs() {
  if (!fs.existsSync(logFile)) return [];
  const raw = fs.readFileSync(logFile, 'utf8');
  return JSON.parse(raw || '[]');
}

function saveLogs(logs) {
  fs.writeFileSync(logFile, JSON.stringify(logs, null, 2));
}

function parseBody(req) {
  return new Promise((resolve) => {
    let data = '';
    req.on('data', (chunk) => {
      data += chunk;
    });
    req.on('end', () => {
      const params = new URLSearchParams(data);
      resolve({
        date: (params.get('date') || '').trim(),
        tag: (params.get('tag') || '').trim(),
        body: (params.get('body') || '').trim()
      });
    });
  });
}

const server = http.createServer(basic.check((req, res) => {
  const url = new URL(req.url, `http://localhost:${port}`);

  if (req.method === 'GET' && url.pathname === '/') {
    const q = (url.searchParams.get('q') || '').trim();
    let logs = loadLogs().slice().reverse();
    if (q) {
      logs = logs.filter((item) => item.body.includes(q) || (item.tag && item.tag.includes(q)));
    }

    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
    res.end(renderIndex({ logs, q, error: '' }));
    return;
  }

  if (req.method === 'POST' && url.pathname === '/add') {
    parseBody(req).then(({ date, tag, body }) => {
      if (!body) {
        const logs = loadLogs().slice().reverse();
        res.writeHead(400, { 'Content-Type': 'text/html; charset=utf-8' });
        res.end(renderIndex({ logs, q: '', error: '本文を入力してください' }));
        return;
      }

      const logs = loadLogs();
      logs.push({
        id: String(Date.now()),
        date: date || new Date().toISOString().slice(0, 10),
        tag,
        body
      });
      saveLogs(logs);

      res.writeHead(302, { Location: '/' });
      res.end();
    });
    return;
  }

  if (req.method === 'POST' && url.pathname.startsWith('/delete/')) {
    const id = url.pathname.replace('/delete/', '');
    const logs = loadLogs().filter((item) => item.id !== id);
    saveLogs(logs);

    res.writeHead(302, { Location: '/' });
    res.end();
    return;
  }

  res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
  res.end('Not Found');
}));

server.listen(port, () =>{
  console.log(`Listening on ${port}`);
});