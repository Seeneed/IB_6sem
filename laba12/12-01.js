const http = require('http');
const crypto = require('crypto');
const { performance } = require('perf_hooks');

const PORT = 3000;

function modPow(base, exp, mod) {
    if (mod === 1n) return 0n;
    let res = 1n;
    base = base % mod;
    while (exp > 0n) {
        if (exp % 2n === 1n) res = (res * base) % mod;
        exp = exp / 2n;
        base = (base * base) % mod;
    }
    return res;
}

function modInverse(a, m) {
    let m0 = m, y = 0n, x = 1n;
    if (m === 1n) return 0n;
    while (a > 1n) {
        if (m === 0n) return 0n;
        let q = a / m, t = m;
        m = a % m; a = t; t = y;
        y = x - q * y; x = t;
    }
    if (x < 0n) x += m0;
    return x;
}

function randBigInt(min, max) {
    const range = max - min;
    const hexBytes = Math.ceil(range.toString(16).length / 2);
    let rndBi;
    do {
        rndBi = BigInt('0x' + crypto.randomBytes(hexBytes).toString('hex'));
    } while (rndBi >= range);
    return rndBi + min;
}

function hashMessageToBigInt(msg, mod) {
    const hashHex = crypto.createHash('sha256').update(msg).digest('hex');
    return BigInt('0x' + hashHex) % mod;
}

function rsaSignVerify(msg) {
    const t0 = performance.now();
    const p = crypto.generatePrimeSync(512, { bigint: true });
    const q = crypto.generatePrimeSync(512, { bigint: true });
    const n = p * q;
    const phi = (p - 1n) * (q - 1n);
    const e = 65537n;
    const d = modInverse(e, phi);
    
    const H = hashMessageToBigInt(msg, n);
    const t1 = performance.now();
    const S = modPow(H, d, n);
    const signTime = performance.now() - t1;

    const t2 = performance.now();
    const H_check = modPow(S, e, n);
    const isValid = H === H_check;
    const verifyTime = performance.now() - t2;

    return {
        pubKey: `e: ${e}\nn: ${n.toString().substring(0, 32)}...`,
        signature: `S: ${S.toString().substring(0, 48)}...`,
        genTime: (t1 - t0).toFixed(2),
        signTime: signTime.toFixed(2),
        verifyTime: verifyTime.toFixed(2),
        isValid
    };
}

function elGamalSignVerify(msg) {
    const t0 = performance.now();
    const p = crypto.generatePrimeSync(512, { safe: true, bigint: true });
    const g = 2n; 
    const x = randBigInt(2n, p - 2n); 
    const y = modPow(g, x, p);        
    const H = hashMessageToBigInt(msg, p - 1n);

    const t1 = performance.now();
    let k, kInv;
    do {
        k = randBigInt(2n, p - 2n);
        kInv = modInverse(k, p - 1n);
    } while (kInv === 0n || crypto.gcd && crypto.gcd(k, p - 1n) !== 1n);

    const a = modPow(g, k, p);
    let b = ((H - x * a) * kInv) % (p - 1n);
    if (b < 0n) b += (p - 1n);
    const signTime = performance.now() - t1;

    const t2 = performance.now();
    const left = (modPow(y, a, p) * modPow(a, b, p)) % p;
    const right = modPow(g, H, p);
    const isValid = left === right;
    const verifyTime = performance.now() - t2;

    return {
        pubKey: `p: ${p.toString().substring(0, 20)}...\ny: ${y.toString().substring(0, 20)}...`,
        signature: `a: ${a.toString().substring(0, 20)}...\nb: ${b.toString().substring(0, 20)}...`,
        genTime: (t1 - t0).toFixed(2),
        signTime: signTime.toFixed(2),
        verifyTime: verifyTime.toFixed(2),
        isValid
    };
}

function schnorrSignVerify(msg) {
    const t0 = performance.now();
    const q = crypto.generatePrimeSync(160, { bigint: true });
    let k_factor = 2n, p;
    while (true) {
        p = q * k_factor + 1n;
        if (crypto.checkPrimeSync(p)) break;
        k_factor++;
    }
    let h_base = 2n, g;
    while (true) {
        g = modPow(h_base, (p - 1n) / q, p);
        if (g > 1n) break;
        h_base++;
    }
    const x = randBigInt(2n, q - 1n); 
    const y = modInverse(modPow(g, x, p), p); 

    const t1 = performance.now();
    const k = randBigInt(2n, q - 1n);
    const a = modPow(g, k, p);
    const hashHex = crypto.createHash('sha256').update(msg + a.toString()).digest('hex');
    const h = BigInt('0x' + hashHex) % q;
    const b = (k + x * h) % q;
    const signTime = performance.now() - t1;

    const t2 = performance.now();
    const X = (modPow(g, b, p) * modPow(y, h, p)) % p;
    const checkHex = crypto.createHash('sha256').update(msg + X.toString()).digest('hex');
    const h_check = BigInt('0x' + checkHex) % q;
    const isValid = h === h_check;
    const verifyTime = performance.now() - t2;

    return {
        pubKey: `q: ${q}\ny: ${y.toString().substring(0, 25)}...`,
        signature: `h: ${h}\nb: ${b}`,
        genTime: (t1 - t0).toFixed(2),
        signTime: signTime.toFixed(2),
        verifyTime: verifyTime.toFixed(2),
        isValid
    };
}

