/* The church year as Presbyterians (PC(USA), Book of Common Worship 2018 / Revised Common Lectionary) keep it:
 * the seasons and the principal days and Sundays, not the full Roman sanctoral calendar.
 * ChurchYear.season(date) -> 'Advent' | 'Christmas' | 'Season after Epiphany' | 'Lent' | 'Holy Week' | 'Easter' |
 *                            'Season after Pentecost'
 * ChurchYear.days(fromDate, count) -> the next `count` observances on or after fromDate: [{ name, date }]
 * Dates are local calendar days (no times). Works in browsers and Node. */
(function (root) {
  'use strict';
  var DAY = 86400000;
  function d(y, m, day) { return new Date(y, m, day); }            // m: 0-11
  function add(date, n) { return new Date(date.getFullYear(), date.getMonth(), date.getDate() + n); }
  function sundayOnOrAfter(date) { return add(date, (7 - date.getDay()) % 7); }
  /** Western Easter (Anonymous Gregorian algorithm). */
  function easter(y) {
    var a = y % 19, b = Math.floor(y / 100), c = y % 100, dd = Math.floor(b / 4), e = b % 4, f = Math.floor((b + 8) / 25);
    var g = Math.floor((b - f + 1) / 3), h = (19 * a + b - dd - g + 15) % 30, i = Math.floor(c / 4), k = c % 4;
    var l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451);
    var month = Math.floor((h + l - 7 * m + 114) / 31), day = ((h + l - 7 * m + 114) % 31) + 1;
    return d(y, month - 1, day);
  }
  function advent1(y) { return sundayOnOrAfter(d(y, 10, 27)); }       // Sunday Nov 27 - Dec 3
  var ORD = ['First', 'Second', 'Third', 'Fourth', 'Fifth'];

  /** Every observance in calendar year y. */
  function year(y) {
    var E = easter(y), A1 = advent1(y), out = [];
    var push = function (name, date) { out.push({ name: name, date: date }); };
    // Christmas cycle that falls in January
    push('Epiphany of the Lord', d(y, 0, 6));
    push('Baptism of the Lord', add(d(y, 0, 6), 7 - d(y, 0, 6).getDay() || 7));   // the Sunday after Jan 6
    // Easter cycle
    var ash = add(E, -46);
    push('Transfiguration of the Lord', add(ash, -3));                // the Sunday before Ash Wednesday
    push('Ash Wednesday', ash);
    for (var i = 0; i < 5; i++) push(ORD[i] + ' Sunday in Lent', add(ash, 4 + 7 * i));
    push('Palm/Passion Sunday', add(E, -7));
    push('Maundy Thursday', add(E, -3));
    push('Good Friday', add(E, -2));
    push('Easter Sunday', E);
    push('Ascension of the Lord', add(E, 39));
    push('Day of Pentecost', add(E, 49));
    push('Trinity Sunday', add(E, 56));
    // autumn
    push('World Communion Sunday', sundayOnOrAfter(d(y, 9, 1)));     // first Sunday in October
    var oct31 = d(y, 9, 31);
    push('Reformation Sunday', add(oct31, -oct31.getDay()));          // last Sunday in October
    push("All Saints' Day", d(y, 10, 1));
    var nov1 = d(y, 10, 1);
    push('Thanksgiving Day', add(nov1, ((4 - nov1.getDay() + 7) % 7) + 21));   // fourth Thursday in November
    push('Christ the King', add(A1, -7));                              // Reign of Christ, the Sunday before Advent
    // Advent and Christmas
    for (i = 0; i < 4; i++) push(ORD[i] + ' Sunday of Advent', add(A1, 7 * i));
    push('Christmas Eve', d(y, 11, 24));
    push('Christmas Day', d(y, 11, 25));
    out.sort(function (p, q) { return p.date - q.date; });
    return out;
  }
  function midnight(date) { return d(date.getFullYear(), date.getMonth(), date.getDate()); }
  function days(from, count) {
    var t = midnight(from), y = t.getFullYear();
    var all = year(y).concat(year(y + 1)).filter(function (o) { return o.date >= t; });
    // Christmas Eve 4th Advent clash: when Dec 24 is a Sunday both are kept; nothing to merge
    return all.slice(0, count || 3);
  }
  function season(date) {
    var t = midnight(date), y = t.getFullYear(), E = easter(y), ash = add(E, -46);
    if (t >= advent1(y) && t < d(y, 11, 24)) return 'Advent';
    if (t >= d(y, 11, 24) || t < d(y, 0, 6)) return 'Christmas';
    if (t < ash) return 'Season after Epiphany';
    if (t < add(E, -7)) return 'Lent';
    if (t < E) return 'Holy Week';
    if (t <= add(E, 49)) return 'Easter';
    return 'Season after Pentecost';
  }
  function between(a, b) { return Math.round((midnight(b) - midnight(a)) / DAY); }
  var api = { easter: easter, year: year, days: days, season: season, between: between };
  if (typeof module === 'object' && module.exports) module.exports = api; else root.ChurchYear = api;
})(this);
