export type StrumAction = 'D' | 'U' | 'B' | 'P' | 'X' | '';

export interface StrumStep {
  label: string;
  action: StrumAction;
  accent?: boolean;
  bar?: number;
}

export interface StrummingPattern {
  id: string;
  group: string;
  name: string;
  meter: '4/4' | '3/4' | '6/8';
  beatsPerBar: number;
  barsInPattern: number;
  defaultBpm: number;
  description: string;
  steps: StrumStep[];
}

export const STRUMMING_PATTERNS: StrummingPattern[] = [
  {
    id: 'ballad_co_ban',
    group: 'Ballad',
    name: 'Ballad cơ bản',
    meter: '4/4',
    beatsPerBar: 4,
    barsInPattern: 1,
    defaultBpm: 72,
    description: '4/4 chậm–vừa, quạt êm đều tay: Xuống · Xuống · Xuống Lên · Xuống Lên.',
    steps: [
      { label: '1', action: 'D', accent: true },
      { label: '&', action: '' },
      { label: '2', action: 'D' },
      { label: '&', action: '' },
      { label: '3', action: 'D', accent: true },
      { label: '&', action: 'U' },
      { label: '4', action: 'D' },
      { label: '&', action: 'U' },
    ],
  },
  {
    id: 'ballad_bt1',
    group: 'Ballad',
    name: 'Ballad biến tấu 1',
    meter: '4/4',
    beatsPerBar: 4,
    barsInPattern: 1,
    defaultBpm: 76,
    description: 'Quạt móc chuẩn nhạc trẻ (D · D U · U D U), tạo khoảng nghỉ phách 3 thoáng tai.',
    steps: [
      { label: '1', action: 'D', accent: true },
      { label: '&', action: '' },
      { label: '2', action: 'D' },
      { label: '&', action: 'U' },
      { label: '3', action: '' },
      { label: '&', action: 'U', accent: true },
      { label: '4', action: 'D' },
      { label: '&', action: 'U' },
    ],
  },
  {
    id: 'ballad_bt2',
    group: 'Ballad',
    name: 'Ballad biến tấu 2',
    meter: '4/4',
    beatsPerBar: 4,
    barsInPattern: 1,
    defaultBpm: 80,
    description: 'Đan xen chặt nhẹ và móc lên, hợp đoạn điệp khúc cao trào.',
    steps: [
      { label: '1', action: 'D', accent: true },
      { label: '&', action: '' },
      { label: '2', action: 'X' },
      { label: '&', action: 'U' },
      { label: '3', action: '' },
      { label: '&', action: 'U' },
      { label: '4', action: 'X', accent: true },
      { label: '&', action: 'U' },
    ],
  },
  {
    id: 'ballad_bt4',
    group: 'Ballad',
    name: 'Ballad biến tấu 4',
    meter: '4/4',
    beatsPerBar: 4,
    barsInPattern: 1,
    defaultBpm: 84,
    description: 'Mật độ dày hơn với hai cú quạt kép ở phách 1 và phách 4.',
    steps: [
      { label: '1', action: 'D', accent: true },
      { label: '&', action: 'U' },
      { label: '2', action: 'D' },
      { label: '&', action: 'U' },
      { label: '3', action: '' },
      { label: '&', action: 'U' },
      { label: '4', action: 'D', accent: true },
      { label: '&', action: 'U' },
    ],
  },
  {
    id: 'ballad_bt5',
    group: 'Ballad',
    name: 'Ballad biến tấu 5 (mẫu 2 ô)',
    meter: '4/4',
    beatsPerBar: 4,
    barsInPattern: 2,
    defaultBpm: 78,
    description: 'Mẫu 2 ô nhịp nối câu mượt, giúp đoạn điệp khúc không bị lặp đơn điệu.',
    steps: [
      { label: '1', action: 'D', accent: true, bar: 1 },
      { label: '&', action: '', bar: 1 },
      { label: '2', action: 'D', bar: 1 },
      { label: '&', action: 'U', bar: 1 },
      { label: '3', action: '', bar: 1 },
      { label: '&', action: 'U', bar: 1 },
      { label: '4', action: 'D', bar: 1 },
      { label: '&', action: 'U', bar: 1 },
      { label: '1', action: 'D', accent: true, bar: 2 },
      { label: '&', action: '', bar: 2 },
      { label: '2', action: 'D', bar: 2 },
      { label: '&', action: 'U', bar: 2 },
      { label: '3', action: 'D', accent: true, bar: 2 },
      { label: '&', action: 'U', bar: 2 },
      { label: '4', action: 'D', bar: 2 },
      { label: '&', action: '', bar: 2 },
    ],
  },
  {
    id: 'ballad_tia',
    group: 'Ballad',
    name: 'Ballad tỉa',
    meter: '4/4',
    beatsPerBar: 4,
    barsInPattern: 1,
    defaultBpm: 70,
    description: 'Tỉa arpeggio mềm mại: Bass – 3 – 2 – 3 – 1 – 3 – 2 – 3.',
    steps: [
      { label: '1', action: 'B', accent: true },
      { label: '&', action: 'P' },
      { label: '2', action: 'P' },
      { label: '&', action: 'P' },
      { label: '3', action: 'P', accent: true },
      { label: '&', action: 'P' },
      { label: '4', action: 'P' },
      { label: '&', action: 'P' },
    ],
  },
  {
    id: 'slow_rock_68',
    group: 'Slow rock',
    name: 'Slow rock 6/8 (rải)',
    meter: '6/8',
    beatsPerBar: 6,
    barsInPattern: 1,
    defaultBpm: 64,
    description: 'Nhịp 6/8 trầm lắng: Bass – 3 – 2 – 1 – 2 – 3.',
    steps: [
      { label: '1', action: 'B', accent: true },
      { label: '2', action: 'P' },
      { label: '3', action: 'P' },
      { label: '4', action: 'P', accent: true },
      { label: '5', action: 'P' },
      { label: '6', action: 'P' },
    ],
  },
  {
    id: 'bossa_nova',
    group: 'Latin',
    name: 'Bossa nova',
    meter: '4/4',
    beatsPerBar: 4,
    barsInPattern: 1,
    defaultBpm: 96,
    description: '4/4 vừa, nhịp Latin nghịch phách nhẹ nhàng: bass xen chập 3 dây cao.',
    steps: [
      { label: '1', action: 'B', accent: true },
      { label: '&', action: 'P' },
      { label: '2', action: '' },
      { label: '&', action: 'P', accent: true },
      { label: '3', action: 'B' },
      { label: '&', action: '' },
      { label: '4', action: 'P', accent: true },
      { label: '&', action: '' },
    ],
  },
  {
    id: 'valse_34',
    group: 'Valse',
    name: 'Valse 3/4',
    meter: '3/4',
    beatsPerBar: 3,
    barsInPattern: 1,
    defaultBpm: 112,
    description: 'Nhịp 3 phách đung đưa: 1 Bass mạnh – 2 Chập – 3 Chập.',
    steps: [
      { label: '1', action: 'B', accent: true },
      { label: '2', action: 'P' },
      { label: '3', action: 'P' },
    ],
  },
  {
    id: 'blues_co_ban',
    group: 'Blues',
    name: 'Blues cơ bản',
    meter: '4/4',
    beatsPerBar: 4,
    barsInPattern: 1,
    defaultBpm: 90,
    description: 'Quạt đảo nhịp nhẹ kèm ngắt dây ở phách 2 và 4.',
    steps: [
      { label: '1', action: 'D', accent: true },
      { label: '&', action: 'U' },
      { label: '2', action: 'X' },
      { label: '&', action: 'U' },
      { label: '3', action: 'D', accent: true },
      { label: '&', action: 'U' },
      { label: '4', action: 'X' },
      { label: '&', action: 'U' },
    ],
  },
  {
    id: 'palm_mute',
    group: 'Palm mute',
    name: 'Palm mute cơ bản',
    meter: '4/4',
    beatsPerBar: 4,
    barsInPattern: 1,
    defaultBpm: 120,
    description: '4/4 nhanh, quạt xuống dứt khoát và chặn nhẹ cạnh bàn tay gần ngựa đàn.',
    steps: [
      { label: '1', action: 'D', accent: true },
      { label: '&', action: 'X' },
      { label: '2', action: 'D', accent: true },
      { label: '&', action: 'X' },
      { label: '3', action: 'D', accent: true },
      { label: '&', action: 'X' },
      { label: '4', action: 'D', accent: true },
      { label: '&', action: 'U' },
    ],
  },
];

export interface ProgressionPreset {
  id: string;
  label: string;
  progression: string;
  key: string;
}

export const PROGRESSION_PRESETS: ProgressionPreset[] = [
  { id: 'v1', label: 'V1: C G Am F', progression: 'C, G, Am, F', key: 'C' },
  { id: 'v2', label: 'V2: G D Em C', progression: 'G, D, Em, C', key: 'G' },
  { id: 'v3', label: 'V3 (blues): A7 D7 A7 E7', progression: 'A7, D7, A7, E7', key: 'A' },
  {
    id: 'canon',
    label: 'Canon (C): C G Am Em F C F G',
    progression: 'C, G, Am, Em, F, C, F, G',
    key: 'C',
  },
  { id: 'custom', label: 'Tự nhập…', progression: 'Am, Am, F, G, C G, Am, F, G', key: 'Am' },
  { id: 'none', label: 'Không kiểm tra hợp âm', progression: '', key: 'C' },
];

export function getPatternById(id: string): StrummingPattern {
  return STRUMMING_PATTERNS.find((p) => p.id === id) || STRUMMING_PATTERNS[0];
}
