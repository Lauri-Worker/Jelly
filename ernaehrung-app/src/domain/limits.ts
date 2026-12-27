/**
 * Fachliche Grenzwerte. Quellen und Prüfstatus: docs/grenzwerte.md
 * Änderungen nur zusammen mit diesem Dokument und den Tests.
 */
export const LIMITS = {
  /** Nur für Erwachsene. */
  minAge: 18,
  /** Eingabegrenzen: fangen Tippfehler ab und sind keine medizinische Bewertung. */
  maxAge: 110,
  heightCm: { min: 120, max: 230 },
  weightKg: { min: 30, max: 350 },
  /** Unter diesem BMI gilt ein Erwachsener als untergewichtig. */
  underweightBmi: 18.5,
  /** Kleinster sinnvoller Abstand zwischen aktuellem Gewicht und Zielgewicht. */
  minTargetDifferenceKg: 0.5,
  /** Größter Abstand zum Verbrauch, nach unten wie nach oben. */
  maxDailyDeficitKcal: 500,
  maxDailySurplusKcal: 500,
  /** Spielraum beim Ziel „Gewicht halten“, weil jede Formel nur schätzt. */
  maintainLeewayKcal: 200,
  /** Unter diese Tagesziele geht die App nie. */
  minDailyKcal: { female: 1200, male: 1500, average: 1500 },
  /** Altersbereich, an dem die Formel entwickelt wurde. */
  formulaAge: { min: 19, max: 78 },
  /** Einstellbare Anteile an der Energie in Prozent. Eiweiß ist der Rest. */
  carbsPercent: { min: 45, max: 60 },
  fatPercent: { min: 20, max: 35 },
  proteinPercent: { min: 10, max: 35 },
} as const;
