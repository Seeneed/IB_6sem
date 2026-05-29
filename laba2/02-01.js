const fs = require('fs');

const FIO_CYR = "Мамонко Денис Александров"; 
const FIO_LAT = "Mamonko Denis Alexándrovich"; 

const FILE_BG = 'text_bulgarian.txt';
const FILE_ES = 'text_spanish.txt';
const FILE_BIN = 'binary.png';

function getEntropy(map, total) {
    let h = 0;
    if (total === 0) return 0;
    for (let key in map) {
        const p = map[key] / total;
        if (p > 0) h -= p * Math.log2(p);
    }
    return h;
}

function saveToCSV(probabilities, filename) {
    let csvContent = "\uFEFFСимвол;Вероятность\n";
    const sortedChars = Object.keys(probabilities).sort((a, b) => probabilities[b] - probabilities[a]);
    for (let char of sortedChars) {
        let safeChar = char === ' ' ? '(space)' : char;
        let probStr = probabilities[char].toFixed(10).replace('.', ',');
        csvContent += `"${safeChar}";${probStr}\n`;
    }
    fs.writeFileSync(filename, csvContent, 'utf8');
}

function analyzeText(path, regex, langName) {
    try {
        const text = fs.readFileSync(path, 'utf8');
        const map = {};
        let total = 0;
        for (let char of text) {
            const lowerChar = char.toLowerCase();
            if (regex.test(lowerChar)) {
                map[lowerChar] = (map[lowerChar] || 0) + 1;
                total++;
            }
        }
        const probs = {};
        for (let char in map) {
            probs[char] = map[char] / total;
        }
        return { h: getEntropy(map, total), total, langName, probs };
    } catch (e) {
        return { h: 0, total: 0, langName, probs: {} };
    }
}

function analyzeBin(path) {
    try {
        const buf = fs.readFileSync(path);
        const map = {'0': 0, '1': 0};
        let total = 0;
        for (let b of buf) {
            for (let i = 0; i < 8; i++) {
                map[(b >> i & 1)]++;
                total++;
            }
        }
        const probs = { '0': map['0'] / total, '1': map['1'] / total };
        return { h: getEntropy(map, total), probs };
    } catch (e) {
        return { h: 0, probs: {} };
    }
}

const bgStats = analyzeText(FILE_BG, /[а-я ]/, "Болгарский");
saveToCSV(bgStats.probs, 'stats_bg.csv');

const esStats = analyzeText(FILE_ES, /[a-zñáéíóúü ]/, "Испанский");
saveToCSV(esStats.probs, 'stats_es.csv');

const binResult = analyzeBin(FILE_BIN);
saveToCSV(binResult.probs, 'stats_bin.csv');

console.log("--- ПУНКТ А ---");
console.log(`Энтропия BG: ${bgStats.h.toFixed(4)} бит/симв`);
console.log(`Энтропия ES: ${esStats.h.toFixed(4)} бит/симв\n`);

console.log("--- ПУНКТ Б ---");
console.log(`Энтропия бинарного алфавита: ${binResult.h.toFixed(4)} бит/бит\n`);

console.log("--- ПУНКТ В ---");

const lowerFioCyr = FIO_CYR.toLowerCase();
let k_cyr = 0;
for(let char of lowerFioCyr) { if(/[а-я ]/.test(char)) k_cyr++; }
const bits_cyr = Buffer.from(FIO_CYR, 'utf-8').length * 8;

console.log(`BG Инфо (текст, ${k_cyr} симв.): ${(k_cyr * bgStats.h).toFixed(4)} бит`);
console.log(`BG Инфо (бинарный, ${bits_cyr} бит): ${(bits_cyr * binResult.h).toFixed(4)} бит`);

const lowerFioLat = FIO_LAT.toLowerCase();
let k_lat = 0;
for(let char of lowerFioLat) { if(/[a-zñáéíóúü ]/.test(char)) k_lat++; }
const bits_lat = Buffer.from(FIO_LAT, 'utf-8').length * 8;

console.log(`ES Инфо (текст, ${k_lat} симв.): ${(k_lat * esStats.h).toFixed(4)} бит`);
console.log(`ES Инфо (бинарный, ${bits_lat} бит): ${(bits_lat * binResult.h).toFixed(4)} бит\n`);

console.log("--- ПУНКТ Г ---");
[0.1, 0.5, 1.0].forEach(p => {
    let He = 0;
    let Hyx = 0;
    if (p > 0 && p < 1) {
        const q = 1 - p;
        Hyx = -(p * Math.log2(p) + q * Math.log2(q));
        He = 1 - Hyx;
    } else if (p === 1) {
        Hyx = 0;
        He = 1;
    } else {
        Hyx = 0;
        He = 1;
    }
    const I_res = bits_lat * He;
    console.log(`p = ${p.toFixed(1)}: H(Y|X) = ${Hyx.toFixed(4)}, He = ${He.toFixed(4)}, I = ${I_res.toFixed(4)} бит`);
});