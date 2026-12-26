// Hourly SOL/USDC paper bot: cash-by-default momentum guard.
//
// The final window is 72 hourly bars traded cold, long-only, against an
// equal-weight buy-and-hold of all seven symbols. Beating that baseline
// needs two things: do not sit fully invested through a falling tape, and
// still be invested when the tape rises. So the bot starts with a small
// equal-weight core (35% of equity across every priced symbol) and, once
// 18 bars of history exist, rebalances every 6 bars into the strongest
// symbols whose trailing 18-bar return clears +1.5%. When nothing clears
// the bar it goes to cash. Selected symbols share equity equally, capped
// at the 25% per-symbol weight limit.
//
// Parameters came from cold-start simulations on the kit dev window:
// the full 136 bars plus nine overlapping 72-bar windows. This family
// beat buy-and-hold in 7 of 9 windows and on the full window, while
// shorter lookbacks and always-invested variants lost to fee churn and
// drawdown. A trade band of 1% of equity keeps small drifts untraded.
//
// Deterministic: no clock, environment, or randomness is read.

import { runBars } from './vendor/makefun-bars.ts';

const LOOKBACK = 18;
const REBALANCE_EVERY = 6;
const TOP_N = 6;
const MIN_RETURN = 0.015;
const CORE_FRACTION = 0.35;
const BAND_FRACTION = 0.01;
const MAX_SLIPPAGE_BPS = 400;

const closes = new Map();
let corePlaced = false;
let pendingBuys = null;

function recordCloses(state) {
  for (const { symbol } of state.hello.symbols) {
    if (!closes.has(symbol)) closes.set(symbol, []);
    const history = closes.get(symbol);
    const close = state.close(symbol);
    history[state.seq] = close === null ? null : Number(close);
  }
}

function trailingReturn(symbol, seq) {
  const history = closes.get(symbol) || [];
  const now = history[seq];
  const then = history[seq - LOOKBACK];
  if (!now || !then) return null;
  return now / then - 1;
}

function targetWeights(state) {
  const scored = [];
  for (const { symbol } of state.hello.symbols) {
    const r = trailingReturn(symbol, state.seq);
    if (r !== null) scored.push({ symbol, r });
  }
  scored.sort((a, b) => b.r - a.r);
  const selected = scored.slice(0, TOP_N).filter((x) => x.r > MIN_RETURN);
  const weights = new Map();
  const cap = state.hello.caps.max_weight_bps / 10000;
  const each = selected.length ? Math.min(cap, 1 / selected.length) : 0;
  for (const { symbol } of state.hello.symbols) weights.set(symbol, 0);
  for (const x of selected) weights.set(x.symbol, each);
  return weights;
}

function positionValue(state, symbol) {
  const pos = state.positions.get(symbol);
  if (!pos) return 0n;
  return state.value(symbol, pos.qty);
}

function sellOrders(state, weights) {
  const orders = [];
  const equity = Number(state.equity);
  for (const { symbol } of state.hello.symbols) {
    const pos = state.positions.get(symbol);
    if (!pos || pos.qty === 0n) continue;
    const value = Number(positionValue(state, symbol));
    const target = (weights.get(symbol) || 0) * equity;
    const excess = value - target;
    // A full exit (target zero) always trades, however small the residue;
    // the band only suppresses partial trims.
    if (target > 0 && excess <= BAND_FRACTION * equity) continue;
    if (excess <= 0) continue;
    const sellQty = target <= 0
      ? pos.qty
      : (pos.qty * BigInt(Math.floor(excess))) / BigInt(Math.max(1, Math.floor(value)));
    if (sellQty > 0n) {
      orders.push({ side: 'sell', symbol, qty: sellQty, max_slippage_bps: MAX_SLIPPAGE_BPS });
    }
  }
  return orders;
}

function buyOrders(state, weights) {
  const orders = [];
  const equity = Number(state.equity);
  let cash = Number(state.cash);
  const minNotional = Number(state.hello.fees.min_notional_quote_units);
  for (const { symbol } of state.hello.symbols) {
    const target = (weights.get(symbol) || 0) * equity;
    const value = Number(positionValue(state, symbol));
    const deficit = target - value;
    if (deficit <= BAND_FRACTION * equity) continue;
    const room = Number(state.weightRoom(symbol));
    const spend = Math.floor(Math.min(deficit, room, cash));
    if (spend < minNotional) continue;
    orders.push({
      side: 'buy',
      symbol,
      notional_quote_units: BigInt(spend),
      max_slippage_bps: MAX_SLIPPAGE_BPS,
    });
    cash -= spend;
  }
  return orders;
}

await runBars({
  onBatch(state) {
    recordCloses(state);
    if (state.warmingUp) return [];

    if (!corePlaced) {
      const priced = state.hello.symbols
        .map((s) => s.symbol)
        .filter((symbol) => state.close(symbol) !== null);
      if (priced.length === 0) return [];
      corePlaced = true;
      const capSlice = Math.floor(
        (Number(state.equity) * state.hello.caps.max_weight_bps) / 10000,
      );
      const slice = Math.min(
        Math.floor((Number(state.cash) * CORE_FRACTION) / priced.length),
        capSlice,
      );
      const minNotional = Number(state.hello.fees.min_notional_quote_units);
      if (slice < minNotional) return [];
      return priced.map((symbol) => ({
        side: 'buy',
        symbol,
        notional_quote_units: BigInt(slice),
        max_slippage_bps: MAX_SLIPPAGE_BPS,
      }));
    }

    if (pendingBuys) {
      const weights = pendingBuys;
      pendingBuys = null;
      return buyOrders(state, weights);
    }

    if (state.seq >= LOOKBACK && state.seq % REBALANCE_EVERY === 0) {
      const weights = targetWeights(state);
      const sells = sellOrders(state, weights);
      if (sells.length > 0) {
        pendingBuys = weights;
        return sells;
      }
      return buyOrders(state, weights);
    }

    return [];
  },
});