const html = `
<!DOCTYPE html>
<html lang="ru">
<head>
    <meta charset="UTF-8">
    <title>Crypto DS Station</title>
    <style>
        :root { --bg: #0f172a; --panel: #1e293b; --accent: #38bdf8; --text: #f1f5f9; --green: #10b981; --red: #ef4444; }
        body { font-family: 'Inter', sans-serif; background: var(--bg); color: var(--text); padding: 40px; }
        .container { max-width: 900px; margin: auto; background: var(--panel); padding: 30px; border-radius: 16px; box-shadow: 0 10px 25px rgba(0,0,0,0.3); border: 1px solid #334155; }
        h2 { text-align: center; color: var(--accent); letter-spacing: 1px; text-transform: uppercase; border-bottom: 1px solid #334155; padding-bottom: 15px; }
        label { display: block; margin-top: 20px; font-weight: 600; color: #94a3b8; font-size: 0.9rem; }
        textarea, select, button { width: 100%; padding: 12px; margin-top: 8px; border-radius: 8px; border: 1px solid #475569; background: #0f172a; color: white; box-sizing: border-box; }
        button { background: var(--accent); color: var(--bg); font-weight: 700; cursor: pointer; border: none; margin-top: 25px; transition: 0.3s; }
        button:hover { filter: brightness(1.1); transform: translateY(-1px); }
        .grid { display: grid; grid-template-columns: 1fr 1fr; gap: 20px; margin-top: 25px; }
        .card { background: #020617; padding: 15px; border-radius: 10px; border-left: 4px solid var(--accent); }
        .card b { color: var(--accent); font-size: 0.8rem; text-transform: uppercase; }
        pre { font-family: 'Fira Code', monospace; font-size: 12px; color: #cbd5e1; margin-top: 10px; white-space: pre-wrap; }
        .metrics-bar { margin-top: 20px; padding: 15px; background: rgba(56, 189, 248, 0.05); border-radius: 10px; font-size: 0.9rem; border: 1px solid #334155; }
        .metrics-bar span { color: var(--accent); font-weight: bold; }
        .status { text-align: center; font-size: 1.2rem; font-weight: 800; margin-top: 25px; padding: 15px; border-radius: 8px; }
        .valid { background: rgba(16, 185, 129, 0.1); color: var(--green); }
        .invalid { background: rgba(239, 68, 68, 0.1); color: var(--red); }
    </style>
</head>
<body>
    <div class="container">
        <h2>CryptoSign Analyzer</h2>
        
        <label>Текст сообщения:</label>
        <textarea id="message" rows="3">Подписываемый документ...</textarea>

        <label>Алгоритм подписи:</label>
        <select id="algo">
            <option value="rsa">RSA (2x512 bit primes)</option>
            <option value="elgamal">El-Gamal (512 bit safe prime)</option>
            <option value="schnorr">Schnorr (p: 512, q: 160)</option>
        </select>

        <button onclick="process()">ВЫПОЛНИТЬ ГЕНЕРАЦИЮ И ПРОВЕРКУ</button>

        <div class="grid">
            <div class="card">
                <b>Открытый ключ</b>
                <pre id="pubKey">-</pre>
            </div>
            <div class="card">
                <b>Цифровая подпись</b>
                <pre id="signature">-</pre>
            </div>
        </div>

        <div class="metrics-bar">
            <strong>Производительность:</strong>
            <div style="display: flex; justify-content: space-around; margin-top: 10px;">
                <div>Генерация: <span id="genTime">0</span> мс</div>
                <div>Подписание: <span id="signTime">0</span> мс</div>
                <div>Верификация: <span id="verifyTime">0</span> мс</div>
            </div>
        </div>

        <div id="status" class="status">Ожидание ввода...</div>
    </div>

    <script>
        async function process() {
            const msg = document.getElementById('message').value;
            const algo = document.getElementById('algo').value;
            const status = document.getElementById('status');
            status.innerText = "ВЫЧИСЛЕНИЕ...";
            status.className = "status";

            try {
                const res = await fetch('/sign', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ msg, algo })
                });
                const data = await res.json();
                
                document.getElementById('pubKey').innerText = data.pubKey;
                document.getElementById('signature').innerText = data.signature;
                document.getElementById('genTime').innerText = data.genTime;
                document.getElementById('signTime').innerText = data.signTime;
                document.getElementById('verifyTime').innerText = data.verifyTime;
                
                if (data.isValid) {
                    status.innerText = "✓ ПОДПИСЬ ВЕРНА: ЦЕЛОСТНОСТЬ ПОДТВЕРЖДЕНА";
                    status.className = "status valid";
                } else {
                    status.innerText = "✗ ОШИБКА: ПОДПИСЬ НЕВАЛИДНА";
                    status.className = "status invalid";
                }
            } catch (e) {
                status.innerText = "ОШИБКА СЕРВЕРА";
                status.className = "status invalid";
            }
        }
    </script>
</body>
</html>
`;

const server = http.createServer((req, res) => {
    if (req.method === 'GET' && req.url === '/') {
        res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
        res.end(html);
    } else if (req.method === 'POST' && req.url === '/sign') {
        let body = '';
        req.on('data', chunk => body += chunk);
        req.on('end', () => {
            const { msg, algo } = JSON.parse(body);
            let result;
            try {
                if (algo === 'rsa') result = rsaSignVerify(msg);
                else if (algo === 'elgamal') result = elGamalSignVerify(msg);
                else if (algo === 'schnorr') result = schnorrSignVerify(msg);
                res.end(JSON.stringify(result));
            } catch (e) {
                res.writeHead(500);
                res.end(JSON.stringify({ error: e.message }));
            }
        });
    }
});

server.listen(PORT, () => console.log(`Server: http://localhost:${PORT}`));