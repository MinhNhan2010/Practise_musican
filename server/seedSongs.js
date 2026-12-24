function makeBeats(patternBars, totalBars, beatsPerBar = 4) {
  const result = [];
  for (let i = 0; i < totalBars; i++) {
    const src = patternBars[i % patternBars.length];
    const row = Array.from({ length: beatsPerBar }, (_, b) => src[b] ?? '');
    result.push(row);
  }
  return result;
}

function buildSunflowerSong() {
  // Exact 112-bar structure matching reference /bai-hat#uzOE3c12w0U
  const introSimple = [
    ['Am', '', '', ''],
    ['Am', '', '', ''],
    ['F', '', '', ''],
    ['G', '', '', ''],
    ['Am', '', '', ''],
    ['G', '', '', ''],
  ];
  const mainLoopSimple = [
    ['Am', '', '', ''], // bar 7
    ['Am', '', '', ''], // bar 8
    ['F', '', '', ''],  // bar 9
    ['G', '', '', ''],  // bar 10
    ['C', '', 'G', ''], // bar 11
    ['Am', '', '', ''], // bar 12
    ['F', '', '', ''],  // bar 13
    ['G', '', '', ''],  // bar 14
  ];
  const bridgeSimple = [
    ['E', '', '', ''],  // bar 15
    ['Am', '', '', 'Am'], // bar 16
  ];

  const beatsSimple = [];
  const beatsFull = [];

  for (let bar = 1; bar <= 112; bar++) {
    let sRow;
    let fRow;
    if (bar <= 6) {
      sRow = [...introSimple[bar - 1]];
      fRow = [...introSimple[bar - 1]];
      if (bar === 1) fRow[0] = 'Am';
      if (bar === 5) fRow[0] = 'Am7';
      if (bar === 6) fRow[0] = 'G';
    } else if (bar === 7) {
      sRow = ['Am', '', '', ''];
      fRow = ['Am7', '', '', ''];
    } else if (bar === 8) {
      sRow = ['Am', '', '', ''];
      fRow = ['Am7', '', '', ''];
    } else if (bar === 11) {
      sRow = ['C', '', 'G', ''];
      fRow = ['C', '', 'G', ''];
    } else if (bar === 16) {
      sRow = ['Am/E', '', '', 'Am'];
      fRow = ['Am/E', '', '', 'Am'];
    } else if (bar >= 107) {
      const endSeq = [
        ['F', '', '', ''],
        ['G', '', '', ''],
        ['E', '', '', ''],
        ['Am', '', '', ''],
        ['F', '', 'G', ''],
        ['Am', '', '', ''],
      ];
      sRow = [...endSeq[bar - 107]];
      fRow = [...endSeq[bar - 107]];
      if (bar === 109) fRow[0] = 'E7';
      if (bar === 112) fRow[0] = 'Am';
    } else {
      const cycleIdx = (bar - 7) % 10;
      if (cycleIdx < 8) {
        sRow = [...mainLoopSimple[cycleIdx]];
        fRow = [...mainLoopSimple[cycleIdx]];
        if (cycleIdx === 0 || cycleIdx === 1) fRow[0] = 'Am7';
        if (cycleIdx === 2) fRow[0] = bar % 20 === 9 ? 'F' : 'Fmaj7';
        if (cycleIdx === 5 && bar > 40) fRow[0] = 'Am7';
        if (cycleIdx === 7 && bar % 20 === 14) fRow[0] = 'G';
      } else {
        sRow = [...bridgeSimple[cycleIdx - 8]];
        fRow = [...bridgeSimple[cycleIdx - 8]];
        if (cycleIdx === 8) fRow[0] = bar % 30 === 15 ? 'E' : 'E7';
        if (cycleIdx === 9) fRow[0] = 'Am/E';
      }
    }
    beatsSimple.push(sRow);
    beatsFull.push(fRow);
  }

  return {
    id: 'uzOE3c12w0U',
    title: '(Paddy Sun) Sunflower - Original Music',
    artist: 'Paddy Sun',
    sourceType: 'youtube',
    youtubeId: 'uzOE3c12w0U',
    youtubeUrl: 'https://www.youtube.com/watch?v=uzOE3c12w0U',
    key: 'Am',
    bpm: 123.5,
    beatsPerBar: 4,
    totalBars: 112,
    durationSec: 212,
    capoText: 'Không cần capo',
    mainLoopStart: 7,
    mainLoopEnd: 14,
    recommendedStyles: [
      {
        id: 'palm_mute',
        name: 'Palm mute',
        score: 41,
        description:
          '4/4 nhanh, quạt dứt khoát, chặn tiếng bằng cạnh bàn tay — hợp bài sôi động.',
      },
      {
        id: 'ballad_co_ban',
        name: 'Ballad',
        score: 29,
        description:
          '4/4 chậm–vừa: quạt nhẹ (Ballad cơ bản, các biến tấu) hoặc tỉa (Ballad tỉa) — kiểu đệm phổ biến nhất cho nhạc trẻ, trữ tình.',
      },
      {
        id: 'bossa_nova',
        name: 'Bossa nova',
        score: 22,
        description:
          '4/4 vừa, nhịp Latin nghịch phách, nhẹ nhàng: bass xen chập 3 dây cao.',
      },
    ],
    chordsSummary: [
      { chord: 'Am', degree: 'i', percent: 37, diatonic: true },
      { chord: 'G', degree: 'VII', percent: 28, diatonic: true },
      { chord: 'F', degree: 'VI', percent: 19, diatonic: true },
      { chord: 'E', degree: 'V', percent: 10, diatonic: false },
      { chord: 'C', degree: 'III', percent: 5, diatonic: true },
    ],
    beatsSimple,
    beatsFull,
    exercises: [
      {
        step: 1,
        title: 'Chỉ lo tay trái: đổi hợp âm theo ô, điệu Ballad cơ bản thật chậm',
        styleId: 'ballad_co_ban',
        styleName: 'Ballad cơ bản',
        bpm: 60,
        bars: 8,
        progression: 'Am, Am, F, G, C G, Am, F, G',
        displayProgression: 'Am | Am | F | G | C G | Am | F | G',
      },
      {
        step: 2,
        title: 'Palm mute trên 2 hợp âm Am – F',
        styleId: 'palm_mute',
        styleName: 'Palm mute cơ bản',
        bpm: 60,
        bars: 4,
        progression: 'Am, F, Am, F',
        displayProgression: 'Am | F | Am | F',
      },
      {
        step: 3,
        title: 'Palm mute cả vòng, chậm',
        styleId: 'palm_mute',
        styleName: 'Palm mute cơ bản',
        bpm: 92,
        bars: 8,
        progression: 'Am, Am, F, G, C G, Am, F, G',
        displayProgression: 'Am | Am | F | G | C G | Am | F | G',
      },
      {
        step: 4,
        title: 'Palm mute cả vòng, tốc độ bài (~124 BPM)',
        styleId: 'palm_mute',
        styleName: 'Palm mute cơ bản',
        bpm: 124,
        bars: 8,
        progression: 'Am, Am, F, G, C G, Am, F, G',
        displayProgression: 'Am | Am | F | G | C G | Am | F | G',
      },
    ],
    analyzedAt: '2026-12-24 21:57',
    createdAt: '2026-12-24T14:57:00.000Z',
  };
}

