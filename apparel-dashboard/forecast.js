'use strict';

// Forecast quantities by warehouse and single SKU. The current stock is the
// only supply. Sell the oldest eligible units first, with no substitutions.
const StockForecast = (() => {
  const dayMs = 86400000;
  const bucketAges = [45, 135, 225, 318, 366];
  const dateString = day => new Date(day * dayMs).toISOString().slice(0, 10);
  function dayNumber(value) {
    const date = typeof value === 'string' ? value.slice(0, 10) : '';
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return null;
    const day = Date.parse(date + 'T00:00:00Z') / dayMs;
    return Number.isFinite(day) && dateString(day) === date ? day : null;
  }
  const stockKey = row => JSON.stringify([row.warehouse, row.sku]);
  const newPeriod = () => ({opening: 0, normal: 0, clearance: 0, existing: 0, closing: 0});

  function calculate(inventory, orders, {asOf, lookback, horizon, threshold, demandFactor}) {
    const cutoff = dayNumber(asOf);
    if (cutoff === null) return null;
    const historyStart = cutoff - lookback + 1;
    const history = new Map();
    let eligibleRows = 0;
    for (const order of orders) {
      if (order.status !== '已发货' || !(order.qty > 0) || !Number.isFinite(order.qty)) continue;
      const day = dayNumber(order.shippedAt);
      if (day === null || day < historyStart || day > cutoff) continue;
      const key = stockKey(order);
      history.set(key, (history.get(key) || 0) + order.qty);
      eligibleRows += 1;
    }

    const stock = new Map();
    let excludedRows = 0;
    for (const row of inventory) {
      if (dayNumber(row.asOf) !== cutoff || row.ages.length !== bucketAges.length ||
          !row.ages.every(qty => Number.isSafeInteger(qty) && qty >= 0)) {
        excludedRows += 1;
        continue;
      }
      if (!row.ages.some(qty => qty > 0)) continue;
      const key = stockKey(row);
      if (!stock.has(key)) stock.set(key, {sku: row.sku, warehouse: row.warehouse, ages: [0, 0, 0, 0, 0]});
      row.ages.forEach((qty, i) => { stock.get(key).ages[i] += qty; });
    }

    const start = new Date((cutoff + 1) * dayMs);
    const periods = Array.from({length: horizon}, (_, index) => {
      const first = Date.UTC(start.getUTCFullYear(), start.getUTCMonth() + index, 1) / dayMs;
      const last = Date.UTC(start.getUTCFullYear(), start.getUTCMonth() + index + 1, 1) / dayMs - 1;
      return {month: dateString(first).slice(0, 7), from: Math.max(cutoff + 1, first), to: last};
    });
    const details = [...stock].map(([key, row]) => {
      const remaining = [...row.ages];
      const historyQty = history.get(key) || 0;
      const dailyRate = historyQty / lookback * demandFactor;
      const initial = remaining.reduce((a, b) => a + b, 0);
      let expectedSold = 0;
      let balance = initial;
      const monthly = periods.map(period => {
        const result = {...newPeriod(), month: period.month, opening: balance};
        for (let day = period.from; day <= period.to && balance > 0; day += 1) {
          const elapsed = day - cutoff;
          for (let i = remaining.length - 1; i >= 0; i -= 1) {
            if (bucketAges[i] + elapsed < threshold) break;
            const qty = remaining[i];
            if (bucketAges[i] >= threshold) result.existing += qty;
            result.clearance += qty;
            balance -= qty;
            remaining[i] = 0;
          }
          const cumulativeDemand = Math.floor(dailyRate * elapsed + 1e-9);
          let demand = cumulativeDemand - expectedSold;
          expectedSold = cumulativeDemand;
          for (let i = remaining.length - 1; i >= 0 && demand > 0; i -= 1) {
            const sold = Math.min(demand, remaining[i]);
            remaining[i] -= sold;
            demand -= sold;
            balance -= sold;
            result.normal += sold;
          }
        }
        result.closing = balance;
        return result;
      });
      return {
        sku: row.sku, warehouse: row.warehouse, historyQty, dailyRate, initial, monthly,
        total: {
          opening: initial, normal: monthly.reduce((n, p) => n + p.normal, 0),
          clearance: monthly.reduce((n, p) => n + p.clearance, 0),
          existing: monthly.reduce((n, p) => n + p.existing, 0), closing: balance
        }
      };
    });
    const months = periods.map((period, i) => {
      const result = {...period, from: dateString(period.from), to: dateString(period.to), ...newPeriod()};
      for (const row of details) {
        for (const key of ['opening', 'normal', 'clearance', 'existing', 'closing']) result[key] += row.monthly[i][key];
      }
      return result;
    });
    return {details, months, historyStart: dateString(historyStart), eligibleRows, excludedRows};
  }
  return {calculate, dayNumber};
})();

if (typeof module !== 'undefined') module.exports = StockForecast;
