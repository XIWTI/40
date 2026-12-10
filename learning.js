"use strict";

const Squares = (() => {
  const all = Array.from({ length: 40 }, (_, index) => index + 1);
  const fastMs = 5000;
  const day = 86400000;
  const intervals = [0, 30000, 90000, 600000, day, 3 * day, 7 * day, 14 * day];
  const reviewGap = 4;

  function numbers(range) {
    const start = Number(range);
    return [1, 11, 21, 31].includes(start) ? all.slice(start - 1, start + 9) : [...all];
  }

  function shuffled(items, random = Math.random) {
    const result = [...items];
    for (let i = result.length - 1; i > 0; i--) {
      const j = Math.floor(random() * (i + 1));
      [result[i], result[j]] = [result[j], result[i]];
    }
    return result;
  }

  function blank() {
    return { square: {}, root: {}, serial: { square: 0, root: 0 }, best: {} };
  }

  function status(record) {
    if (!record?.attempts) return "new";
    if (!record.lastCorrect) return "weak";
    if (record.level >= 3 && record.fastStreak >= 3) return "known";
    return "learning";
  }

  function recordAnswer(data, direction, number, correct, ms, now = Date.now()) {
    const serial = ++data.serial[direction];
    const record = data[direction][number] ??= {
      attempts: 0, correct: 0, errors: 0, totalMs: 0, pace: 0,
      fastStreak: 0, level: 0, due: 0, lastPromotion: -reviewGap, lastCorrect: false, recent: []
    };
    const fast = correct && ms <= fastMs;
    record.attempts++;
    record.correct += Number(correct);
    record.errors += Number(!correct);
    record.totalMs += ms;
    record.pace = record.attempts === 1 ? ms : record.pace * 0.65 + ms * 0.35;
    record.lastCorrect = correct;
    record.fastStreak = fast ? record.fastStreak + 1 : 0;
    if (!fast) {
      record.level = correct ? Math.min(record.level, 1) : 0;
      record.due = now;
      if (!correct) record.lastPromotion = -reviewGap;
    } else {
      const spaced = serial - record.lastPromotion >= reviewGap;
      const due = now >= record.due;
      if (record.level === 0 || (record.level < 3 && (spaced || due)) || (record.level >= 3 && due)) {
        record.level = Math.min(record.level + 1, intervals.length - 1);
        record.lastPromotion = serial;
        record.due = now + intervals[record.level];
      }
    }
    record.recent.push({ serial, correct, ms });
    if (record.recent.length > 40) record.recent.shift();
    return record;
  }

  function needsWork(record) {
    return Boolean(record?.attempts && status(record) !== "known" &&
      (record.errors > 0 || record.pace > fastMs || record.recent.at(-1)?.ms > fastMs));
  }

  function priority(record, now = Date.now()) {
    if (!record) return 7;
    const errorRate = record.errors / record.attempts;
    const slowness = Math.min(record.pace / fastMs, 2);
    if (status(record) === "known" && record.due > now) return 0.4 + errorRate + slowness * 0.25;
    const overdue = record.due <= now ? 2 : 0;
    const latestError = record.lastCorrect ? 0 : 4;
    return 2 + overdue + latestError + errorRate * 5 + Math.min(record.errors, 5) * 0.4 + slowness * 2;
  }

  function weighted(items, weight, random) {
    const weights = items.map(weight);
    let draw = random() * weights.reduce((sum, value) => sum + value, 0);
    for (let i = 0; i < items.length; i++) {
      draw -= weights[i];
      if (draw < 0) return items[i];
    }
    return items.at(-1);
  }

  function createSession(mode, scope, data, random = Math.random) {
    const direction = mode === "reverse" ? "root" : "square";
    const adaptive = mode === "smart" || mode === "reverse" || mode === "errors";
    const targets = new Map(
      mode === "errors" ? scope.filter(number => needsWork(data.square[number])).map(number => [number, 0]) : []
    );
    const baseLimit = Math.min(20, scope.length + 4);
    const pending = new Map();
    const results = [];
    let deck = shuffled(scope, random);
    let current = null;

    function next(now = Date.now()) {
      if (current !== null) return current;
      const position = results.length;
      if (!adaptive) {
        if (!deck.length && mode === "speed") {
          deck = shuffled(scope, random);
          if (deck[0] === results.at(-1)?.number) deck.push(deck.shift());
        }
        current = deck.shift() ?? null;
        return current;
      }
      if (mode === "errors" ? !targets.size : position >= baseLimit && (!pending.size || position >= baseLimit + 8)) {
        return null;
      }
      const due = [...pending].filter(([, index]) => index <= position)
        .sort((a, b) => a[1] - b[1]);
      if (due.length) {
        current = due[0][0];
        pending.delete(current);
        return current;
      }
      const recent = new Set(results.slice(-(reviewGap - 1)).map(result => result.number));
      const available = scope.filter(number => !recent.has(number) && !pending.has(number));
      const pool = available.length ? available : scope.filter(number => !recent.has(number));
      const newTargets = mode === "errors" ? pool.filter(number => targets.has(number) && !pending.has(number)) : [];
      if (newTargets.length) {
        current = weighted(newTargets, number => priority(data[direction][number], now), random);
      } else {
        current = weighted(pool, number => priority(data[direction][number], now), random);
      }
      return current;
    }

    function answer(value, ms, now = Date.now()) {
      if (current === null) return null;
      const number = current;
      const expected = direction === "square" ? number ** 2 : number;
      const correct = value === expected;
      const result = { number, value, expected, correct, ms };
      results.push(result);
      recordAnswer(data, direction, number, correct, ms, now);
      const retryAt = results.length - 1 + reviewGap;
      if (mode === "errors" && (targets.has(number) || !correct)) {
        const streak = correct && ms <= fastMs ? targets.get(number) + 1 : 0;
        if (streak >= 2 && status(data.square[number]) === "known") targets.delete(number);
        else {
          targets.set(number, streak);
          pending.set(number, retryAt);
        }
      } else if (mode !== "errors" && adaptive && (!correct || ms > fastMs)) {
        pending.set(number, retryAt);
      }
      current = null;
      return result;
    }

    return {
      next, answer, results, direction, baseLimit,
      get remainingTargets() { return targets.size; }
    };
  }

  function statistics(data, scope) {
    const records = scope.map(number => data.square[number]).filter(Boolean);
    const totals = records.reduce((sum, record) => ({
      attempts: sum.attempts + record.attempts,
      correct: sum.correct + record.correct,
      ms: sum.ms + record.totalMs
    }), { attempts: 0, correct: 0, ms: 0 });
    const recent = records.flatMap(record => record.recent).sort((a, b) => b.serial - a.serial).slice(0, 40);
    const recentCorrect = recent.filter(answer => answer.correct).length;
    const learned = records.filter(record => status(record) === "known").length;
    const hardest = scope.filter(number => needsWork(data.square[number]))
      .sort((a, b) => priority(data.square[b]) - priority(data.square[a])).slice(0, 5);
    return {
      ...totals, checked: records.length, learned, hardest, recentCorrect, recentCount: recent.length,
      ready: records.length === scope.length && learned >= Math.ceil(scope.length * 0.9) &&
        recentCorrect / recent.length >= 0.9
    };
  }

  return { all, fastMs, blank, numbers, shuffled, status, needsWork, priority, createSession, statistics, recordAnswer };
})();

if (typeof module !== "undefined" && module.exports) module.exports = Squares;
