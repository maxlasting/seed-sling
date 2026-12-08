export const blastTypes = {
  fire: {
    radius: 154, power: 48, push: 15, lift: 8, rockDamage: 1, pitch: 1,
    ring: '#ffc478', core: '#fff5c3', sparks: '#ff9d4e',
  },
  shatter: {
    radius: 132, power: 46, push: 15, lift: 8, rockDamage: 2.15, pitch: .83,
    ring: '#cfb6ff', core: '#f7eaff', sparks: '#a580f7',
  },
  gust: {
    radius: 178, power: 24, push: 17, lift: 22, rockDamage: 1, pitch: 1.42,
    ring: '#82e8da', core: '#e2fff9', sparks: '#73cafa',
  },
  aurora: {
    radius: 145, power: 42, push: 15, lift: 8, rockDamage: 1, pitch: .72,
    ring: '#a6f8e4', core: '#ffeaff', sparks: '#e799f3',
  },
} as const;

export type BlastKind = keyof typeof blastTypes;
export type PodBlast = Exclude<BlastKind, 'aurora'>;
