// Small pure text helpers shared by matching code. No AI, no database.

/** Text folded for matching: accents removed ("Türkiye" -> "turkiye") and lower case. Callers trim when they need to. */
export const foldText = (text: string) => text.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase();
