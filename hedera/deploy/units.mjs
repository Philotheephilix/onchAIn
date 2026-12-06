/**
 * Tinybar / weibar / token unit conversions.
 *
 * Hedera uses tinybars (8 decimals) in Solidity/HAPI and weibars (18 decimals)
 * at RPC tx value/balance boundary. ABI arguments are not relay-rescaled.
 *
 * Source: https://docs.hedera.com/evm/differences/hbar-decimals
 */

// 1 tinybar = 10^10 weibars at the RPC boundary
const WEIBAR_PER_TINYBAR = 10_000_000_000n;

/**
 * Convert tinybars to RPC weibars for tx.value field.
 * @param {bigint} tinybars - Amount in tinybars (must be non-negative integer)
 * @returns {bigint} Amount in weibars
 */
export function tinybarToWeibar(tinybars) {
  if (typeof tinybars !== 'bigint') throw new TypeError('tinybars must be bigint');
  if (tinybars < 0n) throw new RangeError('tinybars must be non-negative');
  return tinybars * WEIBAR_PER_TINYBAR;
}

/**
 * Convert RPC weibars back to tinybars. Rejects non-integral conversions.
 * @param {bigint} weibars - Amount in weibars
 * @returns {bigint} Amount in tinybars
 */
export function weibarToTinybar(weibars) {
  if (typeof weibars !== 'bigint') throw new TypeError('weibars must be bigint');
  if (weibars < 0n) throw new RangeError('weibars must be non-negative');
  if (weibars % WEIBAR_PER_TINYBAR !== 0n) {
    throw new RangeError(`Non-integral tinybar conversion: ${weibars} weibars is not a whole number of tinybars`);
  }
  return weibars / WEIBAR_PER_TINYBAR;
}

/**
 * Format tinybars as human-readable HBAR string.
 * @param {bigint} tinybars
 * @returns {string} e.g. "1.50000000 HBAR"
 */
export function formatHbar(tinybars) {
  if (typeof tinybars !== 'bigint') throw new TypeError('tinybars must be bigint');
  const neg = tinybars < 0n;
  const abs = neg ? -tinybars : tinybars;
  const whole = abs / 100_000_000n;
  const frac = (abs % 100_000_000n).toString().padStart(8, '0');
  return `${neg ? '-' : ''}${whole}.${frac} HBAR`;
}

/**
 * Format token amount with decimals.
 * @param {bigint} amount - Smallest unit amount
 * @param {number} decimals - Token decimals
 * @param {string} symbol - Token symbol
 * @returns {string}
 */
export function formatToken(amount, decimals, symbol) {
  if (typeof amount !== 'bigint') throw new TypeError('amount must be bigint');
  const neg = amount < 0n;
  const abs = neg ? -amount : amount;
  const divisor = 10n ** BigInt(decimals);
  const whole = abs / divisor;
  const frac = (abs % divisor).toString().padStart(decimals, '0');
  return `${neg ? '-' : ''}${whole}.${frac} ${symbol}`;
}

/**
 * Compute minimum output from a quote with slippage bound.
 * @param {bigint} quotedOutput - Quoted output amount
 * @param {bigint} maxSlippageBps - Max slippage in basis points (100 = 1%)
 * @returns {bigint} Minimum acceptable output
 */
export function minOutputWithSlippage(quotedOutput, maxSlippageBps) {
  if (typeof quotedOutput !== 'bigint' || typeof maxSlippageBps !== 'bigint') {
    throw new TypeError('arguments must be bigint');
  }
  if (quotedOutput <= 0n) throw new RangeError('quotedOutput must be positive');
  if (maxSlippageBps <= 0n || maxSlippageBps > 10000n) {
    throw new RangeError('slippage must be 1-10000 bps');
  }
  return quotedOutput * (10000n - maxSlippageBps) / 10000n;
}

/**
 * Encode a single-hop SaucerSwap V2 path.
 * Path format: tokenIn(20B) || fee(3B big-endian) || tokenOut(20B) = 43 bytes.
 * @param {string} tokenIn - EVM address (0x-prefixed, 40 hex chars)
 * @param {number} fee - Fee tier (e.g. 3000)
 * @param {string} tokenOut - EVM address
 * @returns {string} Hex-encoded path (0x-prefixed, 86 hex chars)
 */
export function encodeSingleHopPath(tokenIn, fee, tokenOut) {
  // Validate addresses
  if (!/^0x[0-9a-fA-F]{40}$/.test(tokenIn)) throw new Error(`Invalid tokenIn: ${tokenIn}`);
  if (!/^0x[0-9a-fA-F]{40}$/.test(tokenOut)) throw new Error(`Invalid tokenOut: ${tokenOut}`);
  if (tokenIn.toLowerCase() === tokenOut.toLowerCase()) throw new Error('tokenIn === tokenOut');
  if (!Number.isInteger(fee) || fee <= 0 || fee > 1_000_000) throw new Error(`Invalid fee: ${fee}`);

  // 3 bytes big-endian for fee
  const feeHex = fee.toString(16).padStart(6, '0');
  return (tokenIn + feeHex + tokenOut.slice(2)).toLowerCase();
}

/**
 * Compute native ID's EVM alias (long-zero form).
 * @param {string} nativeId - e.g. "0.0.1183558"
 * @returns {string} EVM address (0x-prefixed)
 */
export function nativeIdToEvmAlias(nativeId) {
  const parts = nativeId.split('.');
  if (parts.length !== 3 || parts[0] !== '0' || parts[1] !== '0') {
    throw new Error(`Unsupported native ID format: ${nativeId}`);
  }
  const num = parseInt(parts[2], 10);
  if (!Number.isInteger(num) || num <= 0) throw new Error(`Invalid entity number: ${parts[2]}`);
  return '0x' + num.toString(16).padStart(40, '0');
}