function makeCatalogSong(spec) {
  const beatsSimple = makeBeats(spec.simpleLoop, spec.totalBars, spec.beatsPerBar);
  const beatsFull = makeBeats(spec.fullLoop, spec.totalBars, spec.beatsPerBar);
  return {
    id: spec.id,
    title: spec.title,
    artist: spec.artist,
    sourceType: spec.youtubeId ? 'youtube' : 'catalog',
    youtubeId: spec.youtubeId || '',
    youtubeUrl: spec.youtubeId
      ? `https://www.youtube.com/watch?v=${spec.youtubeId}`
      : '',
    key: spec.key,
    bpm: spec.bpm,
    beatsPerBar: spec.beatsPerBar,
    totalBars: spec.totalBars,
    durationSec: Math.round((spec.totalBars * spec.beatsPerBar * 60) / spec.bpm),
    capoText: spec.capoText,
    mainLoopStart: spec.mainLoopStart || 1,
    mainLoopEnd: spec.mainLoopEnd || 8,
    recommendedStyles: spec.recommendedStyles,
    chordsSummary: spec.chordsSummary,
    beatsSimple,
    beatsFull,
    exercises: [
      {
        step: 1,
        title: `Chỉ lo tay trái: đổi hợp âm theo ô, điệu ${spec.recommendedStyles[1]?.name || 'Ballad'} thật chậm`,
        styleId: 'ballad_co_ban',
        styleName: 'Ballad cơ bản',
        bpm: Math.max(56, Math.round(spec.bpm * 0.55)),
        bars: Math.min(8, spec.simpleLoop.length),
        progression: spec.drillProg,
        displayProgression: spec.drillDisplay,
      },
      {
        step: 2,
        title: `${spec.recommendedStyles[0].name} trên 2 hợp âm đầu bài`,
        styleId: spec.recommendedStyles[0].id,
        styleName: spec.recommendedStyles[0].name,
        bpm: Math.max(60, Math.round(spec.bpm * 0.6)),
        bars: 4,
        progression: spec.twoChords,
        displayProgression: spec.twoChords.replace(/,\s*/g, ' | '),
      },
      {
        step: 3,
        title: `${spec.recommendedStyles[0].name} cả vòng, tốc độ chậm`,
        styleId: spec.recommendedStyles[0].id,
        styleName: spec.recommendedStyles[0].name,
        bpm: Math.max(64, Math.round(spec.bpm * 0.78)),
        bars: 8,
        progression: spec.drillProg,
        displayProgression: spec.drillDisplay,
      },
      {
        step: 4,
        title: `${spec.recommendedStyles[0].name} cả vòng, tốc độ bài (~${Math.round(spec.bpm)} BPM)`,
        styleId: spec.recommendedStyles[0].id,
        styleName: spec.recommendedStyles[0].name,
        bpm: Math.round(spec.bpm),
        bars: 8,
        progression: spec.drillProg,
        displayProgression: spec.drillDisplay,
      },
    ],
    analyzedAt: '2026-12-23 19:20',
    createdAt: spec.createdAt,
  };
}

