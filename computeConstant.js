const fs = require('fs');
const path = require('path');

function digitValue(ch) {
  if (ch >= '0' && ch <= '9') return ch.charCodeAt(0) - '0'.charCodeAt(0);
  const lower = ch.toLowerCase();
  if (lower >= 'a' && lower <= 'z') return 10 + (lower.charCodeAt(0) - 'a'.charCodeAt(0));
  return -1;
}


function baseStringToBigInt(str, base) {
  const b = BigInt(base);
  let acc = 0n;

  const s = String(str).trim();
  if (s.length === 0) throw new Error('Empty value string');

  for (let i = 0; i < s.length; i++) {
    const ch = s[i];
    const dv = digitValue(ch);
    if (dv === -1 || dv >= base) {
      throw new Error(`Invalid digit '${ch}' for base ${base} in value "${str}"`);
    }
    acc = acc * b + BigInt(dv);
  }
  return acc;
}

function computeConstantFromJSONFile(filename) {
  const filePath = path.resolve(filename);
  if (!fs.existsSync(filePath)) {
    console.error(`File not found: ${filePath}`);
    process.exit(1);
  }

  const raw = fs.readFileSync(filePath, 'utf8');
  let data;
  try {
    data = JSON.parse(raw);
  } catch (e) {
    console.error('Invalid JSON:', e.message);
    process.exit(1);
  }

  const keys = data.keys;
  if (!keys) {
    console.error("JSON must contain 'keys' with n and k");
    process.exit(1);
  }

  const n = Number(keys.n);
  const k = Number(keys.k);
  if (isNaN(n) || isNaN(k)) {
    console.error('n and k must be numbers');
    process.exit(1);
  }
  if (k <= 0) {
    console.error('k must be > 0');
    process.exit(1);
  }

  const roots = [];
  for (let i = 1; i <= k; i++) {
    const entry = data[String(i)];
    if (!entry) {
      console.warn(`Warning: root ${i} missing in JSON — stopping at available roots (${roots.length})`);
      break;
    }
    const baseStr = entry.base;
    const valueStr = entry.value;
    if (typeof baseStr === 'undefined' || typeof valueStr === 'undefined') {
      throw new Error(`Entry ${i} must have 'base' and 'value' fields`);
    }
    const base = Number(baseStr);
    if (!Number.isInteger(base) || base < 2 || base > 36) {
      throw new Error(`Unsupported base ${base} for entry ${i}. Supported bases: 2..36`);
    }

    // Convert to BigInt
    const decimalBigInt = baseStringToBigInt(valueStr, base);
    roots.push(decimalBigInt);
  }

  if (roots.length === 0) {
    console.error('No roots parsed. Exiting.');
    process.exit(1);
  }

  // Print decoded roots
  console.log('Decoded roots (first k) as decimal BigInt:');
  roots.forEach((r, idx) => console.log(`${idx + 1}: ${r.toString()}`));

  // Compute product
  let product = 1n;
  for (const r of roots) product *= r;

  const numRoots = roots.length;
  const sign = (numRoots % 2 === 0) ? 1n : -1n;
  const a = 1n; 
  const c = a * sign * product;

  console.log('\nComputation summary:');
  console.log(`n (total provided in JSON) = ${n}`);
  console.log(`k (roots used) = ${k}  -> actually used ${numRoots} roots`);
  console.log(`Product of decoded roots = ${product.toString()}`);
  console.log(`(-1)^{${numRoots}} = ${sign.toString()}`);
  console.log(`Assuming a = 1 => constant term c = a * (-1)^${numRoots} * product`);
  console.log(`\nFinal constant term (c):\n${c.toString()}`);

  return c;
}


if (require.main === module) {
  const args = process.argv.slice(2);
  if (args.length < 1) {
    console.error('Usage: node computeConstant.js <input_json_file>');
    process.exit(1);
  }
  const fname = args[0];
  try {
    computeConstantFromJSONFile(fname);
  } catch (err) {
    console.error('Error:', err.message);
    process.exit(1);
  }
}
