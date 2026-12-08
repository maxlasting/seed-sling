import type { Ammo, Material } from './levels';
import type { PodBlast } from './explosions';
import type { TargetType } from './targets';

type Formation =
  | { kind: 'target'; x: number; type: TargetType }
  | { kind: 'ledge'; x: number; height: number; type: TargetType; material: Material }
  | { kind: 'tower'; x: number; height: number; top: TargetType; bottom?: TargetType; material: Material }
  | { kind: 'screen'; x: number; height: number; material: Material }
  | { kind: 'pod'; x: number; blast: PodBlast }
  | { kind: 'bumper'; x: number };

type Mission = { name: string; field: Formation[]; lesson?: string; ammo?: Ammo[] };

const bot = (x: number, type: TargetType = 'scout'): Formation => ({ kind: 'target', x, type });
const ledge = (x: number, height: number, type: TargetType = 'scout', material: Material = 'wood'): Formation => ({ kind: 'ledge', x, height, type, material });
const tower = (x: number, height: number, top: TargetType = 'scout', bottom?: TargetType, material: Material = 'wood'): Formation => ({ kind: 'tower', x, height, top, bottom, material });
const screen = (x: number, height: number, material: Material = 'wood'): Formation => ({ kind: 'screen', x, height, material });
const pod = (x: number, blast: PodBlast = 'fire'): Formation => ({ kind: 'pod', x, blast });
const bumper = (x: number): Formation => ({ kind: 'bumper', x });
const mission = (name: string, ...field: Formation[]): Mission => ({ name, field });
const lesson = (name: string, text: string, ...field: Formation[]): Mission => ({ name, field, lesson: text });
const grasslandWing: Ammo[] = ['seed', 'wing', 'seed'];
const grasslandStone: Ammo[] = ['seed', 'wing', 'stone', 'stone'];

export const chapterFocus = [
  '瞄准、爆爆果与盾卫机',
  '疾风冲刺与连锁爆炸',
  '裂岩果与装甲工事',
  '风爆果与重型机',
  '混合连锁与弹力垫',
  '混合连锁与首领机',
];

