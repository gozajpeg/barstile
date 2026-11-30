import { sha256Sync } from './sha256.js';

const textEncoder = new TextEncoder();

// Node 18 lacks globalThis.crypto by default; dynamically load node:crypto only when missing
// so edge bundlers (Workers/Deno/Bun/browsers) never pull in node:crypto.
let webCrypto = globalThis.crypto;
if (!webCrypto?.getRandomValues) {
  const nodeCrypto = await import(/* @vite-ignore */ 'node:' + 'crypto');
  webCrypto = nodeCrypto.webcrypto;
}

function hexToBytes(hex) {
  const out = new Uint8Array(hex.length >> 1);
  for (let i = 0; i < out.length; i++) {
    out[i] = parseInt(hex.slice(i * 2, i * 2 + 2), 16);
  }
  return out;
}

function randomHex(byteLength) {
  const bytes = new Uint8Array(byteLength);
  webCrypto.getRandomValues(bytes);
  let hex = '';
  for (let i = 0; i < bytes.length; i++) {
    hex += bytes[i].toString(16).padStart(2, '0');
  }
  return hex;
}

/**
 * Computes SHA-256 hash of a string, returning a lowercase hex string.
 * @param {string} data
 * @returns {string}
 */
export function sha256(data) {
  return sha256Sync(data);
}

/**
 * Computes HMAC-SHA256 signature for data using the given secret key.
 * @param {string} data
 * @param {string} secret
 * @returns {string}
 */
export function hmacSign(data, secret) {
  let keyBytes = textEncoder.encode(secret);
  if (keyBytes.length > 64) {
    keyBytes = hexToBytes(sha256Sync(keyBytes));
  }

  const dataBytes = textEncoder.encode(data);
  const iPad = new Uint8Array(64 + dataBytes.length);
  const oPad = new Uint8Array(64 + 32);

  for (let i = 0; i < 64; i++) {
    const k = i < keyBytes.length ? keyBytes[i] : 0;
    iPad[i] = k ^ 0x36;
    oPad[i] = k ^ 0x5c;
  }

  iPad.set(dataBytes, 64);
  oPad.set(hexToBytes(sha256Sync(iPad)), 64);
  return sha256Sync(oPad);
}

/**
 * Verifies HMAC-SHA256 in constant time to prevent timing side-channel attacks.
 * @param {string} data
 * @param {string} secret
 * @param {string} expectedSignature
 * @returns {boolean}
 */
export function hmacVerify(data, secret, expectedSignature) {
  if (typeof expectedSignature !== 'string' || !secret) return false;

  const actualSignature = hmacSign(data, secret);
  if (actualSignature.length !== expectedSignature.length) {
    return false;
  }

  let diff = 0;
  for (let i = 0; i < actualSignature.length; i++) {
    diff |= actualSignature.charCodeAt(i) ^ expectedSignature.charCodeAt(i);
  }
  return diff === 0;
}

/**
 * Generates a cryptographically secure random hex salt.
 * @param {number} [byteLength=16]
 * @returns {string}
 */
export function randomSalt(byteLength = 16) {
  return randomHex(byteLength);
}

/**
 * Generates an automatic 256-bit server secret key on startup (Zero-Config).
 * @param {number} [byteLength=32]
 * @returns {string}
 */
export function generateSecret(byteLength = 32) {
  return randomHex(byteLength);
}