export function getSeedSongs() {
  return [
    buildSunflowerSong(),
    makeCatalogSong({
      id: 'mot-nha-da-lab',
      title: 'Một Nhà - Da LAB',
      artist: 'Da LAB',
      youtubeId: 'TKlXc3iywoM',
      key: 'C',
      bpm: 108,
      beatsPerBar: 4,
      totalBars: 64,
      capoText: 'Không cần capo',
      mainLoopStart: 5,
      mainLoopEnd: 12,
      recommendedStyles: [
        { id: 'palm_mute', name: 'Palm mute', score: 45, description: '4/4 tươi vui, nhấn nhịp gọn gàng hợp nhạc acoustic trẻ trung.' },
        { id: 'ballad_bt1', name: 'Ballad biến tấu 1', score: 34, description: 'Quạt móc vui tai, dễ giữ nhịp đều cho người mới tập hát.' },
        { id: 'bossa_nova', name: 'Bossa nova', score: 18, description: 'Đổi màu nhẹ nhàng ở đoạn đầu hoặc đoạn chậm.' },
      ],
      chordsSummary: [
        { chord: 'C', degree: 'I', percent: 30, diatonic: true },
        { chord: 'G', degree: 'V', percent: 26, diatonic: true },
        { chord: 'Am', degree: 'vi', percent: 24, diatonic: true },
        { chord: 'F', degree: 'IV', percent: 20, diatonic: true },
      ],
      simpleLoop: [['C', '', '', ''], ['G', '', '', ''], ['Am', '', '', ''], ['F', '', '', '']],
      fullLoop: [['Cmaj7', '', '', ''], ['G', '', '', ''], ['Am7', '', '', ''], ['Fmaj7', '', '', '']],
      drillProg: 'C, G, Am, F, C, G, Am, F',
      drillDisplay: 'C | G | Am | F | C | G | Am | F',
      twoChords: 'C, G, C, G',
      createdAt: '2026-12-23T18:00:00.000Z',
    }),
    makeCatalogSong({
      id: 'nang-tho-hoang-dung',
      title: 'Nàng Thơ - Hoàng Dũng',
      artist: 'Hoàng Dũng',
      youtubeId: 'Zzn9-ATB9aU',
      key: 'G',
      bpm: 72,
      beatsPerBar: 4,
      totalBars: 56,
      capoText: 'Không cần capo',
      mainLoopStart: 5,
      mainLoopEnd: 12,
      recommendedStyles: [
        { id: 'ballad_tia', name: 'Ballad tỉa', score: 52, description: 'Tỉa arpeggio mềm mại, hợp đoạn mở đầu sâu lắng của Nàng Thơ.' },
        { id: 'ballad_co_ban', name: 'Ballad', score: 33, description: 'Quạt nhẹ ở điệp khúc để tạo độ cao trào cảm xúc.' },
        { id: 'ballad_bt2', name: 'Ballad biến tấu 2', score: 15, description: 'Tăng mật độ quạt móc ở phần cuối bài.' },
      ],
      chordsSummary: [
        { chord: 'G', degree: 'I', percent: 28, diatonic: true },
        { chord: 'Em', degree: 'vi', percent: 22, diatonic: true },
        { chord: 'C', degree: 'IV', percent: 22, diatonic: true },
        { chord: 'D', degree: 'V', percent: 18, diatonic: true },
        { chord: 'Bm', degree: 'iii', percent: 10, diatonic: true },
      ],
      simpleLoop: [['G', '', '', ''], ['D', '', '', ''], ['Em', '', '', ''], ['Bm', '', '', ''], ['C', '', '', ''], ['G', '', '', ''], ['C', '', '', ''], ['D', '', '', '']],
      fullLoop: [['G', '', '', ''], ['D/F#', '', '', ''], ['Em7', '', '', ''], ['Bm', '', '', ''], ['Cmaj7', '', '', ''], ['G', '', '', ''], ['Am7', '', '', ''], ['D', '', '', '']],
      drillProg: 'G, D, Em, Bm, C, G, C, D',
      drillDisplay: 'G | D | Em | Bm | C | G | C | D',
      twoChords: 'G, D, G, D',
      createdAt: '2026-12-23T17:20:00.000Z',
    }),
    makeCatalogSong({
      id: 'buoc-qua-nhau-vu',
      title: 'Bước Qua Nhau - Vũ.',
      artist: 'Vũ.',
      youtubeId: 'ixdSsW5n2rI',
      key: 'Eb',
      bpm: 68,
      beatsPerBar: 4,
      totalBars: 52,
      capoText: 'Kẹp capo ngăn 3 → bấm thế C',
      mainLoopStart: 5,
      mainLoopEnd: 12,
      recommendedStyles: [
        { id: 'ballad_tia', name: 'Ballad tỉa', score: 49, description: 'Rải dây đều, giữ không gian thoáng và tình cảm đặc trưng của nhạc Vũ.' },
        { id: 'ballad_co_ban', name: 'Ballad', score: 34, description: 'Chuyển quạt chậm ở đoạn điệp khúc.' },
        { id: 'bossa_nova', name: 'Bossa nova', score: 17, description: 'Có thể thử nghiệm cho phiên bản cafe nhẹ.' },
      ],
      chordsSummary: [
        { chord: 'C', degree: 'I', percent: 30, diatonic: true },
        { chord: 'Em', degree: 'iii', percent: 20, diatonic: true },
        { chord: 'F', degree: 'IV', percent: 25, diatonic: true },
        { chord: 'G', degree: 'V', percent: 15, diatonic: true },
        { chord: 'Am', degree: 'vi', percent: 10, diatonic: true },
      ],
      simpleLoop: [['C', '', '', ''], ['Em', '', '', ''], ['F', '', '', ''], ['G', '', '', '']],
      fullLoop: [['Cmaj7', '', '', ''], ['Em7', '', '', ''], ['Fmaj7', '', '', ''], ['G', '', '', '']],
      drillProg: 'C, Em, F, G, C, Em, F, G',
      drillDisplay: 'C | Em | F | G | C | Em | F | G',
      twoChords: 'C, Em, C, Em',
      createdAt: '2026-12-23T16:40:00.000Z',
    }),
    makeCatalogSong({
      id: 'thang-tu-ha-anh-tuan',
      title: 'Tháng Tư Là Lời Nói Dối Của Em - Hà Anh Tuấn',
      artist: 'Hà Anh Tuấn',
      youtubeId: 'UCXao7aTDQM',
      key: 'F',
      bpm: 74,
      beatsPerBar: 4,
      totalBars: 64,
      capoText: 'Kẹp capo ngăn 5 → bấm thế C',
      mainLoopStart: 5,
      mainLoopEnd: 12,
      recommendedStyles: [
        { id: 'ballad_co_ban', name: 'Ballad', score: 48, description: 'Nhịp 4/4 chậm rãi, chuyển hợp âm cân đối rất hợp quạt ballad.' },
        { id: 'ballad_tia', name: 'Ballad tỉa', score: 38, description: 'Tỉa nhẹ phần phiên khúc tạo chiều sâu.' },
        { id: 'ballad_bt4', name: 'Ballad biến tấu 4', score: 14, description: 'Biến tấu mạnh hơn ở điệp khúc 2.' },
      ],
      chordsSummary: [
        { chord: 'C', degree: 'I', percent: 26, diatonic: true },
        { chord: 'G', degree: 'V', percent: 24, diatonic: true },
        { chord: 'Am', degree: 'vi', percent: 22, diatonic: true },
        { chord: 'Em', degree: 'iii', percent: 14, diatonic: true },
        { chord: 'F', degree: 'IV', percent: 14, diatonic: true },
      ],
      simpleLoop: [['C', '', '', ''], ['G', '', '', ''], ['Am', '', '', ''], ['Em', '', '', ''], ['F', '', '', ''], ['C', '', '', ''], ['Dm', '', '', ''], ['G', '', '', '']],
      fullLoop: [['C', '', '', ''], ['G/B', '', '', ''], ['Am7', '', '', ''], ['Em7', '', '', ''], ['Fmaj7', '', '', ''], ['C/G', '', '', ''], ['Dm7', '', '', ''], ['G', '', '', '']],
      drillProg: 'C, G, Am, Em, F, C, Dm, G',
      drillDisplay: 'C | G | Am | Em | F | C | Dm | G',
      twoChords: 'C, G, C, G',
      createdAt: '2026-12-23T15:50:00.000Z',
    }),
    makeCatalogSong({
      id: 'co-chang-trai-viet-len-cay',
      title: 'Có Chàng Trai Viết Lên Cây - Phan Mạnh Quỳnh',
      artist: 'Phan Mạnh Quỳnh',
      youtubeId: '0VC6euBtKkk',
      key: 'Em',
      bpm: 78,
      beatsPerBar: 4,
      totalBars: 56,
      capoText: 'Không cần capo',
      mainLoopStart: 5,
      mainLoopEnd: 12,
      recommendedStyles: [
        { id: 'ballad_tia', name: 'Ballad tỉa', score: 46, description: 'Rải dây mộc mạc, rất hợp lối kể chuyện giàu cảm xúc.' },
        { id: 'ballad_bt1', name: 'Ballad biến tấu 1', score: 34, description: 'Quạt móc ở cao trào tạo khí thế dàn trải.' },
        { id: 'ballad_co_ban', name: 'Ballad', score: 20, description: 'Phiên bản dễ học nhất cho người mới.' },
      ],
      chordsSummary: [
        { chord: 'Em', degree: 'i', percent: 30, diatonic: true },
        { chord: 'C', degree: 'VI', percent: 26, diatonic: true },
        { chord: 'G', degree: 'III', percent: 24, diatonic: true },
        { chord: 'D', degree: 'VII', percent: 20, diatonic: true },
      ],
      simpleLoop: [['Em', '', '', ''], ['C', '', '', ''], ['G', '', '', ''], ['D', '', '', '']],
      fullLoop: [['Em7', '', '', ''], ['Cmaj7', '', '', ''], ['G', '', '', ''], ['D/F#', '', '', '']],
      drillProg: 'Em, C, G, D, Em, C, G, D',
      drillDisplay: 'Em | C | G | D | Em | C | G | D',
      twoChords: 'Em, C, Em, C',
      createdAt: '2026-12-23T15:10:00.000Z',
    }),
    makeCatalogSong({
      id: 'diem-xua-trinh-cong-son',
      title: 'Diễm Xưa - Trịnh Công Sơn',
      artist: 'Trịnh Công Sơn',
      youtubeId: 'pOe_Az-R9Zw',
      key: 'Am',
      bpm: 86,
      beatsPerBar: 4,
      totalBars: 48,
      capoText: 'Không cần capo',
      mainLoopStart: 1,
      mainLoopEnd: 8,
      recommendedStyles: [
        { id: 'bossa_nova', name: 'Bossa nova', score: 44, description: 'Bass xen chập nhẹ nhàng, mang lại màu nhạc Trịnh sâu lắng.' },
        { id: 'ballad_tia', name: 'Ballad tỉa', score: 36, description: 'Rải dây truyền thống dễ tập cho người mới.' },
        { id: 'ballad_co_ban', name: 'Ballad', score: 20, description: 'Quạt êm đều nhịp.' },
      ],
      chordsSummary: [
        { chord: 'Am', degree: 'i', percent: 34, diatonic: true },
        { chord: 'Dm', degree: 'iv', percent: 24, diatonic: true },
        { chord: 'E7', degree: 'V7', percent: 20, diatonic: false },
        { chord: 'C', degree: 'III', percent: 12, diatonic: true },
        { chord: 'F', degree: 'VI', percent: 10, diatonic: true },
      ],
      simpleLoop: [['Am', '', '', ''], ['Am', '', '', ''], ['Dm', '', '', ''], ['Am', '', '', ''], ['F', '', '', ''], ['E7', '', '', ''], ['Am', '', '', ''], ['E7', '', '', '']],
      fullLoop: [['Am', '', '', ''], ['Am/E', '', '', ''], ['Dm7', '', '', ''], ['Am7', '', '', ''], ['Fmaj7', '', '', ''], ['E7', '', '', ''], ['Am', '', '', ''], ['E7', '', '', '']],
      drillProg: 'Am, Am, Dm, Am, F, E7, Am, E7',
      drillDisplay: 'Am | Am | Dm | Am | F | E7 | Am | E7',
      twoChords: 'Am, Dm, Am, Dm',
      createdAt: '2026-12-23T14:20:00.000Z',
    }),
    makeCatalogSong({
      id: 'thanh-pho-buon-lam-phuong',
      title: 'Thành Phố Buồn - Lam Phương',
      artist: 'Lam Phương',
      youtubeId: 'CKq3M6PwaFI',
      key: 'Em',
      bpm: 64,
      beatsPerBar: 6,
      totalBars: 48,
      capoText: 'Không cần capo',
      mainLoopStart: 1,
      mainLoopEnd: 8,
      recommendedStyles: [
        { id: 'slow_rock_68', name: 'Slow rock 6/8 (rải)', score: 66, description: 'Rải 6 phách trầm–cao nhịp nhàng, chuẩn chất tình ca trữ tình.' },
        { id: 'valse_34', name: 'Valse 3/4', score: 22, description: 'Đánh 1 bass – 2 chập gọn gàng nếu muốn tập cơ bản.' },
        { id: 'ballad_tia', name: 'Ballad tỉa', score: 12, description: 'Lựa chọn phụ khi chuyển nhịp.' },
      ],
      chordsSummary: [
        { chord: 'Em', degree: 'i', percent: 34, diatonic: true },
        { chord: 'Am', degree: 'iv', percent: 24, diatonic: true },
        { chord: 'B7', degree: 'V7', percent: 20, diatonic: false },
        { chord: 'C', degree: 'VI', percent: 12, diatonic: true },
        { chord: 'D', degree: 'VII', percent: 10, diatonic: true },
      ],
      simpleLoop: [
        ['Em', '', '', '', '', ''],
        ['Am', '', '', '', '', ''],
        ['D', '', '', '', '', ''],
        ['G', '', '', '', '', ''],
        ['C', '', '', '', '', ''],
        ['Am', '', '', '', '', ''],
        ['B7', '', '', '', '', ''],
        ['Em', '', '', '', '', ''],
      ],
      fullLoop: [
        ['Em', '', '', '', '', ''],
        ['Am7', '', '', '', '', ''],
        ['D', '', '', '', '', ''],
        ['G', '', '', '', '', ''],
        ['Cmaj7', '', '', '', '', ''],
        ['Am', '', '', '', '', ''],
        ['B7', '', '', '', '', ''],
        ['Em', '', '', '', '', ''],
      ],
      drillProg: 'Em, Am, D, G, C, Am, B7, Em',
      drillDisplay: 'Em | Am | D | G | C | Am | B7 | Em',
      twoChords: 'Em, Am, Em, Am',
      createdAt: '2026-12-23T13:15:00.000Z',
    }),
    makeCatalogSong({
      id: 'hon-ca-yeu-duc-phuc',
      title: 'Hơn Cả Yêu - Đức Phúc',
      artist: 'Đức Phúc',
      youtubeId: '__kGJZ-kPno',
      key: 'C',
      bpm: 69,
      beatsPerBar: 4,
      totalBars: 56,
      capoText: 'Không cần capo',
      mainLoopStart: 5,
      mainLoopEnd: 12,
      recommendedStyles: [
        { id: 'ballad_co_ban', name: 'Ballad', score: 50, description: 'Vòng hợp âm C–G–Am–F dễ hát dễ đệm cho người mới.' },
        { id: 'ballad_tia', name: 'Ballad tỉa', score: 35, description: 'Rải nhẹ phần mở đầu.' },
        { id: 'ballad_bt5', name: 'Ballad biến tấu 5 (mẫu 2 ô)', score: 15, description: 'Đánh dày hơn ở đoạn kết.' },
      ],
      chordsSummary: [
        { chord: 'C', degree: 'I', percent: 26, diatonic: true },
        { chord: 'G', degree: 'V', percent: 24, diatonic: true },
        { chord: 'Am', degree: 'vi', percent: 22, diatonic: true },
        { chord: 'F', degree: 'IV', percent: 18, diatonic: true },
        { chord: 'Em', degree: 'iii', percent: 10, diatonic: true },
      ],
      simpleLoop: [['C', '', '', ''], ['G', '', '', ''], ['Am', '', '', ''], ['Em', '', '', ''], ['F', '', '', ''], ['C', '', '', ''], ['F', '', '', ''], ['G', '', '', '']],
      fullLoop: [['Cmaj7', '', '', ''], ['G/B', '', '', ''], ['Am7', '', '', ''], ['Em7', '', '', ''], ['Fmaj7', '', '', ''], ['C', '', '', ''], ['Dm7', '', '', ''], ['G', '', '', '']],
      drillProg: 'C, G, Am, Em, F, C, F, G',
      drillDisplay: 'C | G | Am | Em | F | C | F | G',
      twoChords: 'C, G, C, G',
      createdAt: '2026-12-23T12:00:00.000Z',
    }),
    makeCatalogSong({
      id: 'canon-in-d-pachelbel',
      title: 'Canon in D - Johann Pachelbel',
      artist: 'Johann Pachelbel',
      youtubeId: 'NlprozGcs80',
      key: 'D',
      bpm: 80,
      beatsPerBar: 4,
      totalBars: 64,
      capoText: 'Kẹp capo ngăn 2 → bấm thế C',
      mainLoopStart: 1,
      mainLoopEnd: 8,
      recommendedStyles: [
        { id: 'ballad_tia', name: 'Ballad tỉa', score: 54, description: 'Vòng 8 hợp âm kinh điển giúp luyện chuyển ngón mượt.' },
        { id: 'ballad_co_ban', name: 'Ballad', score: 31, description: 'Quạt đều đặn giữ vững nhịp.' },
        { id: 'ballad_bt2', name: 'Ballad biến tấu 2', score: 15, description: 'Tăng dần năng lượng từng lượt vòng.' },
      ],
      chordsSummary: [
        { chord: 'C', degree: 'I', percent: 25, diatonic: true },
        { chord: 'G', degree: 'V', percent: 25, diatonic: true },
        { chord: 'F', degree: 'IV', percent: 25, diatonic: true },
        { chord: 'Am', degree: 'vi', percent: 13, diatonic: true },
        { chord: 'Em', degree: 'iii', percent: 12, diatonic: true },
      ],
      simpleLoop: [['C', '', '', ''], ['G', '', '', ''], ['Am', '', '', ''], ['Em', '', '', ''], ['F', '', '', ''], ['C', '', '', ''], ['F', '', '', ''], ['G', '', '', '']],
      fullLoop: [['C', '', '', ''], ['G/B', '', '', ''], ['Am7', '', '', ''], ['Em7', '', '', ''], ['Fmaj7', '', '', ''], ['C/G', '', '', ''], ['Dm7', '', '', ''], ['G', '', '', '']],
      drillProg: 'C, G, Am, Em, F, C, F, G',
      drillDisplay: 'C | G | Am | Em | F | C | F | G',
      twoChords: 'C, G, C, G',
      createdAt: '2026-12-23T11:30:00.000Z',
    }),
    makeCatalogSong({
      id: 'anh-nang-cua-anh-duc-phuc',
      title: 'Ánh Nắng Của Anh - Đức Phúc',
      artist: 'Đức Phúc',
      youtubeId: '1P4DaXgzVnE',
      key: 'A',
      bpm: 71,
      beatsPerBar: 4,
      totalBars: 56,
      capoText: 'Kẹp capo ngăn 2 → bấm thế G',
      mainLoopStart: 5,
      mainLoopEnd: 12,
      recommendedStyles: [
        { id: 'ballad_co_ban', name: 'Ballad', score: 49, description: '4/4 nhẹ nhàng, dễ vào phách khi tự đệm hát.' },
        { id: 'ballad_tia', name: 'Ballad tỉa', score: 35, description: 'Tỉa mộc mạc đoạn intro và verse đầu.' },
        { id: 'valse_34', name: 'Valse 3/4', score: 16, description: 'Có thể chuyển nhịp phá cách.' },
      ],
      chordsSummary: [
        { chord: 'G', degree: 'I', percent: 30, diatonic: true },
        { chord: 'D', degree: 'V', percent: 24, diatonic: true },
        { chord: 'Em', degree: 'vi', percent: 22, diatonic: true },
        { chord: 'C', degree: 'IV', percent: 24, diatonic: true },
      ],
      simpleLoop: [['G', '', '', ''], ['D', '', '', ''], ['Em', '', '', ''], ['C', '', '', '']],
      fullLoop: [['G', '', '', ''], ['D/F#', '', '', ''], ['Em7', '', '', ''], ['Cmaj7', '', '', '']],
      drillProg: 'G, D, Em, C, G, D, Em, C',
      drillDisplay: 'G | D | Em | C | G | D | Em | C',
      twoChords: 'G, D, G, D',
      createdAt: '2026-12-23T10:15:00.000Z',
    }),
    makeCatalogSong({
      id: 'chuyen-tinh-valse',
      title: 'Diễm Xưa (Hướng dẫn cơ bản · Valse/Guitar)',
      artist: 'Trịnh Công Sơn',
      youtubeId: 'KUxBfkdnq7I',
      key: 'Am',
      bpm: 112,
      beatsPerBar: 3,
      totalBars: 48,
      capoText: 'Không cần capo',
      mainLoopStart: 1,
      mainLoopEnd: 8,
      recommendedStyles: [
        { id: 'valse_34', name: 'Valse 3/4', score: 72, description: 'Nhịp 3 phách kinh điển: 1 Bass – 2 Chập – 3 Chập.' },
        { id: 'slow_rock_68', name: 'Slow rock 6/8 (rải)', score: 18, description: 'Có thể mở rộng thành rải 6 nốt.' },
        { id: 'ballad_tia', name: 'Ballad tỉa', score: 10, description: 'Tham khảo kỹ thuật ngón tay phải.' },
      ],
      chordsSummary: [
        { chord: 'Am', degree: 'i', percent: 36, diatonic: true },
        { chord: 'Dm', degree: 'iv', percent: 26, diatonic: true },
        { chord: 'E7', degree: 'V7', percent: 20, diatonic: false },
        { chord: 'C', degree: 'III', percent: 18, diatonic: true },
      ],
      simpleLoop: [['Am', '', ''], ['Dm', '', ''], ['E7', '', ''], ['Am', '', '']],
      fullLoop: [['Am', '', ''], ['Dm7', '', ''], ['E7', '', ''], ['Am7', '', '']],
      drillProg: 'Am, Dm, E7, Am',
      drillDisplay: 'Am | Dm | E7 | Am',
      twoChords: 'Am, Dm, Am, Dm',
      createdAt: '2026-12-23T09:00:00.000Z',
    }),
  ];
}

