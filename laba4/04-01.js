const fs = require('fs');
const { performance } = require('perf_hooks');
const xlsx = require('xlsx');

const ALPHABET = 'абвгдеёжзийклмнопрстуфхцчшщъыьэюя';
const N = ALPHABET.length;

function caesarWithKeywordCipher(text, keyword, encrypt = true) {
    let cipherAlphabet = '';
    const uniqueCharsInKeyword = [...new Set(keyword.toLowerCase().split(''))];
    
    for (let char of uniqueCharsInKeyword) {
        if (ALPHABET.includes(char)) cipherAlphabet += char;
    }
    for (let char of ALPHABET) {
        if (!cipherAlphabet.includes(char)) cipherAlphabet += char;
    }

    let result = '';
    const source = encrypt ? ALPHABET : cipherAlphabet;
    const target = encrypt ? cipherAlphabet : ALPHABET;

    for (let char of text) {
        const idx = source.indexOf(char);
        if (idx !== -1) {
            result += target[idx];
        } else {
            result += char;
        }
    }
    return result;
}

function portaEncryptMethodical(text) {
    let encryptedNumbers = [];
    let cleanText = text.toLowerCase().replace(/[^а-яё]/g, '');
    
    if (cleanText.length % 2 !== 0) cleanText += 'х';

    for (let i = 0; i < cleanText.length; i += 2) {
        const rowChar = cleanText[i];
        const colChar = cleanText[i + 1];

        const rowIdx = ALPHABET.indexOf(rowChar);
        const colIdx = ALPHABET.indexOf(colChar);

        if (rowIdx !== -1 && colIdx !== -1) {
            const cellValue = (rowIdx * N) + colIdx + 1;
            encryptedNumbers.push(cellValue.toString().padStart(3, '0'));
        }
    }
    return encryptedNumbers;
}

function portaDecryptMethodical(numbers) {
    let result = '';
    for (let numStr of numbers) {
        const val = parseInt(numStr, 10) - 1;
        const rowIdx = Math.floor(val / N);
        const colIdx = val % N;
        result += ALPHABET[rowIdx] + ALPHABET[colIdx];
    }
    return result;
}

function calculateFrequencies(data, isPortaNumeric = false) {
    const counts = {};
    let total = 0;

    if (isPortaNumeric) {
        data.forEach(numStr => {
            const val = (parseInt(numStr, 10) - 1) % N;
            const char = ALPHABET[val];
            counts[char] = (counts[char] || 0) + 1;
            total++;
        });
    } else {
        for (let char of data.toLowerCase()) {
            if (ALPHABET.includes(char)) {
                counts[char] = (counts[char] || 0) + 1;
                total++;
            }
        }
    }

    const frequencies = {};
    for (let char of ALPHABET) {
        frequencies[char] = total > 0 ? Number(((counts[char] || 0) / total * 100).toFixed(2)) : 0;
    }
    return frequencies;
}

function exportToExcel(originalText, encCaesar, encPortaNumbers) {
    const origFreq = calculateFrequencies(originalText);
    const caesarFreq = calculateFrequencies(encCaesar);
    const portaFreq = calculateFrequencies(encPortaNumbers, true);

    const data = [];
    for (let char of ALPHABET) {
        data.push({
            'Символ': char,
            'Исходный текст (%)': origFreq[char],
            'Цезарь с ключом (%)': caesarFreq[char],
            'Порта (биграммный) (%)': portaFreq[char]
        });
    }

    const worksheet = xlsx.utils.json_to_sheet(data);
    const workbook = xlsx.utils.book_new();
    xlsx.utils.book_append_sheet(workbook, worksheet, "Гистограммы частот");
    xlsx.writeFile(workbook, 'analysis_results.xlsx');
    console.log('\nФайл analysis_results.xlsx успешно создан!');
}

function main() {
    let rawText = '';
    try {
        rawText = fs.readFileSync('input_rus.txt', 'utf8');
    } catch (e) {
        console.log("Файл input_rus.txt не найден!");
        return;
    }

    const keywordCaesar = "Мамонько";

    let start = performance.now();
    const encC = caesarWithKeywordCipher(rawText, keywordCaesar, true);
    let t1 = performance.now() - start;

    start = performance.now();
    const decC = caesarWithKeywordCipher(encC, keywordCaesar, false);
    let t2 = performance.now() - start;

    console.log(`Шифр Цезаря (ключ: ${keywordCaesar}):`);
    console.log(`  Зашифрование: ${t1.toFixed(4)} мс`);
    console.log(`  Расшифрование: ${t2.toFixed(4)} мс`);

    start = performance.now();
    const encP = portaEncryptMethodical(rawText);
    let t3 = performance.now() - start;

    start = performance.now();
    const decP = portaDecryptMethodical(encP);
    let t4 = performance.now() - start;

    console.log(`\nШифр Порты:`);
    console.log(`  Зашифрование: ${t3.toFixed(4)} мс`);
    console.log(`  Расшифрование: ${t4.toFixed(4)} мс`);
    console.log(`  Пример кодов: ${encP.slice(0, 5).join(' ')}`);

    const cleanOrig = rawText.toLowerCase().replace(/[^а-яё]/g, '');
    console.log(`\nПроверка дешифрования Порты: ${decP.startsWith(cleanOrig) ? "Успешно" : "Ошибка"}`);

    exportToExcel(rawText, encC, encP);
}

main();