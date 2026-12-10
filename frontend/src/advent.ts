// Ported from NeonPlan 3D 4.1.2 (MIT, Mastershort): the Advent candle count of a day.

/**
 * How many Advent candles burn on a day: one more each Sunday of Advent (the fourth is the Sunday before Christmas),
 * all four until 6 January, none for the rest of the year.
 */
export function adventCandles(day: Date = new Date()): number {
  const y = day.getFullYear();
  const m = day.getMonth();
  if (m === 0 && day.getDate() <= 6) return 4;
  if (m < 10) return 0;
  const today = new Date(y, m, day.getDate()).getTime();
  // the fourth Sunday of Advent: the last Sunday before 25 December (24 December when that is a Sunday)
  const dec24 = new Date(y, 11, 24);
  const fourth = new Date(y, 11, 24 - dec24.getDay()).getTime();
  const week = 7 * 24 * 3600 * 1000;
  let n = 0;
  // a week of daylight-saving drift cannot happen between late November and December, so plain weeks are exact
  for (let k = 1; k <= 4; k++) if (today >= fourth - (4 - k) * week - 3600 * 1000) n = k;
  return n;
}