export const campaign: Mission[][] = [
  [
    { ...lesson('草原第一发', '向左拖动种子，沿白点瞄准', bot(630)), ammo: ['seed', 'seed'] },
    { ...lesson('疾风初试', '疾风种飞行中可点按冲刺，瞄准橙色爆爆果', pod(537), ledge(620, 54)), ammo: ['wing', 'seed'] },
    { ...lesson('弹簧哨兵', '绿色弹簧机耐摔，瞄准它的身体', screen(548, 72), bot(635, 'spring')), ammo: grasslandWing },
    { ...mission('草地双哨', bot(601), pod(657), bot(755, 'spring'), screen(696, 58, 'glass')), ammo: grasslandWing },
    { ...lesson('岩壳破门', '用紫色岩壳种打碎岩柱', screen(580, 84, 'rock'), bot(676)), ammo: ['stone', 'stone', 'seed', 'wing'] },
    { ...lesson('玻璃装甲哨', '玻璃容易碎，岩壳种适合对付装甲机', screen(591, 87, 'glass'), bot(674, 'armor')), ammo: grasslandStone },
    { ...mission('两层守卫', tower(765, 76, 'scout', 'spring')), ammo: grasslandStone },
    { ...lesson('重型哨塔', '打倒橙色重型机，让它砸向下方', screen(568, 56, 'glass'), tower(805, 83, 'heavy', 'scout')), ammo: grasslandStone },
    { ...mission('屋顶观察员', tower(755, 96, 'armor'), bot(575, 'spring')), ammo: grasslandStone },
    { ...lesson('爆芽试射', '红色爆芽种撞上障碍时会炸开', screen(620, 76, 'glass'), bot(690, 'spring'), bot(751)), ammo: ['burst', 'seed', 'wing', 'stone'] },
    mission('迎风木塔', tower(733, 105, 'spring', 'scout'), pod(854), bot(940)),
    mission('矮门长坡', screen(624, 72), bot(729, 'armor'), ledge(929, 92)),
    mission('双层窗', screen(575, 88, 'glass'), tower(783, 82, 'heavy', 'spring')),
    mission('三处巡逻', bot(575), ledge(729, 110, 'armor'), bot(941, 'spring')),
    lesson('盾卫拦路', '盾卫机挡正面，用岩壳种破盾或从上面打', bot(615, 'guard'), tower(861, 90, 'spring', 'scout', 'glass')),
    mission('高塔与前哨', bot(575, 'guard'), tower(793, 122, 'heavy', 'scout')),
    mission('破窗入营', screen(606, 112, 'glass'), tower(821, 78, 'spring', 'armor'), bot(998)),
    mission('双塔哨线', tower(649, 82, 'heavy'), tower(925, 112, 'armor', 'guard')),
    mission('草原巡逻网', bot(575, 'spring'), tower(747, 115, 'heavy', 'scout'), ledge(976, 65, 'armor')),
    mission('木梁总哨', tower(638, 108, 'spring', 'guard', 'glass'), pod(805), tower(950, 130, 'heavy', 'armor')),
  ],
  [
    { ...lesson('疾风试飞', '疾风种飞起来后，轻点战场冲刺', ledge(772, 60), bot(994)), ammo: ['wing', 'wing', 'seed', 'seed'] },
    mission('追上海岸哨', screen(674, 68, 'glass'), bot(779), ledge(976, 86)),
    lesson('弹簧巡逻机', '绿色巡逻机耐摔，直接命中更有效', bot(598, 'spring'), bot(861)),
    lesson('点亮爆爆果', '撞到橙色爆爆果，引爆周围巡逻机', pod(650), bot(564), bot(752), bot(813)),
    mission('浪头高塔', tower(797, 106, 'spring', 'scout'), bot(1001)),
    mission('港口玻璃棚', tower(704, 80, 'scout', 'spring', 'glass'), pod(904), bot(1008, 'guard')),
    { ...mission('海面双跳', ledge(606, 85, 'spring'), ledge(905, 116, 'spring')), ammo: ['wing', 'seed', 'wing', 'stone'] },
    { ...lesson('果火接力', '击中一颗爆爆果，让爆炸接力引燃另外两颗', pod(607), pod(728), pod(845), bot(550), bot(946, 'spring')), ammo: ['wing', 'seed', 'wing', 'burst'] },
    mission('潮水下的守卫', screen(546, 85), tower(763, 115, 'spring', 'scout'), bot(975)),
    mission('贴地冲刺', pod(654), bot(550, 'spring'), ledge(811, 110), bot(993)),
    mission('浪尖警戒', ledge(611, 75), tower(884, 120, 'spring', 'scout', 'glass')),
    mission('双火花栈道', pod(568), bot(655, 'spring'), pod(790), ledge(882, 75), bot(1005)),
    mission('码头两道门', screen(567, 114, 'glass'), tower(746, 88, 'scout', 'spring'), tower(988, 100)),
    mission('潮汐掩护', tower(657, 86, 'spring', 'guard'), pod(851), bot(973, 'spring')),
    mission('远岬风线', bot(550), ledge(761, 134, 'spring'), tower(983, 84, 'scout', 'spring')),
    mission('连锁灯塔', pod(557), pod(693), tower(823, 125, 'spring', 'scout'), bot(1009)),
    mission('双层回潮', ledge(550, 73), tower(640, 105, 'spring', 'scout', 'glass'), tower(947, 131, 'spring', 'scout')),
    mission('远端玻璃库', ledge(550, 66), screen(589, 107, 'glass'), bot(687, 'spring'), pod(831), ledge(972, 105, 'spring')),
    mission('海岸警报', ledge(550, 90, 'spring'), tower(659, 96, 'spring', 'scout'), pod(824), tower(976, 112, 'spring', 'scout', 'glass')),
    mission('风暴港口', ledge(492, 122, 'armor', 'rock'), tower(649, 112, 'spring', 'scout'), pod(775), pod(891), tower(1000, 142, 'spring', 'guard')),
  ],
  [
    { ...lesson('岩壳开路', '岩壳种擅长撞碎岩柱', screen(602, 111, 'rock'), bot(684), ledge(889, 84)), ammo: ['stone', 'stone', 'seed', 'stone'] },
    lesson('装甲号哨兵', '紫色装甲机怕岩壳种与坠落', bot(671, 'armor'), ledge(879, 70)),
    lesson('岩柱双线', '紫色裂岩果的爆炸能打碎附近的岩柱', pod(513, 'shatter'), screen(585, 88, 'rock'), bot(692, 'armor'), bot(915)),
    mission('峡谷落石', tower(735, 116, 'armor', 'scout', 'rock'), pod(942), bot(1024)),
    mission('斜照碉堡', ledge(554, 85, 'spring'), screen(722, 116, 'rock'), bot(827, 'armor'), bot(985)),
    mission('轻重选择', tower(638, 79, 'scout', 'scout', 'glass'), ledge(911, 103, 'armor', 'rock')),
    { ...mission('岩门果阵', screen(545, 81, 'rock'), pod(625, 'shatter'), bot(759, 'armor'), bot(986, 'spring')), ammo: ['stone', 'wing', 'seed', 'burst'] },
    mission('断层望台', ledge(635, 110, 'armor', 'rock'), tower(905, 78, 'scout', 'spring')),
    mission('高崖脚下', bot(550, 'spring'), tower(735, 128, 'armor', 'scout', 'rock'), bot(982, 'armor')),
    mission('玻璃穿甲', screen(557, 100, 'glass'), pod(674), tower(811, 97, 'armor', 'scout'), bot(1010)),
    mission('软硬双塔', tower(630, 93, 'spring', 'scout', 'glass'), tower(921, 106, 'armor', 'armor', 'rock')),
    mission('深处小队', screen(530, 101, 'rock'), bot(643, 'armor'), ledge(816, 116, 'spring'), bot(1019, 'armor')),
    mission('峡谷引线', pod(555), pod(680, 'shatter'), bot(776, 'armor'), tower(946, 104, 'armor', 'scout')),
    mission('坡上装甲', ledge(550, 78, 'armor'), screen(698, 105, 'rock'), tower(876, 126, 'armor', 'spring')),
    mission('石梁关口', tower(651, 97, 'armor', 'armor', 'rock'), ledge(905, 149, 'armor', 'rock')),
    mission('岩脊警戒', bot(550, 'spring'), tower(718, 120, 'armor', 'armor', 'rock'), tower(988, 82, 'scout')),
    mission('崩落峡道', tower(624, 115, 'armor', 'spring'), pod(825), tower(985, 121, 'armor', 'armor', 'rock')),
    mission('三重哨线', ledge(550, 74, 'armor'), tower(746, 108, 'armor', 'spring', 'rock'), ledge(987, 120, 'armor')),
    mission('岩壳试炼', ledge(550, 89, 'spring'), screen(622, 123, 'rock'), tower(724, 123, 'armor', 'armor', 'rock'), pod(901), bot(1011, 'spring')),
    mission('峡谷要塞', ledge(485, 145, 'armor', 'rock'), tower(650, 107, 'armor', 'spring', 'rock'), pod(773), pod(884, 'shatter'), tower(1000, 142, 'guard', 'armor', 'rock')),
  ],
  [
    lesson('重机登场', '橙色重型机砸下来，能撞坏下方结构', tower(745, 111, 'heavy', 'scout'), pod(929), bot(1025)),
    lesson('林下果火', '青色风爆果会把附近的梁柱和巡逻机掀飞', pod(565), pod(690, 'gust'), tower(835, 94, 'heavy', 'spring')),
    mission('重型下坡', ledge(590, 98, 'heavy'), pod(695, 'gust'), tower(903, 88, 'scout', 'armor')),
    mission('坠落接力', tower(656, 132, 'heavy', 'spring'), pod(830), tower(983, 96, 'armor')),
    mission('树影双门', screen(533, 95, 'rock'), bot(635, 'armor'), tower(823, 100, 'heavy', 'scout'), bot(1008, 'spring')),
    { ...mission('两棵爆爆果', pod(604), pod(731, 'gust'), bot(550), bot(812, 'armor'), ledge(977, 86, 'heavy')), ammo: ['stone', 'seed', 'wing', 'stone', 'burst'] },
    mission('吊桥之下', tower(647, 126, 'heavy', 'armor', 'rock'), tower(945, 90, 'spring', 'scout', 'glass')),
    mission('林间重阵', bot(554, 'heavy'), pod(660), tower(862, 127, 'heavy', 'armor'), bot(1030)),
    mission('暮色落点', ledge(573, 115, 'heavy'), tower(798, 128, 'heavy', 'spring'), ledge(1008, 61, 'armor')),
    mission('断桥回声', tower(637, 109, 'heavy', 'armor', 'glass'), pod(810), tower(961, 120, 'heavy', 'scout')),
    mission('微光夹击', screen(536, 97), tower(687, 125, 'heavy', 'armor'), bot(868, 'spring'), ledge(1002, 107, 'armor')),
    mission('前后两线', tower(608, 91, 'heavy', 'scout'), pod(808), tower(966, 146, 'heavy', 'armor', 'rock')),
    mission('林中工事', ledge(550, 83, 'armor'), tower(735, 144, 'heavy', 'spring', 'rock'), tower(990, 108, 'armor')),
    mission('连锁风声', pod(569), pod(700, 'gust'), tower(844, 134, 'heavy', 'armor'), bot(1018, 'heavy')),
    mission('双塔重装', tower(629, 120, 'heavy', 'armor', 'rock'), tower(939, 133, 'heavy', 'armor', 'rock')),
    mission('雾里火线', screen(551, 103, 'glass'), pod(679), tower(828, 114, 'heavy', 'armor'), ledge(1013, 114, 'heavy')),
    mission('山林高差', tower(593, 84, 'heavy', 'spring'), tower(844, 153, 'heavy', 'armor', 'rock'), bot(1033, 'armor')),
    mission('重机坠阵', tower(648, 141, 'heavy', 'armor'), pod(810), tower(979, 121, 'heavy', 'armor')),
    mission('松林伏守', bot(550, 'armor'), tower(737, 136, 'heavy', 'heavy', 'rock'), tower(981, 110, 'heavy', 'spring')),
    mission('暮林总营', ledge(470, 168, 'armor', 'rock'), tower(644, 142, 'heavy', 'armor', 'rock'), pod(772, 'gust'), pod(882, 'shatter'), tower(1000, 150, 'heavy', 'guard', 'rock')),
  ],
  [
    { ...lesson('爆芽试射', '爆芽种撞上障碍就会炸开', screen(596, 91, 'rock'), bot(678, 'armor'), bot(756, 'heavy')), ammo: ['burst', 'burst', 'stone', 'seed'] },
    mission('雪地连锁', pod(582, 'gust'), pod(715, 'shatter'), tower(850, 118, 'heavy', 'armor'), bot(1021)),
    lesson('弹力雪垫', '蓝色弹力垫会把种子弹向高处', bumper(529), ledge(714, 131, 'scout'), bot(927, 'armor')),
    mission('山口积雪', screen(544, 119, 'rock'), pod(677), tower(824, 114, 'heavy', 'spring'), bot(1010, 'armor')),
    mission('冰梁风口', bumper(545), tower(697, 114, 'heavy', 'spring', 'glass'), tower(981, 135, 'armor', 'scout')),
    mission('碎冰轨迹', pod(584), ledge(713, 112, 'armor', 'glass'), tower(952, 141, 'heavy', 'armor')),
    mission('低跃高崖', bumper(492), tower(648, 116, 'heavy', 'armor'), tower(944, 151, 'armor', 'spring', 'rock')),
    mission('雪崩断面', tower(618, 127, 'heavy', 'armor', 'rock'), pod(802, 'gust'), tower(958, 127, 'heavy', 'scout', 'glass')),
    mission('冷峰前哨', screen(544, 134, 'rock'), bot(657, 'armor'), tower(819, 146, 'heavy', 'armor'), bot(1024, 'spring')),
    mission('坡道连跳', bumper(512), pod(677), tower(836, 152, 'heavy', 'armor'), ledge(1012, 74, 'spring')),
    mission('冰火相接', tower(623, 119, 'heavy', 'armor', 'glass'), pod(700, 'shatter'), pod(800), pod(914, 'gust'), bot(1017, 'heavy')),
    mission('两座冰堡', ledge(550, 106, 'spring'), tower(639, 128, 'heavy', 'armor', 'rock'), tower(963, 162, 'armor', 'heavy', 'glass')),
    mission('远峰仰射', bumper(548), ledge(708, 159, 'armor', 'rock'), tower(976, 117, 'heavy', 'armor')),
    mission('雪线破阵', screen(547, 124, 'rock'), tower(713, 122, 'heavy', 'heavy'), tower(990, 155, 'armor', 'spring')),
    mission('弹垫与冰门', bumper(524), tower(702, 130, 'armor', 'spring', 'glass'), pod(874), ledge(1004, 116, 'heavy')),
    mission('高山警戒', bot(550, 'heavy'), tower(730, 158, 'heavy', 'armor', 'rock'), tower(994, 126, 'armor', 'heavy')),
    mission('山腰果阵', pod(548, 'gust'), pod(679, 'shatter'), tower(816, 144, 'heavy', 'heavy'), ledge(1014, 128, 'armor')),
    mission('冰门重阵', bumper(527), tower(683, 151, 'heavy', 'armor', 'rock'), tower(962, 156, 'heavy', 'armor', 'glass')),
    mission('雪脊风暴', ledge(550, 81, 'armor'), tower(638, 132, 'heavy', 'armor', 'rock'), pod(783), tower(960, 157, 'armor', 'heavy', 'rock')),
    mission('霜雪总哨', ledge(460, 180, 'guard', 'rock'), tower(642, 145, 'heavy', 'armor', 'glass'), pod(773, 'gust'), pod(889, 'shatter'), tower(1002, 170, 'heavy', 'guard', 'rock')),
  ],
  [
    mission('极光集结', tower(634, 118, 'armor', 'guard'), pod(798), tower(973, 136, 'heavy', 'armor', 'rock')),
    mission('灯塔接力', pod(539), pod(673, 'gust'), tower(813, 142, 'heavy', 'armor'), bot(1019, 'heavy')),
    mission('空中折返', bumper(520), tower(683, 144, 'heavy', 'spring', 'glass'), tower(975, 158, 'armor', 'heavy')),
    mission('摇落穹顶', tower(619, 149, 'heavy', 'armor', 'rock'), pod(800), tower(971, 155, 'heavy', 'armor')),
    mission('极光三哨', ledge(550, 103, 'armor'), tower(736, 144, 'heavy', 'armor'), tower(991, 129, 'heavy', 'spring')),
    mission('双锁连炸', screen(547, 134, 'rock'), pod(627, 'shatter'), pod(748), pod(862, 'gust'), tower(959, 162, 'heavy', 'armor')),
    mission('余晖双塔', tower(622, 137, 'heavy', 'guard', 'glass'), tower(958, 153, 'armor', 'armor', 'rock')),
    mission('背风弹垫', bumper(496), tower(666, 148, 'armor', 'armor'), pod(830), tower(984, 154, 'heavy', 'spring')),
    mission('伏光掩体', ledge(505, 148, 'guard', 'rock'), tower(738, 148, 'heavy', 'armor', 'rock'), tower(994, 148, 'heavy', 'heavy')),
    lesson('首领试炼', '首领机护甲厚，爆芽种更容易击破', screen(559, 105, 'rock'), pod(680), ledge(808, 108, 'commander', 'rock'), bot(1015, 'armor')),
    mission('极夜果阵', pod(556), pod(688, 'gust'), tower(850, 161, 'heavy', 'armor'), bot(1017, 'commander')),
    mission('高台守门', tower(623, 135, 'heavy', 'armor'), tower(958, 158, 'commander', 'armor', 'rock')),
    mission('深蓝回声', bumper(542), ledge(692, 158, 'commander', 'rock'), tower(972, 147, 'heavy', 'heavy')),
    mission('三点攻坚', bot(550, 'armor'), tower(729, 161, 'heavy', 'commander', 'rock'), tower(985, 140, 'heavy', 'armor')),
    mission('北风要塞', tower(626, 156, 'heavy', 'heavy', 'rock'), pod(803), tower(967, 163, 'commander', 'armor')),
    mission('极光双锁', ledge(550, 112, 'heavy', 'rock'), tower(639, 143, 'commander', 'armor', 'glass'), tower(963, 172, 'heavy', 'commander', 'rock')),
    mission('最后的引线', ledge(493, 158, 'guard', 'rock'), screen(620, 119, 'rock'), pod(656, 'shatter'), pod(777), pod(871, 'gust'), tower(953, 158, 'commander', 'heavy', 'rock'), bot(1068, 'armor')),
    mission('双塔王座', ledge(550, 85, 'heavy'), bumper(613), tower(704, 151, 'commander', 'armor', 'rock'), tower(971, 169, 'heavy', 'commander')),
    mission('极夜前线', ledge(485, 162, 'guard', 'rock'), tower(718, 155, 'commander', 'heavy'), tower(970, 171, 'commander', 'armor', 'rock')),
    { ...mission('极光之巅 · 决战', ledge(455, 183, 'guard', 'rock'), tower(650, 144, 'heavy', 'commander', 'rock'), pod(762, 'shatter'), pod(845), pod(903, 'gust'), tower(991, 174, 'commander', 'heavy', 'glass'), bot(1070, 'guard')), ammo: ['burst', 'wing', 'stone', 'burst', 'stone'] },
  ],
];