export function serializeSongForFirestore(song, ownerId = 'system', isPublic = true) {
  return {
    title: String(song.title).slice(0, 200),
    artist: String(song.artist || 'Không rõ nghệ sĩ').slice(0, 120),
    sourceType: song.sourceType || 'catalog',
    youtubeId: String(song.youtubeId || '').slice(0, 32),
    youtubeUrl: String(song.youtubeUrl || '').slice(0, 300),
    key: String(song.key || 'C').slice(0, 12),
    bpm: Number(song.bpm) || 90,
    beatsPerBar: Number(song.beatsPerBar) || 4,
    totalBars: Number(song.totalBars) || 32,
    durationSec: Number(song.durationSec) || 120,
    capoText: String(song.capoText || 'Không cần capo').slice(0, 80),
    mainLoopStart: Number(song.mainLoopStart) || 1,
    mainLoopEnd: Number(song.mainLoopEnd) || 8,
    recommendedStylesJson: JSON.stringify(song.recommendedStyles || []).slice(0, 4000),
    chordsSummaryJson: JSON.stringify(song.chordsSummary || []).slice(0, 4000),
    beatsSimpleJson: JSON.stringify(song.beatsSimple || []).slice(0, 20000),
    beatsFullJson: JSON.stringify(song.beatsFull || []).slice(0, 20000),
    exercisesJson: JSON.stringify(song.exercises || []).slice(0, 4000),
    analyzedAt: String(song.analyzedAt || new Date().toISOString().slice(0, 16).replace('T', ' ')).slice(0, 40),
    isPublic: Boolean(isPublic),
    ownerId: String(ownerId).slice(0, 128),
    createdAt: String(song.createdAt || new Date().toISOString()).slice(0, 40),
  };
}

