const http = require('http');
const crypto = require('crypto');
const { performance } = require('perf_hooks');

const PORT = 3000;

const html = `
<!DOCTYPE html>
<html lang="ru">
<head>
    <meta charset="UTF-8">
    <title>Crypto Hash Analyzer</title>
    <style>
        :root { --bg: #0f172a; --panel: #1e293b; --accent: #38bdf8; --text: #f1f5f9; }
        body { font-family: 'Segoe UI', sans-serif; background: var(--bg); color: var(--text); display: flex; justify: center; padding: 40px; }
        .container { max-width: 800px; margin: auto; background: var(--panel); padding: 30px; border-radius: 12px; box-shadow: 0 10px 15px rgba(0,0,0,0.3); border: 1px solid #334155; }
        h2 { color: var(--accent); text-align: center; margin-bottom: 25px; text-transform: uppercase; letter-spacing: 2px; }
        label { display: block; margin-top: 15px; color: #94a3b8; font-size: 0.9em; }
        select, textarea, button { width: 100%; padding: 12px; margin-top: 8px; border-radius: 6px; border: 1px solid #475569; background: #0f172a; color: white; box-sizing: border-box; }
        textarea { font-family: 'Consolas', monospace; resize: none; }
        button { background: var(--accent); color: var(--bg); border: none; cursor: pointer; font-weight: bold; transition: 0.3s; margin-top: 20px; }
        button:hover { filter: brightness(1.1); box-shadow: 0 0 15px rgba(56, 189, 248, 0.4); }
        .result-box { margin-top: 20px; padding: 15px; background: #020617; border-left: 4px solid var(--accent); font-family: monospace; word-break: break-all; }
        .stats { margin-top: 25px; padding: 15px; border: 1px dashed var(--accent); border-radius: 8px; font-size: 0.9em; text-align: center; }
    </style>
</head>
<body>
    <div class="container">
        <h2>Hash Lab #11</h2>
        
        <label>Алгоритм хеширования:</label>
        <select id="algo">
            <option value="md5">MD5 (128 bit)</option>
            <option value="sha1">SHA-1 (160 bit)</option>
            <option value="sha256">SHA-256 (256 bit)</option>
            <option value="sha512">SHA-512 (512 bit)</option>
        </select>

        <label>Входное сообщение (M):</label>
        <textarea id="message" rows="4" placeholder="Введите текст для хеширования..."></textarea>

        <button onclick="getHash()">ВЫЧИСЛИТЬ ДАЙДЖЕСТ</button>

        <div id="resultBox" class="result-box" style="display:none">
            <strong>Хеш-код (hex):</strong><br>
            <span id="hashResult"></span>
        </div>

        <div class="stats">
            <p>Тест производительности (100 000 итераций):</p>
            <button onclick="runBenchmark()" style="background:#10b981; margin-top:5px">ЗАПУСТИТЬ ТЕСТ СКОРОСТИ</button>
            <p id="benchResult" style="margin-top:10px; font-weight:bold"></p>
        </div>
    </div>

    <script>
        async function getHash() {
            const algo = document.getElementById('algo').value;
            const text = document.getElementById('message').value;
            if(!text) return;

            const res = await fetch('/api/hash', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ algo, text })
            });
            const data = await res.json();
            document.getElementById('resultBox').style.display = 'block';
            document.getElementById('hashResult').innerText = data.hash;
        }

        async function runBenchmark() {
            const algo = document.getElementById('algo').value;
            const benchBtn = event.target;
            benchBtn.innerText = "ВЫПОЛНЕНИЕ...";
            benchBtn.disabled = true;

            const res = await fetch('/api/benchmark?algo=' + algo);
            const data = await res.json();
            
            document.getElementById('benchResult').innerText = 
                \`Завершено за \${data.time} мс | Скорость: \${data.opsPerSec} оп/сек\`;
            
            benchBtn.innerText = "ЗАПУСТИТЬ ТЕСТ СКОРОСТИ";
            benchBtn.disabled = false;
        }
    </script>
</body>
</html>
`;

const server = http.createServer((req, res) => {
    if (req.method === 'GET' && req.url === '/') {
        res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
        res.end(html);
    } 

    else if (req.method === 'POST' && req.url === '/api/hash') {
        let body = '';
        req.on('data', chunk => body += chunk);
        req.on('end', () => {
            const { algo, text } = JSON.parse(body);
            const hash = crypto.createHash(algo).update(text).digest('hex');
            res.end(JSON.stringify({ hash }));
        });
    }

    else if (req.method === 'GET' && req.url.startsWith('/api/benchmark')) {
        const url = new URL(req.url, `http://${req.headers.host}`);
        const algo = url.searchParams.get('algo');
        const iterations = 100000;
        const testData = "Sample data for benchmarking hash function performance";

        const start = performance.now();
        for (let i = 0; i < iterations; i++) {
            crypto.createHash(algo).update(testData).digest('hex');
        }
        const end = performance.now();
        const totalTime = (end - start).toFixed(2);
        const opsPerSec = Math.floor((iterations / totalTime) * 1000);

        res.end(JSON.stringify({ time: totalTime, opsPerSec }));
    }
});

server.listen(PORT, () => {
    console.log(`Приложение запущено: http://localhost:${PORT}`);
});