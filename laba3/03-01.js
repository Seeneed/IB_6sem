const m = 540;
const n = 577;

function getGCD(a, b) {
    while (b) {
        a %= b;
        [a, b] = [b, a];
    }
    return a;
}

function isPrime(num) {
    if (num < 2) return false;
    for (let i = 2, s = Math.sqrt(num); i <= s; i++) {
        if (num % i === 0) return false;
    }
    return true;
}

function findPrimesInRange(start, end) {
    const primes = [];
    for (let i = start; i <= end; i++) {
        if (isPrime(i)) primes.push(i);
    }
    return primes;
}

console.log(`--- Результаты для варианта №7 (m=${m}, n=${n}) ---`);

const primes2n = findPrimesInRange(2, n);
console.log(`1. Количество простых чисел в [2, ${n}]: ${primes2n.length}`);
console.log(`   Теоретическая оценка (n/ln n): ${(n / Math.log(n)).toFixed(2)}`);

const primesMN = findPrimesInRange(m, n);
console.log(`2. Простые числа в [${m}, ${n}]: ${primesMN.join(', ')} (всего: ${primesMN.length})`);

const concatNum = parseInt(`${m}${n}`);
console.log(`4. Число m||n (${concatNum}) является простым: ${isPrime(concatNum)}`);

console.log(`5. НОД(${m}, ${n}) = ${getGCD(m, n)}`);