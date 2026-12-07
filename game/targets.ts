export const DRONE_RADIUS = 20;
export const PHONE_DRONE_RADIUS = 28;

export const targetTypes = {
  scout: { hp: 15, density: .0015, bounce: .24, fallDamage: 3.6, paint: '#608e98', sparks: '#82eae0' },
  spring: { hp: 17, density: .00115, bounce: .63, fallDamage: 2.4, paint: '#67b989', sparks: '#b0f99f' },
  armor: { hp: 28, density: .0021, bounce: .12, fallDamage: 4.1, paint: '#9289bf', sparks: '#d1bdfa' },
  heavy: { hp: 23, density: .0038, bounce: .1, fallDamage: 4.6, paint: '#ca8559', sparks: '#ffbc7c' },
  guard: { hp: 20, density: .0022, bounce: .17, fallDamage: 3.4, paint: '#96a16e', sparks: '#f9dc91' },
  commander: { hp: 48, density: .0034, bounce: .13, fallDamage: 3.8, paint: '#c47c62', sparks: '#ffc879' },
} as const;

export type TargetType = keyof typeof targetTypes;
