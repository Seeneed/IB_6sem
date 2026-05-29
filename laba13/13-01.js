const express = require('express');
const multer = require('multer');
const { PNG } = require('pngjs');

const app = express();
const upload = multer({ storage: multer.memoryStorage() });

const textToBin = (text) => {
    const buffer = Buffer.from(text, 'utf8');
    let bin = "";
    for (let i = 0; i < buffer.length; i++) {
        bin += buffer[i].toString(2).padStart(8, '0');
    }
    return bin;
};

const binToText = (bin) => {
    const bytes = [];
    for (let i = 0; i < bin.length; i += 8) {
        bytes.push(parseInt(bin.substr(i, 8), 2));
    }
    return Buffer.from(bytes).toString('utf8');
};

function getRGBIndices(png) {
    const indices = [];
    for (let i = 0; i < png.data.length; i++) {
        if ((i + 1) % 4 !== 0) indices.push(i);
    }
    return indices;
}

function injectLinear(png, bits) {
    const indices = getRGBIndices(png);
    const header = bits.length.toString(2).padStart(32, '0');
    const fullData = header + bits;
    for (let i = 0; i < fullData.length; i++) {
        png.data[indices[i]] = (png.data[indices[i]] & 0xFE) | parseInt(fullData[i]);
    }
    return png;
}

function injectDistributed(png, bits) {
    const indices = getRGBIndices(png);
    const header = bits.length.toString(2).padStart(32, '0');
    const fullData = header + bits;
    const step = Math.floor(indices.length / fullData.length);
    for (let i = 0; i < fullData.length; i++) {
        png.data[indices[i * step]] = (png.data[indices[i * step]] & 0xFE) | parseInt(fullData[i]);
    }
    return png;
}

function extractMsg(png, method) {
    const indices = getRGBIndices(png);
    let headerBin = "";
    
    if (method === 'linear') {
        for (let i = 0; i < 32; i++) headerBin += (png.data[indices[i]] & 1);
        const len = parseInt(headerBin, 2);
        let msgBin = "";
        for (let i = 32; i < 32 + len; i++) msgBin += (png.data[indices[i]] & 1);
        return binToText(msgBin);
    } else {
        let len = 0;
        const step = Math.floor(indices.length / 500000); 
        for (let i = 0; i < 32; i++) headerBin += (png.data[indices[i * step]] & 1);
        len = parseInt(headerBin, 2);
        let msgBin = "";
        for (let i = 32; i < 32 + len; i++) msgBin += (png.data[indices[i * step]] & 1);
        return binToText(msgBin);
    }
}

app.get('/', (req, res) => res.send(`
<!DOCTYPE html>
<html lang="ru">
<head>
    <meta charset="UTF-8">
    <title>Stegano Lab v13</title>
    <style>
        :root { 
            --primary: #6366f1; --bg: #0f172a; --card: #1e293b; --text: #f8fafc; 
        }
        body { background: var(--bg); color: var(--text); font-family: 'Segoe UI', sans-serif; padding: 40px; display: flex; justify-content: center; }
        .wrapper { max-width: 900px; width: 100%; }
        h1 { text-align: center; color: var(--primary); margin-bottom: 30px; }
        .grid { display: grid; grid-template-columns: 1fr 1fr; gap: 20px; }
        .panel { background: var(--card); padding: 25px; border-radius: 16px; box-shadow: 0 10px 15px -3px rgba(0,0,0,0.3); border: 1px solid #334155; }
        h2 { margin-top: 0; font-size: 1.2rem; border-bottom: 2px solid var(--primary); padding-bottom: 10px; }
        input, select, textarea { 
            width: 100%; margin: 10px 0; padding: 12px; background: #0f172a; color: white; 
            border: 1px solid #475569; border-radius: 8px; box-sizing: border-box;
        }
        button { 
            width: 100%; padding: 12px; background: var(--primary); color: white; 
            border: none; border-radius: 8px; cursor: pointer; font-weight: bold; transition: 0.3s;
        }
        button:hover { background: #4f46e5; transform: translateY(-2px); }
        .full { grid-column: span 2; }
    </style>
</head>
<body>
    <div class="wrapper">
        <h1>Лабораторная работа №13: Стеганография</h1>
        <div class="grid">
            <div class="panel">
                <h2>📁 Осаждение (Embed)</h2>
                <form action="/embed" method="POST" enctype="multipart/form-data">
                    <input type="file" name="img" accept="image/png" required>
                    <textarea name="msg" placeholder="Введите секретное сообщение..." rows="3" required></textarea>
                    <select name="mode"><option value="linear">Линейный метод</option><option value="dist">Распределенный метод</option></select>
                    <button type="submit">ВСТРОИТЬ И СКАЧАТЬ</button>
                </form>
            </div>
            <div class="panel">
                <h2>🔓 Извлечение (Extract)</h2>
                <form action="/extract" method="POST" enctype="multipart/form-data">
                    <input type="file" name="img" accept="image/png" required>
                    <select name="mode"><option value="linear">Линейный метод</option><option value="dist">Распределенный метод</option></select>
                    <button type="submit">ИЗВЛЕЧЬ СООБЩЕНИЕ</button>
                </form>
            </div>
            <div class="panel full">
                <h2>📊 Анализ (Цветовая матрица)</h2>
                <form action="/matrix" method="POST" enctype="multipart/form-data">
                    <input type="file" name="img" accept="image/png" required>
                    <button type="submit" style="background:#10b981">СГЕНЕРИРОВАТЬ МАТРИЦУ LSB</button>
                </form>
            </div>
        </div>
    </div>
</body>
</html>
`));

app.post('/matrix', upload.single('img'), (req, res) => {
    if (!req.file) return res.status(400).send('Файл не загружен');
    const png = PNG.sync.read(req.file.buffer);
    
    for (let i = 0; i < png.data.length; i += 4) {
        png.data[i] = (png.data[i] & 1) ? 255 : 0;     
        png.data[i+1] = (png.data[i+1] & 1) ? 255 : 0; 
        png.data[i+2] = (png.data[i+2] & 1) ? 255 : 0; 
        png.data[i+3] = 255; 
    }
    
    res.setHeader('Content-Type', 'image/png');
    res.send(PNG.sync.write(png));
});

app.post('/embed', upload.single('img'), (req, res) => {
    const png = PNG.sync.read(req.file.buffer);
    const bits = textToBin(req.body.msg);
    const modified = req.body.mode === 'linear' ? injectLinear(png, bits) : injectDistributed(png, bits);
    res.setHeader('Content-Type', 'image/png');
    res.send(PNG.sync.write(modified));
});

app.post('/extract', upload.single('img'), (req, res) => {
    const png = PNG.sync.read(req.file.buffer);
    res.send("<h1>Извлечено:</h1><div style='background:#fff;color:black;padding:10px;'>" + extractMsg(png, req.body.mode) + "</div><a href='/'>Назад</a>");
});

app.listen(3000, () => console.log("Server: http://localhost:3000"));