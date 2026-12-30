/** Drops control and invisible characters (used to spoof names or leave them blank), keeps ZWJ / ZWNJ inside words. */
export const cleanText = (value: string) =>
  value
    .normalize('NFC')
    .replace(/[\r\n\t]+/g, ' ')
    // The last four are blank although Unicode calls them letters.
    .replace(/(?![\u200c\u200d])[\p{Cc}\p{Cf}\p{Cs}]|[\u115f\u1160\u3164\uffa0]/gu, '')
    .replace(/\s+/g, ' ')
    .trim()
