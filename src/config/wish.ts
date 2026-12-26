export const wish = {
  guardians: [
    { radiusPx: 24, band: 0x65b6ac, tail: 0x408d88, crown: 'moon' },
    { radiusPx: 27, band: 0xa694d1, tail: 0x8170b0, crown: 'star' },
    { radiusPx: 32, band: 0xd85b59, tail: 0xaf4149, crown: 'royal' },
    { radiusPx: 27, band: 0x7ba6d6, tail: 0x547fb0, crown: 'star' },
    { radiusPx: 24, band: 0xe49a71, tail: 0xbf704c, crown: 'moon' },
  ],
  spacingPx: 112,
  durationS: 7,
  transitionS: 0.9,
  staggerS: 0.15,
  waveS: 1.85,
  starS: 2.05,
  starDelayS: 0.24,
  calmFadeS: 0.22,
  blessingS: 1.65,
} as const;
