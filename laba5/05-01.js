const fs = require('fs');
const { performance } = require('perf_hooks');
const xlsx = require('xlsx');

const ALPHABET = 'абвгдеёжзийклмнопрстуфхцчшщъыьэюя';

function spiralEncrypt(text, rows, cols) {
    const blockSize = rows * cols;
    while (text.length % blockSize !== 0) {
        text += ' ';
    }

    let result = '';
    for (let blockStart = 0; blockStart < text.length; blockStart += blockSize) {
        const block = text.slice(blockStart, blockStart + blockSize);
        
        const matrix =[];
        for (let r = 0; r < rows; r++) {
            matrix.push(block.slice(r * cols, (r + 1) * cols).split(''));
        }

        let top = 0, bottom = rows - 1;
        let left = 0, right = cols - 1;

        while (top <= bottom && left <= right) {
            for (let c = left; c <= right; c++) result += matrix[top][c];
            top++;
            
            for (let r = top; r <= bottom; r++) result += matrix[r][right];
            right--;
            
            if (top <= bottom) {
                for (let c = right; c >= left; c--) result += matrix[bottom][c];
                bottom--;
            }
            
            if (left <= right) {
                for (let r = bottom; r >= top; r--) result += matrix[r][left];
                left++;
            }
        }
    }
    return result;
}

function spiralDecrypt(text, rows, cols) {
    const blockSize = rows * cols;
    let result = '';

    for (let blockStart = 0; blockStart < text.length; blockStart += blockSize) {
        const block = text.slice(blockStart, blockStart + blockSize);
        const matrix = Array.from({ length: rows }, () => Array(cols).fill(''));
        
        let top = 0, bottom = rows - 1;
        let left = 0, right = cols - 1;
        let index = 0;

        while (top <= bottom && left <= right) {
            for (let c = left; c <= right; c++) matrix[top][c] = block[index++];
            top++;
            
            for (let r = top; r <= bottom; r++) matrix[r][right] = block[index++];
            right--;
            
            if (top <= bottom) {
                for (let c = right; c >= left; c--) matrix[bottom][c] = block[index++];
                bottom--;
            }
            
            if (left <= right) {
                for (let r = bottom; r >= top; r--) matrix[r][left] = block[index++];
                left++;
            }
        }
        
        for (let r = 0; r < rows; r++) {
            result += matrix[r].join('');
        }
    }
    return result; 
}

function getColumnOrder(keyword) {
    const arr = keyword.toLowerCase().split('').map((char, index) => ({ char, index }));
    arr.sort((a, b) => a.char.localeCompare(b.char, 'ru'));
    return arr.map(item => item.index);
}

function columnarEncrypt(text, keyword) {
    const cols = keyword.length;
    while (text.length % cols !== 0) text += ' ';
    
    const rows = text.length / cols;
    const order = getColumnOrder(keyword);
    let result = '';
    
    for (let c of order) {
        for (let r = 0; r < rows; r++) {
            result += text[r * cols + c];
        }
    }
    return result;
}

function columnarDecrypt(text, keyword) {
    const cols = keyword.length;
    const rows = text.length / cols;
    const order = getColumnOrder(keyword);
    const grid = Array.from({ length: rows }, () => Array(cols).fill(''));
    
    let index = 0;
    for (let c of order) {
        for (let r = 0; r < rows; r++) {
            grid[r][c] = text[index++];
        }
    }
    
    let result = '';
    for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) result += grid[r][c];
    }
    return result;
}

function multipleEncrypt(text, key1, key2) {
    const commonMultiple = key1.length * key2.length;
    while (text.length % commonMultiple !== 0) {
        text += ' ';
    }

    const firstPass = columnarEncrypt(text, key1);
    return columnarEncrypt(firstPass, key2);
}

function multipleDecrypt(text, key1, key2) {
    const firstPass = columnarDecrypt(text, key2);
    return columnarDecrypt(firstPass, key1);
}

function calculateFrequencies(text) {
    const counts = {};
    let total = 0;
    for (let char of text.toLowerCase()) {
        if (ALPHABET.includes(char)) {
            counts[char] = (counts[char] || 0) + 1;
            total++;
        }
    }
    
    const frequencies = {};
    for (let char of ALPHABET) {
        frequencies[char] = total > 0 ? Number(((counts[char] || 0) / total * 100).toFixed(2)) : 0;
    }
    return frequencies;
}

function exportToExcel(origText, spiralText, multipleText) {
    const origFreq = calculateFrequencies(origText);
    const spiralFreq = calculateFrequencies(spiralText);
    const multFreq = calculateFrequencies(multipleText);

    const data = ALPHABET.split('').map(char => ({
        'Символ': char,
        'Исходный текст (%)': origFreq[char],
        'Спираль (%)': spiralFreq[char],
        'Множественная (%)': multFreq[char]
    }));

    const worksheet = xlsx.utils.json_to_sheet(data);
    const workbook = xlsx.utils.book_new();
    xlsx.utils.book_append_sheet(workbook, worksheet, "Гистограммы частот");

    xlsx.writeFile(workbook, 'analysis_results.xlsx');
}

function main() {
    let text = "";
    try {
        text = fs.readFileSync('source.txt', 'utf8');
    } catch (e) {
        console.error("Ошибка: Не найден файл 'source.txt'. Создайте его и добавьте текст на русском языке.");
        return;
    }
    
    const rows = 6;
    const cols = 6;
    
    const key1 = "Мамонько"; 
    const key2 = "Денис";

    let start = performance.now();
    const spiralEncrypted = spiralEncrypt(text, rows, cols);
    let encryptTimeSpiral = performance.now() - start;

    start = performance.now();
    const spiralDecrypted = spiralDecrypt(spiralEncrypted, rows, cols);
    let decryptTimeSpiral = performance.now() - start;

    console.log(`\n--- 1. Маршрутная перестановка (По спирали ${rows}x${cols}) ---`);
    console.log(`Время зашифрования:  ${encryptTimeSpiral.toFixed(3)} мс`);
    console.log(`Время расшифрования: ${decryptTimeSpiral.toFixed(3)} мс`);

    start = performance.now();
    const multEncrypted = multipleEncrypt(text, key1, key2);
    let encryptTimeMult = performance.now() - start;

    start = performance.now();
    const multDecrypted = multipleDecrypt(multEncrypted, key1, key2);
    let decryptTimeMult = performance.now() - start;

    console.log(`\n--- 2. Множественная перестановка (Ключи: ${key1}, ${key2}) ---`);
    console.log(`Время зашифрования:  ${encryptTimeMult.toFixed(3)} мс`);
    console.log(`Время расшифрования: ${decryptTimeMult.toFixed(3)} мс`);

    exportToExcel(text, spiralEncrypted, multEncrypted);
}

main();