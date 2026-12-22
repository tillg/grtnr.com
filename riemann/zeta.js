/* Riemannsche Zeta-Funktion, berechnet mit der Euler-Maclaurin-Formel.
   Zeta.zeta(sigma, t) -> [Realteil, Imaginärteil], gedacht für sigma >= -4 und |t| <= 50.
   Rechts von sigma = 1 ist das der Wert der Summe, sonst der Wert der Fortsetzung. */
(function () {
  "use strict";

  // Bernoulli-Zahlen B2, B4, ... geteilt durch (2k)!
  const B = [1 / 6, -1 / 30, 1 / 42, -1 / 30, 5 / 66, -691 / 2730, 7 / 6, -3617 / 510,
    43867 / 798, -174611 / 330, 854513 / 138, -236364091 / 2730, 8553103 / 6, -23749461029 / 870];
  const COEF = [];
  for (let k = 0, f = 1; k < B.length; k++) {
    f *= (2 * k + 1) * (2 * k + 2);
    COEF.push(B[k] / f);
  }
  const LN = [0];
  for (let n = 1; n <= 200; n++) LN.push(Math.log(n));

  function zeta(sigma, t) {
    t = t || 0;
    // direkt am Pol: ein kleines Stück danebentreten, damit nie NaN entsteht
    if (Math.abs(sigma - 1) < 1e-9 && Math.abs(t) < 1e-9) sigma = 1 + 1e-9;

    const N = Math.min(200, 16 + Math.ceil(Math.abs(t) * 0.6));
    let re = 0, im = 0;
    for (let n = 1; n < N; n++) {
      const r = Math.exp(-sigma * LN[n]), a = -t * LN[n];
      re += r * Math.cos(a);
      im += r * Math.sin(a);
    }

    // N^-s
    const r = Math.exp(-sigma * LN[N]), a = -t * LN[N];
    const pr = r * Math.cos(a), pi = r * Math.sin(a);

    // Restintegral N^(1-s)/(s-1) und halber Randterm
    const dr = sigma - 1, d2 = dr * dr + t * t;
    re += N * (pr * dr + pi * t) / d2 + pr / 2;
    im += N * (pi * dr - pr * t) / d2 + pi / 2;

    // Korrekturen: B2k/(2k)! * s(s+1)...(s+2k-2) * N^(-s-2k+1)
    let qr = (sigma * pr - t * pi) / N, qi = (sigma * pi + t * pr) / N;
    for (let k = 0; k < COEF.length; k++) {
      re += COEF[k] * qr;
      im += COEF[k] * qi;
      for (let j = 2 * k + 1; j <= 2 * k + 2; j++) {
        const x = (qr * (sigma + j) - qi * t) / N;
        qi = (qi * (sigma + j) + qr * t) / N;
        qr = x;
      }
    }
    return [re, im];
  }

  window.Zeta = { zeta };
})();
