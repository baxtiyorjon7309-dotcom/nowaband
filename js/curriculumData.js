// Unified Full Test Library: 100 Full Listening Tests & 100 Full Reading Tests (Anonymized)
export const TOTAL_FULL_TESTS = 100;

const INTERNAL_AUDIO_KEYS = [];
for (const book of [12, 13, 14, 15, 16, 17, 18, 19]) {
  for (let test = 1; test <= 4; test++) {
    INTERNAL_AUDIO_KEYS.push(`C${book}_T${test}`);
  }
}

export const FULL_TESTS = Array.from({ length: TOTAL_FULL_TESTS }, (_, i) => {
  const num = i + 1;
  const id = `T${String(num).padStart(3, '0')}`;
  return {
    id,
    num,
    label: `Full Test ${num}`,
    shortLabel: `Test ${num}`,
    internalAudioKey: INTERNAL_AUDIO_KEYS[i] || null,
    listenDrill: num % 2 === 1 ? "L_CAM12_T1" : "L_CAM12_T2",
    readDrill: num % 2 === 1 ? "R_CAM12_T1" : "R_CAM12_T2"
  };
});

export function getFullTest(num) {
  const idx = Math.max(1, Math.min(TOTAL_FULL_TESTS, Number(num) || 1)) - 1;
  return FULL_TESTS[idx];
}

// Official IELTS Academic 40-question raw score -> Band Score tables
export function rawToBand(raw, section = 'reading') {
  const s = Math.max(0, Math.min(40, Math.round(raw)));
  if (s === 0) return 0.0;
  if (s <= 2) return 1.0;
  if (s === 3) return 2.0;
  if (s <= 5) return 2.5;
  if (s <= 7) return 3.0;
  if (s <= 9) return 3.5;
  if (s <= 12) return 4.0;
  if (section === 'listening') {
    if (s >= 39) return 9.0;
    if (s >= 37) return 8.5;
    if (s >= 35) return 8.0;
    if (s >= 32) return 7.5;
    if (s >= 30) return 7.0;
    if (s >= 26) return 6.5;
    if (s >= 23) return 6.0;
    if (s >= 18) return 5.5;
    if (s >= 16) return 5.0;
    return 4.5;
  }
  if (s >= 39) return 9.0;
  if (s >= 37) return 8.5;
  if (s >= 35) return 8.0;
  if (s >= 33) return 7.5;
  if (s >= 30) return 7.0;
  if (s >= 27) return 6.5;
  if (s >= 23) return 6.0;
  if (s >= 19) return 5.5;
  if (s >= 15) return 5.0;
  return 4.5;
}
