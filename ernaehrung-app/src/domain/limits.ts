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
} as const;
