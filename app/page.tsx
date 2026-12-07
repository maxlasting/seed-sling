import type { Metadata } from 'next';
import SeedSling from './web-game';

const icon = '/seed-mark.svg';
const title = '种子突击队 · Seed Sling | 弹弓物理解谜游戏';
const description = '拖动弹弓发射种子，打断梁柱引发坍塌，击倒巡逻机。体验六个章节、120 个物理解谜关卡，支持电脑、手机和平板。';

export const metadata: Metadata = {
  title,
  description,
  keywords: ['种子突击队', 'Seed Sling', '弹弓游戏', '物理解谜', '闯关小游戏', '在线游戏'],
  icons: { icon },
  openGraph: { title, description, type: 'website', locale: 'zh_CN' },
};

export default function Page() {
  return <SeedSling icon={icon} />;
}