export function deserializeSongFromFirestore(id, data) {
  const safeParse = (str, fallback) => {
    try {
      return typeof str === 'string' ? JSON.parse(str) : fallback;
    } catch {
      return fallback;
    }
  };
  return {
    id,
    title: data.title || id,
    artist: data.artist || 'Không rõ nghệ sĩ',
    sourceType: data.sourceType || 'catalog',
    youtubeId: data.youtubeId || '',
    youtubeUrl: data.youtubeUrl || '',
    key: data.key || 'C',
    bpm: Number(data.bpm) || 90,
    beatsPerBar: Number(data.beatsPerBar) || 4,
    totalBars: Number(data.totalBars) || 32,
    durationSec: Number(data.durationSec) || 120,
    capoText: data.capoText || 'Không cần capo',
    mainLoopStart: Number(data.mainLoopStart) || 1,
    mainLoopEnd: Number(data.mainLoopEnd) || 8,
    recommendedStyles: safeParse(data.recommendedStylesJson, []),
    chordsSummary: safeParse(data.chordsSummaryJson, []),
    beatsSimple: safeParse(data.beatsSimpleJson, []),
    beatsFull: safeParse(data.beatsFullJson, []),
    exercises: safeParse(data.exercisesJson, []),
    analyzedAt: data.analyzedAt || '',
    isPublic: Boolean(data.isPublic),
    ownerId: data.ownerId || 'system',
    createdAt: data.createdAt || '',
  };
}
