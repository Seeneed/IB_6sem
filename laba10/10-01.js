const crypto = require('crypto');
const { performance } = require('perf_hooks');
const fs = require('fs');

function modPow(base, exponent, modulus) {
    if (modulus === 1n) return 0n;
    let result = 1n;
    base = base % modulus;
    while (exponent > 0n) {
        if (exponent % 2n === 1n) result = (result * base) % modulus;
        exponent = exponent >> 1n;
        base = (base * base) % modulus;
    }
    return result;
}

function modInverse(a, m) {
    let m0 = m;
    let y = 0n, x = 1n;
    if (m === 1n) return 0n;
    while (a > 1n) {
        let q = a / m;
        let t = m;
        m = a % m;
        a = t;
        t = y;
        y = x - q * y;
        x = t;
    }
    if (x < 0n) x += m0;
    return x;
}

function randBigInt(min, max) {
    const range = max - min;
    const hexBytes = Math.ceil(range.toString(2).length / 8);
    let randomBigInt;
    do {
        const rnd = crypto.randomBytes(hexBytes);
        randomBigInt = BigInt('0x' + rnd.toString('hex'));
    } while (randomBigInt >= range);
    return randomBigInt + min;
}

function strToBigInt(str) {
    return BigInt('0x' + Buffer.from(str, 'utf8').toString('hex'));
}

function bigIntToStr(bi) {
    let hex = bi.toString(16);
    if (hex.length % 2 !== 0) hex = '0' + hex;
    return Buffer.from(hex, 'hex').toString('utf8');
}

class RSA {
    constructor(bits = 1024) {
        const p = crypto.generatePrimeSync(bits / 2, { bigint: true });
        const q = crypto.generatePrimeSync(bits / 2, { bigint: true });
        this.n = p * q;
        const phi = (p - 1n) * (q - 1n);
        this.e = 65537n;
        this.d = modInverse(this.e, phi);
    }

    encrypt(m) {
        return modPow(m, this.e, this.n);
    }

    decrypt(c) {
        return modPow(c, this.d, this.n);
    }
}

class ElGamal {
    constructor(bits = 1024) {
        this.p = crypto.generatePrimeSync(bits, { safe: true, bigint: true });
        this.q = (this.p - 1n) / 2n;
        this.g = 2n;
        while (modPow(this.g, 2n, this.p) === 1n || modPow(this.g, this.q, this.p) === 1n) {
            this.g++;
        }
        this.x = randBigInt(2n, this.p - 2n);
        this.y = modPow(this.g, this.x, this.p);
    }

    encrypt(m) {
        const k = randBigInt(2n, this.p - 2n);
        const a = modPow(this.g, k, this.p);
        const b = (modPow(this.y, k, this.p) * (m % this.p)) % this.p;
        return { a, b };
    }

    decrypt(a, b) {
        const s = modPow(a, this.x, this.p);
        const sInv = modInverse(s, this.p);
        return (b * sInv) % this.p;
    }
}

const aVals = [5n, 35n];
const xPowers = [3, 15, 30, 45, 60, 75, 90, 100]; 
const nBitsList = [1024, 2048];

console.log('--- Генерация модулей n для статистического анализа ---');
const nValues = {
    1024: crypto.generatePrimeSync(1024, { bigint: true }),
    2048: crypto.generatePrimeSync(2048, { bigint: true })
};

let csvContent = '\uFEFFПорядок x;a=5 n=1024 (мс);a=35 n=1024 (мс);a=5 n=2048 (мс);a=35 n=2048 (мс)\n';

for (const power of xPowers) {
    const xStr = '1' + '0'.repeat(power);
    const x = BigInt(xStr) + 7n; 
    let row = `10^${power}`;

    for (const nBits of nBitsList) {
        for (const a of aVals) {
            const n = nValues[nBits];
            const start = performance.now();
            modPow(a, x, n);
            const end = performance.now();
            const timeMs = (end - start).toFixed(4).replace('.', ',');
            row += `;${timeMs}`;
        }
    }
    csvContent += row + '\n';
}

fs.writeFileSync('export_results.csv', csvContent, 'utf8');
console.log('Статистические данные сохранены в export_results.csv');

function taskPersonalData() {
    console.log("\n--- Шифрование персональных данных ---");
    
    const fio = "Мамонько Денис Александрович";
    console.log(`Исходный текст: ${fio}`);
    
    const m = strToBigInt(fio);
    const mSize = Buffer.from(fio).length;

    const bitLength = 1024;
    console.log(`Использование ключей разрядностью ${bitLength} бит...`);
    
    const rsa = new RSA(bitLength);
    const elg = new ElGamal(bitLength);

    let t0 = performance.now();
    const rsaCipher = rsa.encrypt(m);
    let t1 = performance.now();
    const rsaDec = rsa.decrypt(rsaCipher);
    let t2 = performance.now();

    const rsaCipherSize = Buffer.from(rsaCipher.toString(16), 'hex').length;

    console.log("\n[Результаты RSA]");
    console.log(`Зашифровано/Расшифровано: ${bigIntToStr(rsaDec)}`);
    console.log(`Время заш.: ${(t1 - t0).toFixed(4)} мс`);
    console.log(`Время расш.: ${(t2 - t1).toFixed(4)} мс`);
    console.log(`Увеличение объема: ${(rsaCipherSize / mSize).toFixed(2)}x`);

    t0 = performance.now();
    const elgCipher = elg.encrypt(m);
    t1 = performance.now();
    const elgDec = elg.decrypt(elgCipher.a, elgCipher.b);
    t2 = performance.now();

    const elgSizeA = Buffer.from(elgCipher.a.toString(16), 'hex').length;
    const elgSizeB = Buffer.from(elgCipher.b.toString(16), 'hex').length;
    const elgTotalSize = elgSizeA + elgSizeB;

    console.log("\n[Результаты Эль-Гамаля]");
    console.log(`Зашифровано/Расшифровано: ${bigIntToStr(elgDec)}`);
    console.log(`Время заш.: ${(t1 - t0).toFixed(4)} мс`);
    console.log(`Время расш.: ${(t2 - t1).toFixed(4)} мс`);
    console.log(`Увеличение объема: ${(elgTotalSize / mSize).toFixed(2)}x (в 2 раза из-за пары чисел a, b)`);
}

taskPersonalData();