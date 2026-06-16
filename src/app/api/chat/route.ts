import { NextRequest, NextResponse } from 'next/server';

export const runtime = 'edge';

import { GoogleGenerativeAI } from '@google/generative-ai';

interface ParsedIntent {
  type: 'predict' | 'results' | 'stats' | 'deep_query' | 'filter' | 'update' | 'lottery_status' | 'next_draw' | 'lottery_predict' | 'none';
  gameType: string;
  padLen: number;
  number: string | null;
  numbers: string[];
  position: string | null;
  structure: string | null;
  date: string | null;
  drawId: number | null;
}

function b18Fmt(n: number): string {
  const d1 = Math.floor(n / 49);
  const d2 = Math.floor((n % 49) / 7);
  const d3 = n % 7;
  return `${d1}-${d2}-${d3}`;
}

function fmtNum(n: number, gameType: string, padLen: number): string {
  return gameType === 'bingo18' ? b18Fmt(n) : String(n).padStart(padLen, '0');
}

function detectIntent(msg: string, historyMsgs: any[]): ParsedIntent {
  const lower = msg.toLowerCase();
  const defaultIntent: ParsedIntent = {
    type: 'none', gameType: 'max3d', padLen: 3,
    number: null, numbers: [], position: null, structure: null,
    date: null, drawId: null,
  };

  const dateMatch = msg.match(/\b(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{4})\b/);
  if (dateMatch) {
    defaultIntent.date = `${dateMatch[1].padStart(2, '0')}/${dateMatch[2].padStart(2, '0')}/${dateMatch[3]}`;
  }

  const drawMatch = msg.match(/(?:kỳ|ky|kỳ quay|draw|#)\s*(\d+)/i);
  if (drawMatch) defaultIntent.drawId = parseInt(drawMatch[1], 10);

  const extractedNumbers = msg.match(/\b\d{3}\b/g);
  defaultIntent.numbers = extractedNumbers || [];

  if (/cập nhật|tải mới|cào mới|update/i.test(lower)) {
    defaultIntent.type = 'update';
  }

  // Lottery schedule / today / next draw intents
  const isLotteryStatusIntent = /hôm nay.*quay|hom nay.*quay|xổ số.*hôm nay|xo so.*hom nay|lottery.*today|schedule|lịch.*quay|lich.*quay|ngày nào.*quay|ngay nao.*quay|có game nào|co game nao|game.*nào.*hôm nay|bao nhiêu.*kỳ|bao nhieu.*ky|kỳ.*nào.*quay|ky nao.*quay/i.test(lower);
  const isNextDrawIntent = /kỳ tiếp theo|ky tiep theo|kế tiếp|ke tiep|tiếp theo|tiep theo|sắp quay|sap quay|bao giờ.*quay|bao gio.*quay|giờ.*quay|gio.*quay|khi nào.*quay|khi nao.*quay|còn bao lâu|con bao lau|next draw|kỳ sau|ky sau|kỳ mới|ky moi/i.test(lower);
  const isLotteryPredictIntent = /dự đoán.*kỳ|du doan.*ky|predict.*next|dự đoán.*tiếp|du doan.*tiep|gợi ý.*kỳ|goi y.*ky|số.*nên.*chọn|so.*nen.*chon|nên chơi|nen choi|chơi gì|choi gi|đánh gì|danh gi|set lô|set lo|lô.*nên|lo.*nen/i.test(lower);

  const isStatsIntent = /thống kê|thong ke|số nóng|so nong|số lạnh|so lanh|tần suất|tan suat|chu kỳ|chu ky|bao lâu|gan.*kỳ|ra nhiều|ra it|chưa ra|tần số|phân phối|distribution|frequency/i.test(lower);
  const isResultIntent = /kết quả|ket qua|kqxs|mới nhất|moi nhat|hôm nay|hom qua|giải.*đặc biệt|giải.*nhất|giải.*nhì|giải.*ba|trúng thưởng|kỳ quay|quay thưởng|về nhiều|về ít/i.test(lower);
  const isDeepIntent = /tra\s*cứu|tra\s*cuu|tìm\s*số|phân\s*tích\s*số|kiểm\s*tra|vòng\s*đời|gan\s*bao\s*lâu|xuất\s*hiện.*bao\s*nhiêu|hộ\s*tống|escort|deep\s*query|số.*ra.*nhiều.*không/i.test(lower);
  const isFilterIntent = /kép|kep|chia.*3|tổng.*chẵn|tong.*chan|bóng|âm.*dương|ngũ.*hành|vị.*trí|giải.*[123]|cầu.*vị\s*trí|structure|lọc.*cầu|loc.*cau/i.test(lower);

    // === DETECT GAME TYPE ===
    const detectGame = (): string => {
      if (/bingo18|bingo/i.test(lower)) return 'bingo18';
      if (/lotto|5\/35|535|loto/i.test(lower)) return 'lotto535';
      if (/mega|6\/45|645/i.test(lower)) return 'mega645';
      if (/power|6\/55|655/i.test(lower)) return 'power655';
      if (/keno/i.test(lower)) return 'keno';
      if (/max.*3d.*pro|pro.*3d|max3dpro|max\s*3d\s*pro/i.test(lower)) return 'max3dpro';
      if (/max\s*3d|max3d|3d/i.test(lower)) return 'max3d';
      // Fallback: numbers suggest game type
      if (/\b(?:bingo|b18)\b/i.test(lower)) return 'bingo18';
      if (/\b(?:lotto|loto|535)\b/i.test(lower)) return 'lotto535';
      if (/\b(?:mega|645|45)\b/i.test(lower)) return 'mega645';
      if (/\b(?:power|655|55)\b/i.test(lower)) return 'power655';
      if (/\bkeno\b/i.test(lower)) return 'keno';
      for (let i = historyMsgs.length - 1; i >= 0; i--) {
        const c = historyMsgs[i].content.toLowerCase();
        if (/bingo18|bingo/i.test(c)) return 'bingo18';
        if (/lotto|5\/35|535|loto/i.test(c)) return 'lotto535';
        if (/mega|6\/45|645/i.test(c)) return 'mega645';
        if (/power|6\/55|655/i.test(c)) return 'power655';
        if (/keno/i.test(c)) return 'keno';
        if (/pro/i.test(c)) return 'max3dpro';
        if (/max\s*3d|max3d|3d/i.test(c)) return 'max3d';
      }
      return 'max3d';
    };

  const gameType = detectGame();
  const padLen = gameType === 'bingo18' ? 1 : (gameType === 'lotto535' || gameType === 'mega645' || gameType === 'power655' || gameType === 'keno') ? 2 : 3;

  // === DETECT POSITION & STRUCTURE ===
  let pos: string | null = null;
  if (/đặc\s*biệt\s*1|db1|đầu|dau/i.test(lower)) pos = 'Đặc biệt 1';
  else if (/đặc\s*biệt\s*2|db2|cuối|cuoi/i.test(lower)) pos = 'Đặc biệt 2';
  else if (/vị\s*trí|cầu\s*vị\s*trí|giải/i.test(lower)) {
    const m = lower.match(/(giải\s+[a-z0-9_]+|[a-z]+\s+\d+)/i);
    if (m) pos = m[0];
  }

  let struct: string | null = null;
  if (/kép|kep/i.test(lower)) struct = 'kep';
  else if (/chia\s*hết\s*cho\s*3|chia\s*3/i.test(lower)) struct = 'div3';
  else if (/tổng\s+chẵn|tong\s*chan/i.test(lower)) struct = 'even_sum';
  else if (/bóng|âm\s+dương|ngũ\s+hành/i.test(lower)) struct = 'yin_yang';

  // === INTENT PRIORITY ===
  // Compound "kết quả hôm nay" → results (ưu tiên cao nhất để không bị predict nuốt)
  if (/kết quả.*(hôm nay|hom nay|hôm qua|hom qua|mới nhất|moi nhat)/i.test(lower)) {
    return { ...defaultIntent, type: 'results', gameType, padLen };
  }
  // "kết quả lotto 5/35" hoặc "kết quả bingo" → results
  if (/kết quả.*(lotto|mega|power|bingo|keno|max.*3d|5\/35|35|45|55)/i.test(lower)) {
    return { ...defaultIntent, type: 'results', gameType, padLen };
  }
  // Lottery schedule / today / next draw — ưu tiên cao
  if (isLotteryStatusIntent) {
    return { ...defaultIntent, type: 'lottery_status', gameType, padLen };
  }
  if (isNextDrawIntent) {
    return { ...defaultIntent, type: 'next_draw', gameType, padLen };
  }
  if (isLotteryPredictIntent) {
    return { ...defaultIntent, type: 'lottery_predict', gameType, padLen };
  }
  const isPredictIntent = /dự đoán|predict|du doan|số nào|con số|kỳ tới|kỷ tới|kỳ sau|kỷ sau|tiếp theo|xổ số|may mắn|hom nay|đồng thuận|soi cầu|soi cau|so cầu|bắt số|số đẹp|số may mắn|tư vấn|chốt số|số hôm nay|phân tích.*kỳ|con số.*hôm nay|dự đoán.*số|so cau|bat so|so dep|tu van|chot so/i.test(lower);
  if (isDeepIntent && extractedNumbers?.length === 1) {
    return { ...defaultIntent, type: 'deep_query', gameType, padLen, number: extractedNumbers[0] };
  }
  if (isFilterIntent) {
    return { ...defaultIntent, type: 'filter', gameType, padLen, position: pos, structure: struct };
  }
  if (isPredictIntent) {
    return { ...defaultIntent, type: 'predict', gameType, padLen };
  }
  if (isStatsIntent) {
    return { ...defaultIntent, type: 'stats', gameType, padLen };
  }
  if (isResultIntent || defaultIntent.date || defaultIntent.drawId) {
    return { ...defaultIntent, type: 'results', gameType, padLen };
  }

  return defaultIntent;
}

const OLLAMA_CHAT_MODEL = process.env.OLLAMA_CHAT_MODEL || 'qwen2.5:7b';
const OLLAMA_LYRICS_MODEL = process.env.OLLAMA_LYRICS_MODEL || 'qwen2.5:7b';
const OLLAMA_URL = process.env.OLLAMA_URL || 'http://localhost:11434/api/chat';

// --- Bộ nhớ đệm đơn giản (60s TTL) ---
const _cache = new Map<string, { data: any; ts: number }>();
const CACHE_TTL = 60_000;
function _getCached<T>(key: string): T | null {
  const e = _cache.get(key);
  if (e && Date.now() - e.ts < CACHE_TTL) return e.data as T;
  _cache.delete(key);
  return null;
}
function _setCache(key: string, data: any) {
  _cache.set(key, { data, ts: Date.now() });
}

// Các từ khoá nhận diện yêu cầu viết lyrics
const LYRICS_KEYWORDS = [
  'viết bài hát', 'viet bai hat',
  'sáng tác', 'sang tac',
  'lyrics', 'lyric',
  'lời bài hát', 'loi bai hat',
  'viết lời', 'viet loi',
  'tạo bài hát', 'tao bai hat',
  'sinh lyrics', 'sinh lyric',
  'compose',
  'bài nhạc', 'bai nhac',
  'viết nhạc', 'viet nhac',
  'tạo nhạc', 'tao nhac',
  'ca khúc', 'ca khuc',
  'bài hát', 'bai hat',
  'bản nhạc', 'ban nhac',
  'viết bài', 'viet bai',
  'ballad', 'folk-pop', 'vinahouse', 'bolero', 'cổ trang', 'co trang',
  'verse', 'chorus', 'bridge', 'ca từ', 'ca tu', 'lời nhạc', 'loi nhac',
  'r&b', 'rnb', 'trap', 'rap', 'hip hop', 'jazz', 'blues', 'rock',
  'trịnh', 'acoustic', 'dân ca', 'edm', 'dubstep', 'electronic',
  'cách mạng', 'cổ phong', 'bán cổ',
  // Love song keywords
  'tình yêu', 'tinh yeu', 'tình đơn phương', 'tinh don phuong',
  'chia tay', 'tan vỡ', 'tan vo', 'đơn phương', 'don phuong',
  'hạnh phúc', 'hanh phuc', 'mãnh liệt', 'manh liet',
  'tự sự', 'tu su', 'ẩn dụ', 'an du', 'hy vọng', 'hy vong',
  'nhớ nhung', 'nho nhung', 'kỷ niệm', 'ky niem',
  'yêu nhau', 'yeu nhau', 'tình đôi', 'tinh doi',
  'ngọt ngào', 'ngot ngao', 'romantic', 'love',
  // Gen Z / Youth music keywords
  'nhạc trẻ', 'nhac tre', 'gen z', 'genz', 'thanh xuân', 'thanh xuan',
  'tuổi trẻ', 'tuoi tre', 'trẻ trung', 'tre trung', 'v-pop', 'vpop',
  'pop việt', 'pop viet', 'nhí nhảnh', 'nhi nhanh', 'tinh nghịch', 'tinh nghich',
  'dễ thương', 'de thuong', 'vui tươi', 'vui toi', 'cuộc sống', 'cuoc song',
  'đời thường', 'doi thuong', 'hàng ngày', 'hang ngay', 'bạn bè', 'ban be',
  'tình bạn', 'tinh ban', 'ước mơ', 'uoc mo', 'freedom', 'youth', 'teen',
  // Continue lyrics keywords
  'tiếp tục', 'tiep tuc', 'viết tiếp', 'viet tiep', 'continue',
  // Complete lyrics keywords
  'ghép ý', 'ghep y', 'hoàn chỉnh', 'hoan chinh', 'viết từ câu', 'viet tu cau',
];

function detectLyricsIntent(message: string): boolean {
  const lower = message.toLowerCase();
  return LYRICS_KEYWORDS.some(kw => lower.includes(kw));
}

function detectContinueIntent(message: string): boolean {
  const lower = message.toLowerCase();
  return ['tiếp tục', 'tiep tuc', 'viết tiếp', 'viet tiep', 'continue'].some(k => lower.includes(k));
}
function detectCompleteIntent(message: string): boolean {
  const lower = message.toLowerCase();
  return ['ghép ý', 'ghep y', 'hoàn chỉnh', 'hoan chinh', 'viết từ câu', 'viet tu cau'].some(k => lower.includes(k));
}

function detectSunoPromptIntent(message: string): boolean {
  const lower = message.toLowerCase();
  const promptKeywords = [
    'tạo prompt', 'tao prompt',
    'suno prompt',
    'tạo suno', 'tao suno',
    'sinh prompt', 'sinh suno',
    'lấy prompt', 'lay prompt',
    'prompt suno',
    'tạo music prompt', 'tao music prompt',
  ];
  return promptKeywords.some(kw => lower.includes(kw));
}

function extractEditSection(message: string): string {
  const lower = message.toLowerCase();
  if (/verse\s*1/i.test(lower)) return 'Verse 1';
  if (/verse\s*2/i.test(lower)) return 'Verse 2';
  if (/verse/i.test(lower)) return 'Verse';
  if (/pre.?chorus|pre.?chorus/i.test(lower)) return 'Pre-Chorus';
  if (/chorus/i.test(lower)) return 'Chorus';
  if (/bridge/i.test(lower)) return 'Bridge';
  if (/climax|đỉnh|cao trào/i.test(lower)) return 'Chorus Climax';
  if (/outro/i.test(lower)) return 'Outro';
  if (/intro/i.test(lower)) return 'Intro';
  return '';
}

function parseLyricsRequest(message: string) {
  const lower = message.toLowerCase();
  let genre = 'Ballad';
  let tone = 'buồn';
  let voice = ''; // Mặc định: nữ

  // Voice detection — giọng nam/nữ
  if (lower.includes('giọng nữ') || lower.includes('giong nu') || lower.includes('nữ') || lower.includes('nu') || lower.includes('female')) voice = 'nữ';
  else if (lower.includes('giọng nam') || lower.includes('giong nam') || lower.includes('nam') || lower.includes('male')) voice = 'nam';

  // Genre detection — tất cả thể loại nhạc Việt Nam
  if (lower.includes('bolero')) genre = 'Bolero';
  else if (lower.includes('dân ca') || lower.includes('dan ca') || lower.includes('quan họ') || lower.includes('quan ho') || lower.includes('chèo') || lower.includes('cheo')) genre = 'Dân Ca Việt Nam';
  else if (lower.includes('folk') || lower.includes('miền tây') || lower.includes('mien tay') || lower.includes('sông nước') || lower.includes('song nuoc')) genre = 'Folk-Pop Miền Tây';
  else if (lower.includes('vinahouse') || lower.includes('dance') || lower.includes('edm pop')) genre = 'Vinahouse';
  else if (lower.includes('r&b') || lower.includes('rnb') || lower.includes('trap') || lower.includes('rhythm')) genre = 'R&B';
  else if (lower.includes('rap') || lower.includes('hip hop') || lower.includes('hip-hop')) genre = 'Rap / Hip-Hop';
  else if (lower.includes('cổ trang') || lower.includes('co trang') || lower.includes('cổ phong') || lower.includes('co phong') || lower.includes('bán cổ')) genre = 'Cổ trang';
  else if (lower.includes('rock') || lower.includes('metal') || lower.includes('alternative')) genre = 'Rock';
  else if (lower.includes('jazz') || lower.includes('blues') || lower.includes('soul')) genre = 'Jazz / Blues';
  else if (lower.includes('trịnh') || lower.includes('trinh') || lower.includes('acoustic')) genre = 'Trịnh / Acoustic';
  else if (lower.includes('cách mạng') || lower.includes('cach mang') || lower.includes('hào hùng') || lower.includes('hao hung') || lower.includes('yêu nước')) genre = 'Cách mạng';
  else if (lower.includes('edm') || lower.includes('dubstep') || lower.includes('electronic') || lower.includes('electro')) genre = 'EDM / Dubstep';
  else if (lower.includes('nhạc trẻ') || lower.includes('nhac tre') || lower.includes('gen z') || lower.includes('genz') || lower.includes('thanh xuân') || lower.includes('thanh xuan') || lower.includes('tuổi trẻ') || lower.includes('tuoi tre') || lower.includes('trẻ trung') || lower.includes('tre trung') || lower.includes('v-pop') || lower.includes('vpop') || lower.includes('pop việt') || lower.includes('pop viet') || lower.includes('pop')) genre = 'Nhạc Trẻ GenZ';

  // Tone detection — mở rộng (love song themes)
  if (lower.includes('vui') || lower.includes('sôi động') || lower.includes('soi dong') || lower.includes('hào hứng') || lower.includes('hao hung') || lower.includes('tươi sáng') || lower.includes('tuoi sang')) tone = 'vui';
  else if (lower.includes('hoài niệm') || lower.includes('hoai niem') || lower.includes('nhớ') || lower.includes('nho') || lower.includes('hoài cổ') || lower.includes('hoai co')) tone = 'hoài niệm';
  else if (lower.includes('hào hùng') && !genre.includes('Cách mạng') || lower.includes('mạnh mẽ') || lower.includes('manh me')) tone = 'hào hùng';
  else if (lower.includes('lãng mạn') || lower.includes('lang man') || lower.includes('tình yêu') || lower.includes('tinh yeu') || lower.includes('ngọt ngào') || lower.includes('ngot ngao')) tone = 'lãng mạn';
  else if (lower.includes('sâu lắng') || lower.includes('sau lang') || lower.includes('sâu sắc') || lower.includes('sau sac') || lower.includes('suy tư') || lower.includes('suy tu')) tone = 'sâu lắng';
  else if (lower.includes('da diết') || lower.includes('da diet') || lower.includes('đau') || lower.includes('dau') || lower.includes('khắc khoải') || lower.includes('khac khoai')) tone = 'da diết';
  // Love song specific tones
  else if (lower.includes('đơn phương') || lower.includes('don phuong') || lower.includes('yêu thầm') || lower.includes('yeu tham') || lower.includes('thầm yêu')) tone = 'đơn phương';
  else if (lower.includes('tan vỡ') || lower.includes('tan vo') || lower.includes('chia tay') || lower.includes('chia tay') || lower.includes('đổ vỡ') || lower.includes('do vo')) tone = 'tan vỡ';
  else if (lower.includes('hạnh phúc') || lower.includes('hanh phuc') || lower.includes('vui vẻ') || lower.includes('vui ve') || lower.includes('cuộc sống') || lower.includes('cuoc song')) tone = 'hạnh phúc';
  else if (lower.includes('mãnh liệt') || lower.includes('manh liet') || lower.includes('cuồng nhiệt') || lower.includes('cuong nhiet') || lower.includes('đam mê') || lower.includes('dam me')) tone = 'mãnh liệt';
  else if (lower.includes('tự sự') || lower.includes('tu su') || lower.includes('kể chuyện') || lower.includes('ke chuyen') || lower.includes('hồi tưởng') || lower.includes('hoi tuong')) tone = 'tự sự';
  else if (lower.includes('ẩn dụ') || lower.includes('an du') || lower.includes('thiên nhiên') || lower.includes('thien nhien') || lower.includes('mưa') || lower.includes('mua') || lower.includes('gió') || lower.includes('gio') || lower.includes('hoa')) tone = 'ẩn dụ';
  else if (lower.includes('hy vọng') || lower.includes('hy vong') || lower.includes('tương lai') || lower.includes('tuong lai') || lower.includes('mới') || lower.includes('moi')) tone = 'hy vọng';
  else if (lower.includes('nhớ nhung') || lower.includes('nho nhung') || lower.includes('kỷ niệm') || lower.includes('ky niem') || lower.includes('xưa') || lower.includes('xua')) tone = 'nhớ nhung';
  // Gen Z / Youth music tones
  else if (lower.includes('gen z') || lower.includes('genz') || lower.includes('thanh xuân') || lower.includes('thanh xuan') || lower.includes('tuổi trẻ') || lower.includes('tuoi tre') || lower.includes('trẻ trung') || lower.includes('tre trung')) tone = 'gen z';
  else if (lower.includes('vui tươi') || lower.includes('vui toi') || lower.includes('nhí nhảnh') || lower.includes('nhi nhanh') || lower.includes('tinh nghịch') || lower.includes('tinh nghich') || lower.includes('dễ thương') || lower.includes('de thuong')) tone = 'vui';

  return { genre, tone, voice, prompt: message };
}

function formatDataContextToMarkdown(raw: string): string {
  if (!raw) return "";
  const sections: { title: string; content: string[] }[] = [];
  const lines = raw.split('\n');
  let currentSection: { title: string; content: string[] } | null = null;
  
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed) continue;
    if (trimmed.startsWith('[') && trimmed.endsWith(']')) {
      const title = trimmed.substring(1, trimmed.length - 1);
      currentSection = { title, content: [] };
      sections.push(currentSection);
    } else {
      if (currentSection) {
        currentSection.content.push(line);
      } else {
        currentSection = { title: "Thông tin chung", content: [line] };
        sections.push(currentSection);
      }
    }
  }

  let markdown = "";
  for (const sec of sections) {
    const title = sec.title.toUpperCase();
    const body = sec.content;
    
    if (title.startsWith("KẾT QUẢ")) {
      markdown += `\n### 📊 ${sec.title}\n\n`;
      markdown += `| Chỉ số | Chi tiết |\n| :--- | :--- |\n`;
      for (const b of body) {
        const itemTrimmed = b.trim().replace(/^-\s*/, '');
        const colonIndex = itemTrimmed.indexOf(':');
        if (colonIndex !== -1) {
          const key = itemTrimmed.substring(0, colonIndex).trim();
          const val = itemTrimmed.substring(colonIndex + 1).trim();
          const formattedVal = (key.includes("Bộ số") || key.includes("Kết quả") || key.includes("Giải") || key.includes("Bộ số chính") || key.includes("Số đặc biệt")) ? `\`${val}\`` : val;
          markdown += `| **${key}** | ${formattedVal} |\n`;
        } else {
          markdown += `| **Thông tin** | ${itemTrimmed} |\n`;
        }
      }
    } else if (title === "THỐNG KÊ") {
      markdown += `\n### 📈 Thống kê tần suất\n\n`;
      markdown += `| Chỉ số | Chi tiết |\n| :--- | :--- |\n`;
      for (const b of body) {
        const itemTrimmed = b.trim();
        if (itemTrimmed.includes('|')) {
          const parts = itemTrimmed.split('|');
          for (const p of parts) {
            const colonIndex = p.indexOf(':');
            if (colonIndex !== -1) {
              const key = p.substring(0, colonIndex).trim();
              const val = p.substring(colonIndex + 1).trim();
              const formattedVal = (key === "Gần nhất" || key === "Kỳ") ? `\`${val}\`` : val;
              markdown += `| **${key}** | ${formattedVal} |\n`;
            }
          }
        } else {
          const colonIndex = itemTrimmed.indexOf(':');
          if (colonIndex !== -1) {
            const key = itemTrimmed.substring(0, colonIndex).trim();
            const val = itemTrimmed.substring(colonIndex + 1).trim();
            const formattedVal = (key.includes("Nóng") || key.includes("Lạnh") || key.includes("Gan")) ? `\`${val}\`` : val;
            markdown += `| **${key}** | ${formattedVal} |\n`;
          } else {
            markdown += `| **Thông tin** | ${itemTrimmed} |\n`;
          }
        }
      }
    } else if (title === "LỊCH QUAY") {
      markdown += `\n### 📅 Chi tiết lịch quay game\n\n`;
      markdown += `| Mục | Chi tiết |\n| :--- | :--- |\n`;
      for (const b of body) {
        const itemTrimmed = b.trim();
        const colonIndex = itemTrimmed.indexOf(':');
        if (colonIndex !== -1) {
          const key = itemTrimmed.substring(0, colonIndex).trim();
          let val = itemTrimmed.substring(colonIndex + 1).trim();
          if (key === "Kỳ quay tới") {
            val = `**${val}**`;
          }
          markdown += `| **${key}** | ${val} |\n`;
        } else {
          markdown += `| **Lưu ý** | ${itemTrimmed} |\n`;
        }
      }
    } else if (title === "LỊCH QUAY TẤT CẢ GAME") {
      markdown += `\n### ⏰ Lịch quay tất cả loại hình xổ số\n\n`;
      markdown += `| Loại game | Lịch quay và Khung giờ |\n| :--- | :--- |\n`;
      for (const b of body) {
        const itemTrimmed = b.trim().replace(/^-\s*/, '');
        const colonIndex = itemTrimmed.indexOf(':');
        if (colonIndex !== -1) {
          const key = itemTrimmed.substring(0, colonIndex).trim();
          const val = itemTrimmed.substring(colonIndex + 1).trim();
          markdown += `| **${key}** | ${val} |\n`;
        } else {
          markdown += `| **Lưu ý** | ${itemTrimmed} |\n`;
        }
      }
    } else if (title === "KẾT QUẢ DỰ ĐOÁN TỪ HỆ THỐNG — TRÌNH BÀY NGUYÊN VĂN") {
      markdown += `\n### 🎯 Kết quả dự đoán hệ thống\n\n`;
      markdown += body.join('\n') + `\n\n`;
    } else if (title === "KỲ QUAY MỚI NHẤT") {
      markdown += `\n### 📍 Kỳ quay mới nhất\n\n`;
      markdown += `| Kỳ | Ngày |\n| :--- | :--- |\n`;
      for (const b of body) {
        const itemTrimmed = b.trim();
        if (itemTrimmed.includes('|')) {
          const parts = itemTrimmed.split('|');
          let ky = "";
          let ngay = "";
          for (const p of parts) {
            const colonIndex = p.indexOf(':');
            if (colonIndex !== -1) {
              const key = p.substring(0, colonIndex).trim();
              const val = p.substring(colonIndex + 1).trim();
              if (key === "Kỳ") ky = val;
              if (key === "Ngày") ngay = val;
            }
          }
          markdown += `| **${ky}** | ${ngay} |\n`;
        } else {
          markdown += `| **Thông tin** | ${itemTrimmed} |\n`;
        }
      }
    } else {
      markdown += `\n### 🔍 ${sec.title}\n\n`;
      markdown += `| Chỉ số / Thông tin | Giá trị |\n| :--- | :--- |\n`;
      for (const b of body) {
        const itemTrimmed = b.trim().replace(/^-\s*/, '');
        const colonIndex = itemTrimmed.indexOf(':');
        if (colonIndex !== -1) {
          const key = itemTrimmed.substring(0, colonIndex).trim();
          const val = itemTrimmed.substring(colonIndex + 1).trim();
          markdown += `| **${key}** | ${val} |\n`;
        } else {
          markdown += `| **Thông tin** | ${itemTrimmed} |\n`;
        }
      }
    }
  }
  return markdown;
}

export async function POST(req: NextRequest) {
  try {
    const { messages, game_type, intent: bodyIntent } = await req.json();
    const headerBackendUrl = req.headers.get('X-Backend-Url');
    // Mặc định dùng PYTHON_BACKEND_URL (HF Space), fallback về localhost nếu không có
    const defaultBackendUrl = process.env.PYTHON_BACKEND_URL || 'http://127.0.0.1:8098';
    let backendUrl = headerBackendUrl || defaultBackendUrl;
    
    const lastMsg = messages[messages.length - 1]?.content || '';

    // ——— PHÁT HIỆN YÊU CẦU VIẾT/SỬA LYRICS ———
    const hasLyricsInHistory = messages.some((m: any) => 
      m.role === 'ai' && 
      (m.content.includes('sáng tác lyrics') || 
       m.content.includes('Bài hát:') || 
       m.content.includes('[Verse 1]') ||
       m.content.includes('[Chorus]'))
    );
    const isLyricsEdit = hasLyricsInHistory && /sửa|thay|chỉnh|chỉnh sửa|edit|viết lại|cập nhật/i.test(lastMsg);
    // Tránh false positive: "sửa bài hát" khi chưa có lyrics trong history → không vào lyrics flow
    const isEditNoHistory = !hasLyricsInHistory && /sửa|thay|chỉnh|chỉnh sửa|edit|viết lại|cập nhật/i.test(lastMsg);

    // ——— PHÁT HIỆN YÊU CẦU TẠO SUNO PROMPT ———
    if (detectSunoPromptIntent(lastMsg) && hasLyricsInHistory) {
      let genre = 'Ballad';
      let tone = 'buồn';
      let voice = 'nữ';

      // Lấy thể loại, tông, giọng từ lịch sử lyrics
      for (let i = messages.length - 2; i >= 0; i--) {
        const m = messages[i];
        if (m.role === 'ai') {
          const match = m.content.match(/🎵 \*\*Đang sáng tác lyrics (.*?) — Tông: (.*?) — (.*?)\.\.\.\*\*/);
          if (match) {
            genre = match[1];
            tone = match[2];
            voice = match[3].includes('nam') ? 'nam' : 'nữ';
            break;
          }
        }
      }

      try {
        const promptRes = await fetch(`${backendUrl}/generate-suno-prompt`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ prompt: lastMsg, genre, tone, voice, style: '', extra: '', messages: [] }),
          signal: AbortSignal.timeout(30000),
        });
        if (promptRes.ok) {
          const data = await promptRes.json();
          const reply = `🎵 **Suno Prompt** — ${data.genre} | Tông: ${data.tone} | ${data.voice}\n\n\`\`\`\n${data.suno_prompt}\n\`\`\`\n\n📌 **BPM:** ${data.bpm} | **Thể loại:** ${data.genre}\n📝 **Chủ đề:** ${data.theme || lastMsg}\n\n> Copy prompt trên dán vào Suno để tạo nhạc.`;
          return NextResponse.json({ reply });
        }
      } catch {}
      // Fall through nếu lỗi
    }

    if ((detectLyricsIntent(lastMsg) && !isEditNoHistory) || isLyricsEdit) {
      let genre = 'Ballad';
      let tone = 'buồn';

      // Lấy thể loại, tông, giọng từ lịch sử
      for (let i = messages.length - 2; i >= 0; i--) {
        const m = messages[i];
        if (m.role === 'ai') {
          const match = m.content.match(/🎵 \*\*Đang sáng tác lyrics (.*?) — Tông: (.*?) — (.*?)\.\.\.\*\*/);
          if (match) {
            genre = match[1];
            tone = match[2];
            break;
          }
        }
      }

      // Đè bằng phân tích từ tin nhắn mới nhất nếu người dùng ghi rõ thể loại/tông mới
      const parsed = parseLyricsRequest(lastMsg);
      const lower = lastMsg.toLowerCase();
      const hasGenreKeyword = ['ballad', 'folk', 'pop', 'vinahouse', 'dance', 'bolero', 'dân ca', 'dan ca', 'quan họ', 'quan ho', 'chèo', 'cheo', 'r&b', 'rnb', 'trap', 'rhythm', 'rap', 'hip hop', 'hip-hop', 'rock', 'metal', 'alternative', 'cổ trang', 'co trang', 'cổ phong', 'co phong', 'bán cổ', 'cách mạng', 'cach mang', 'hào hùng', 'hao hung', 'yêu nước', 'edm', 'dubstep', 'electronic', 'electro', 'jazz', 'blues', 'soul', 'trịnh', 'trinh', 'acoustic', 'miền tây', 'mien tay', 'sông nước', 'song nuoc', 'nhạc trẻ', 'nhac tre', 'gen z', 'genz', 'thanh xuân', 'thanh xuan', 'tuổi trẻ', 'tuoi tre', 'trẻ trung', 'tre trung', 'v-pop', 'vpop', 'pop việt', 'pop viet'].some(g => lower.includes(g));
      const hasToneKeyword = ['vui', 'sôi động', 'soi dong', 'hào hứng', 'hao hung', 'tươi sáng', 'tuoi sang', 'hoài niệm', 'hoai niem', 'nhớ', 'nho', 'hoài cổ', 'hoai co', 'buồn', 'buon', 'hào hùng', 'hao hung', 'mạnh mẽ', 'manh me', 'lãng mạn', 'lang man', 'tình yêu', 'tinh yeu', 'ngọt ngào', 'ngot ngao', 'sâu lắng', 'sau lang', 'sâu sắc', 'sau sac', 'suy tư', 'suy tu', 'da diết', 'da diet', 'đau', 'dau', 'khắc khoải', 'khac khoai', 'đơn phương', 'don phuong', 'yêu thầm', 'yeu tham', 'thầm yêu', 'tan vỡ', 'tan vo', 'chia tay', 'đổ vỡ', 'do vo', 'hạnh phúc', 'hanh phuc', 'vui vẻ', 'vui ve', 'cuộc sống', 'cuoc song', 'mãnh liệt', 'manh liet', 'cuồng nhiệt', 'cuong nhiet', 'đam mê', 'dam me', 'tự sự', 'tu su', 'kể chuyện', 'ke chuyen', 'hồi tưởng', 'hoi tuong', 'ẩn dụ', 'an du', 'thiên nhiên', 'thien nhien', 'mưa', 'mua', 'gió', 'gio', 'hoa', 'hy vọng', 'hy vong', 'tương lai', 'tuong lai', 'mới', 'moi', 'nhớ nhung', 'nho nhung', 'kỷ niệm', 'ky niem', 'xưa', 'xua', 'gen z', 'genz', 'thanh xuân', 'thanh xuan', 'tuổi trẻ', 'tuoi tre', 'trẻ trung', 'tre trung', 'vui tươi', 'vui toi', 'nhí nhảnh', 'nhi nhanh', 'tinh nghịch', 'tinh nghich', 'dễ thương', 'de thuong'].some(t => lower.includes(t));
      const hasVoiceKeyword = ['giọng nữ', 'giọng nam', 'nữ', 'nam', 'female', 'male'].some(v => lower.includes(v));
      
      if (hasGenreKeyword) genre = parsed.genre;
      if (hasToneKeyword) tone = parsed.tone;
      const voice = hasVoiceKeyword ? parsed.voice : 'nữ'; // Mặc định: nữ
      const prompt = lastMsg;

      // ── Kiểm tra backend có online không (timeout ngắn 4s) ──
      let backendOnline = false;
      try {
        const healthRes = await fetch(`${backendUrl}/`, { signal: AbortSignal.timeout(4000) });
        backendOnline = healthRes.ok;
      } catch {
        backendOnline = false;
      }

      if (!backendOnline) {
        return NextResponse.json({
          reply: `❌ **Backend chưa khởi động.**\n\nKhông thể kết nối đến \`${backendUrl}\`.\n\n**Cách khắc phục:**\n1. Mở thư mục \`D:\\AI SO XO\\backend\`\n2. Chạy lệnh: \`python -m uvicorn main:app --port 8098\`\n3. Đợi 60-120 giây để model load xong\n4. Thử lại`
        });
      }

      // Helper: lấy lyrics từ AI message cuối
      function getLastLyrics(): string {
        for (let i = messages.length - 2; i >= 0; i--) {
          const m = messages[i];
          if (m.role === 'ai') {
            const content = m.content.replace(/^🎵 \*\*Đang sáng tác lyrics .+?\*\*\n\n---\n\n/, '');
            if (content.includes('[Verse 1]') || content.includes('[Chorus]')) return content;
          }
        }
        return '';
      }

      // ── Nếu là edit section ──
      if (isLyricsEdit) {
        const section = extractEditSection(lastMsg);
        const originalLyrics = getLastLyrics();
        const editRes = await fetch(`${backendUrl}/edit-lyrics-section`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'X-Gemini-API-Key': process.env.GEMINI_API_KEY || '' },
          body: JSON.stringify({
            original_lyrics: originalLyrics,
            section: section || 'Chorus',
            instruction: lastMsg,
            genre, tone, voice,
          }),
          signal: AbortSignal.timeout(120_000),
        });
        if (editRes.ok) {
          const data = await editRes.json();
          const label = section ? `**${section}**` : 'bài hát';
          return NextResponse.json({ reply: `✏️ **Đã chỉnh sửa ${label}** — ${genre} | Tông: ${tone}\n\n---\n\n${data.edited_lyrics || 'Không có kết quả.'}` });
        }
      }

      // ── Nếu yêu cầu "tiếp tục" (lyrics bị cut-off) ──
      if (detectContinueIntent(lastMsg) && hasLyricsInHistory) {
        const partialLyrics = getLastLyrics();
        const contRes = await fetch(`${backendUrl}/continue-lyrics`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'X-Gemini-API-Key': process.env.GEMINI_API_KEY || '' },
          body: JSON.stringify({ partial_lyrics: partialLyrics, genre, tone, voice }),
          signal: AbortSignal.timeout(120_000),
        });
        if (contRes.ok) {
          const data = await contRes.json();
          return NextResponse.json({ reply: `▶️ **Tiếp tục lyrics** — ${genre} | Tông: ${tone}\n\n---\n\n${data.continued_lyrics || 'Không có kết quả.'}` });
        }
      }

      // ── Nếu yêu cầu "ghép ý" (hoàn chỉnh từ 1-2 câu) ──
      if (detectCompleteIntent(lastMsg)) {
        const completeRes = await fetch(`${backendUrl}/complete-lyrics`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'X-Gemini-API-Key': process.env.GEMINI_API_KEY || '' },
          body: JSON.stringify({ seed_lines: prompt, genre, tone, voice }),
          signal: AbortSignal.timeout(120_000),
        });
        if (completeRes.ok) {
          const data = await completeRes.json();
          return NextResponse.json({ reply: `🤝 **Hoàn chỉnh lyrics từ ý của bạn** — ${genre} | Tông: ${tone}\n\n---\n\n${data.completed_lyrics || 'Không có kết quả.'}` });
        }
      }

      // ── Gọi endpoint sinh lyrics mới (với retry 1 lần) ──
      let lyricsRes: Response | null = null;
      let lyricsError = '';

      for (let attempt = 1; attempt <= 2; attempt++) {
        try {
          lyricsRes = await fetch(`${backendUrl}/generate-lyrics`, {
            method: 'POST',
            headers: { 
              'Content-Type': 'application/json',
              'X-Gemini-API-Key': process.env.GEMINI_API_KEY || ''
            },
            body: JSON.stringify({ 
              prompt, 
              genre, 
              tone,
              voice,
              style: '',
              extra: '',
              messages: messages.map((m: any) => ({
                role: m.role === 'ai' ? 'assistant' : m.role,
                content: m.content
              }))
            }),
            signal: AbortSignal.timeout(180_000),
          });
          if (lyricsRes.ok) break; // Thành công → thoát vòng lặp
          lyricsError = `HTTP ${lyricsRes.status}`;
          lyricsRes = null;
        } catch (err: any) {
          lyricsError = err?.message || String(err);
          lyricsRes = null;
          if (attempt < 2) await new Promise(r => setTimeout(r, 1500)); // Đợi 1.5s trước khi retry
        }
      }

      if (!lyricsRes) {
        return NextResponse.json({
          reply: `❌ **Không thể sinh lyrics.**\n\nLỗi kết nối đến backend: \`${lyricsError}\`\n\n**Gợi ý:**\n- Kiểm tra backend đang chạy trên port 8098\n- Kiểm tra Ollama đang chạy: \`ollama serve\`\n- Thử lại sau vài giây`
        });
      }

      // Gửi header prefix thể loại trước khi stream
      const voiceLabel = voice === 'nam' ? 'giọng nam' : 'giọng nữ';
      const prefix = `🎵 **Đang sáng tác lyrics ${genre} — Tông: ${tone} — ${voiceLabel}...**\n\n---\n\n`;

      const stream = new ReadableStream({
        async start(controller) {
          controller.enqueue(new TextEncoder().encode(prefix));
          const reader = lyricsRes!.body?.getReader();
          if (!reader) { controller.close(); return; }
          try {
            while (true) {
              const { done, value } = await reader.read();
              if (done) break;
              controller.enqueue(value);
            }
          } finally {
            reader.releaseLock();
            controller.close();
          }
        }
      });

      return new Response(stream, {
        headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Transfer-Encoding': 'chunked' }
      });
    }



    // === SỬ DỤNG INTENT-DRIVEN DATA PROCESSING ===
    const intent = detectIntent(lastMsg, messages);
    // Cho phép ghi đè game_type và intent từ request body
    const validGameTypes = ['max3d','max3dpro','lotto535','mega645','power655','keno','bingo18'];
    const validIntents = ['predict','results','stats','deep_query','filter','update','none'];
    if (game_type && validGameTypes.includes(game_type)) {
      intent.gameType = game_type;
      intent.padLen = game_type === 'bingo18' ? 1 : (game_type === 'lotto535' || game_type === 'mega645' || game_type === 'power655' || game_type === 'keno') ? 2 : 3;
    }
    if (bodyIntent && validIntents.includes(bodyIntent)) {
      intent.type = bodyIntent as any;
    }
    let backendPrediction = "";
    let backendStats: Record<string, any> | null = null;
    let advancedPredData: Record<string, any> | null = null;
    let filterQueryData: Record<string, any> | null = null;
    let deepQueryData: Record<string, any> | null = null;
    let backendError = "";
    let latestDrawDetails = "";
    let resultsData: { found: boolean; count: number; results: any[]; latest_draw_id?: number; draw_date?: string } | null = null;
    let feedbackReport: any = null;
    let scheduleData: any = null;
    let lotteryStatusData: any = null;
    let nextDrawData: any = null;
    let lotteryPredictData: any = null;
    console.log("DEBUG [chat/route.ts] — handler loaded, intent:", intent.type, "game:", intent.gameType);
    let padLen = intent.padLen;
    let outerGameType = intent.gameType;

    if (intent.type !== 'none') {
      const { gameType } = intent;

      // Auto-update nếu người dùng yêu cầu
      if (intent.type === 'update' || /cập nhật|tải mới|cào mới|update/i.test(lastMsg.toLowerCase())) {
        try {
          const updRes = await fetch(`${backendUrl}/auto-update`, { method: 'POST', signal: AbortSignal.timeout(10000) });
          if (updRes.ok) {
            const updData = await updRes.json();
            const msg = updData.message || 'Đã khởi động cập nhật dữ liệu.';
            return NextResponse.json({ reply: `🔄 **Cập nhật dữ liệu**

${msg}

⏳ Quá trình chạy ngầm trong 1-2 phút. Hãy gõ "kết quả [game]" sau đó để xem dữ liệu mới.` });
          }
        } catch {}
        return NextResponse.json({ reply: '❌ **Không thể kết nối backend để cập nhật.**\n\nVui lòng kiểm tra backend đã chạy chưa.' });
      }

      // === Kiểm tra backend online trước khi fetch (predict/stats/results/filter/deep_query) ===
      if (!['none', 'update'].includes(intent.type)) {
        try {
          const hc = await fetch(`${backendUrl}/`, { signal: AbortSignal.timeout(4000) });
          if (!hc.ok) throw new Error('not ok');
        } catch {
          return NextResponse.json({
            reply: `❌ **Backend chưa khởi động.**

Không thể kết nối đến \`${backendUrl}\`.

**Cách khắc phục:**
1. Mở thư mục \`D:\\AI SO XO\\backend\`
2. Chạy lệnh: \`python -m uvicorn main:app --host 0.0.0.0 --port 8098\`
3. Đợi 60-120 giây để model load xong
4. Quay lại chat và gửi lại tin nhắn

📌 *Sau khi có backend, chức năng phân tích dự đoán, thống kê, kết quả sẽ hoạt động.*

*Vui lòng cập nhật \`X-Backend-Url\` trong Cài đặt nếu backend chạy port khác.*`
          });
        }
      }

      const requests: Promise<any>[] = [];

      const FETCH_TIMEOUT = 12000;

      // === Dùng cache cho dữ liệu ít thay đổi (stats, schedule, feedback) ===
      const chatDataCacheKey = `chat-data:${gameType}`;
      let chatDataCached = _getCached<any>(chatDataCacheKey);

      if (!chatDataCached) {
        // Gom 5 endpoints → 1 call
        requests.push(
          fetch(`${backendUrl}/chat-data?game_type=${gameType}`, { signal: AbortSignal.timeout(FETCH_TIMEOUT) })
            .then(async r => {
              if (r.ok) {
                const data = await r.json();
                _setCache(chatDataCacheKey, data);
                return data;
              }
              throw new Error('chat-data failed');
            })
        );
      } else {
        // Dùng dữ liệu cached, parse ngay
        backendStats = chatDataCached.stats;
        resultsData = chatDataCached.results?.found ? chatDataCached.results : null;
        if (chatDataCached.frequency) {
          advancedPredData = advancedPredData || {};
          Object.assign(advancedPredData, {
            frequency: chatDataCached.frequency.digit_frequency,
            lo_gan_top20: chatDataCached.frequency.lo_gan_top20,
            hot_cold: chatDataCached.frequency.hot_cold,
            chi_square: chatDataCached.frequency.chi_square,
          });
        }
        feedbackReport = chatDataCached.feedback;
        scheduleData = chatDataCached.schedule;
      }

      // === Fetch intent-specific (luôn fresh, không cache) ===
      if (intent.type === 'predict' || intent.type === 'stats') {
        requests.push(
          fetch(`${backendUrl}/predict`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ query: lastMsg, game_type: gameType }), signal: AbortSignal.timeout(FETCH_TIMEOUT) }),
          fetch(`${backendUrl}/advanced-predict?game_type=${gameType}`, { signal: AbortSignal.timeout(FETCH_TIMEOUT) }),
          fetch(`${backendUrl}/pattern-context?game_type=${gameType}`, { signal: AbortSignal.timeout(3000) })
        );
      }
      // Thống kê chi tiết khi user yêu cầu
      if (intent.type === 'stats') {
        requests.push(
          fetch(`${backendUrl}/statistics/${gameType}?last_n=100`, { signal: AbortSignal.timeout(10000) })
        );
      }

      if (intent.type === 'deep_query' && intent.number) {
        requests.push(
          fetch(`${backendUrl}/deep-query`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ number: intent.number, game_type: gameType }), signal: AbortSignal.timeout(FETCH_TIMEOUT) })
        );
      }

      if (intent.type === 'filter') {
        requests.push(
          fetch(`${backendUrl}/query-filter`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ game_type: gameType, numbers: intent.numbers.length > 0 ? intent.numbers : null, position: intent.position, structure: intent.structure }), signal: AbortSignal.timeout(5000) })
        );
      }

      // Lottery status / next draw / lottery predict intents
      if (intent.type === 'lottery_status') {
        requests.push(
          fetch(`${backendUrl}/today-lottery`, { signal: AbortSignal.timeout(5000) })
        );
      }
      if (intent.type === 'next_draw') {
        requests.push(
          fetch(`${backendUrl}/next-draw/${gameType}`, { signal: AbortSignal.timeout(5000) })
        );
      }
      if (intent.type === 'lottery_predict') {
        requests.push(
          fetch(`${backendUrl}/expert-predict?game=${gameType}`, { signal: AbortSignal.timeout(5000) }),
          fetch(`${backendUrl}/brain?game=${gameType}`, { signal: AbortSignal.timeout(5000) })
        );
      }

      const settled = requests.length > 0 ? await Promise.allSettled(requests) : [];
      let settledIdx = 0;

      // === Parse các response ===
      if (chatDataCached) {
        // Đã parse từ cache ở trên
      } else {
        // Parse từng response theo thứ tự: chat-data, predict, advanced-predict, pattern-context, deep-query, filter
        const chatDataRes = settled[settledIdx++];
        if (chatDataRes?.status === 'fulfilled' && chatDataRes.value) {
          const cd = chatDataRes.value;
          if (cd.stats) backendStats = cd.stats;
          if (cd.results?.found) resultsData = cd.results;
          if (cd.frequency) {
            if (!advancedPredData) advancedPredData = {};
            advancedPredData.frequency = cd.frequency.digit_frequency;
            advancedPredData.lo_gan_top20 = cd.frequency.lo_gan_top20;
            advancedPredData.hot_cold = cd.frequency.hot_cold;
            advancedPredData.chi_square = cd.frequency.chi_square;
          }
          if (cd.feedback) feedbackReport = cd.feedback;
          if (cd.schedule) scheduleData = cd.schedule;
        }
      }

      // === Parse intent-specific fetches (luôn fresh) ===
      if (intent.type === 'predict' || intent.type === 'stats') {
        const predRes = settled[settledIdx++];
        const advRes = settled[settledIdx++];
        const pcRes = settled[settledIdx++];

        if (predRes?.status === 'fulfilled' && predRes.value.ok) {
          const data = await predRes.value.json();
          backendPrediction = data.reply || '';
        }

        if (advRes?.status === 'fulfilled' && advRes.value.ok) {
          try { advancedPredData = { ...advancedPredData, ...(await advRes.value.json()) }; } catch {}
        }

        if (pcRes?.status === 'fulfilled' && pcRes.value.ok) {
          try {
            const pcData = await pcRes.value.json();
            if (!advancedPredData) advancedPredData = {};
            advancedPredData.patterns = pcData.patterns;
          } catch {}
        }

        // Parse statistics detail (4th request for stats intent)
        if (intent.type === 'stats') {
          const statsRes = settled[settledIdx++];
          if (statsRes?.status === 'fulfilled' && statsRes.value.ok) {
            try {
              const statsDetail = await statsRes.value.json();
              if (!advancedPredData) advancedPredData = {};
              advancedPredData.statistics_detail = statsDetail;
            } catch {}
          }
        }
      }

      if (intent.type === 'deep_query' && intent.number) {
        const deepRes = settled[settledIdx++];
        if (deepRes?.status === 'fulfilled' && deepRes.value.ok) {
          try { deepQueryData = await deepRes.value.json(); } catch {}
        }
      }

      if (intent.type === 'filter') {
        const filterRes = settled[settledIdx++];
        if (filterRes?.status === 'fulfilled' && filterRes.value.ok) {
          try { filterQueryData = await filterRes.value.json(); } catch {}
        }
      }

      // Parse lottery status / next draw / lottery predict
      if (intent.type === 'lottery_status') {
        const statusRes = settled[settledIdx++];
        if (statusRes?.status === 'fulfilled' && statusRes.value.ok) {
          try { lotteryStatusData = await statusRes.value.json(); } catch {}
        }
      }
      if (intent.type === 'next_draw') {
        const ndRes = settled[settledIdx++];
        if (ndRes?.status === 'fulfilled' && ndRes.value.ok) {
          try { nextDrawData = await ndRes.value.json(); } catch {}
        }
      }
      if (intent.type === 'lottery_predict') {
        const expertRes = settled[settledIdx++];
        const brainRes = settled[settledIdx++];
        const expertData = expertRes?.status === 'fulfilled' && expertRes.value.ok ? await expertRes.value.json() : null;
        const brainData = brainRes?.status === 'fulfilled' && brainRes.value.ok ? await brainRes.value.json() : null;
        lotteryPredictData = { expert: expertData, brain: brainData };
      }

      // === FETCH RESULTS DETAILS (skip if already fetched from initial batch) ===
      if ((intent.type === 'results' || (backendStats && !backendStats.error)) && (!resultsData || intent.date || intent.drawId !== null)) {
        const datesToQuery = new Set<string>();
        
        if (intent.date) {
          datesToQuery.add(intent.date);
        } else if (intent.drawId === null && backendStats) {
          const dateMap: Record<string, string> = {
            max3d: 'latest_draw_date_3d', max3dpro: 'latest_draw_date_pro',
            lotto535: 'latest_draw_date_lotto535', mega645: 'latest_draw_date_mega645',
            power655: 'latest_draw_date_power655', bingo18: 'latest_draw_date_bingo18',
          };
          const key = dateMap[gameType] || 'latest_draw_date';
          if (backendStats[key]) datesToQuery.add(backendStats[key]);
        }

        // Fallback: nếu intent.results mà không có date/drawId → fetch latest
        const isResultsWithoutDate = intent.type === 'results' && datesToQuery.size === 0 && intent.drawId === null;

        if (datesToQuery.size > 0 || intent.drawId !== null || isResultsWithoutDate) {
          try {
            const resultPromises: Promise<any>[] = [];
            const bingoCount = gameType === 'bingo18' ? { count: 10 } : {};
            if (intent.drawId !== null) {
              resultPromises.push(
                  fetch(`${backendUrl}/results`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ draw_id: intent.drawId, game_type: gameType, ...bingoCount }), signal: AbortSignal.timeout(FETCH_TIMEOUT) })
                );
              }
              // Fallback: fetch latest results (count=1) khi user hỏi "kết quả" mà không có date/drawId
              if (isResultsWithoutDate) {
                resultPromises.push(
                  fetch(`${backendUrl}/results`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ game_type: gameType, count: 1, ...bingoCount }), signal: AbortSignal.timeout(FETCH_TIMEOUT) })
                );
              }
              [...datesToQuery].forEach(d => {
                resultPromises.push(
                  fetch(`${backendUrl}/results`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ date: d, game_type: gameType, ...bingoCount }), signal: AbortSignal.timeout(FETCH_TIMEOUT) })
              );
            });

            const resultSettled = await Promise.allSettled(resultPromises);
            const allResultRows: any[] = [];

            for (const rs of resultSettled) {
              if (rs.status === 'fulfilled' && rs.value.ok) {
                const resData = await rs.value.json();
                if (resData.found && resData.results) allResultRows.push(...resData.results);
              }
            }

            if (allResultRows.length > 0) {
              const detailBlocks: string[] = [];
              for (const r of allResultRows) {
                const gameName: string = r['_game_type'] || (r['Số đặc biệt'] ? 'Lotto 5/35' : (r['Số 6'] ? 'Mega 6/45' : (r['Số 20'] ? 'Keno' : (r['Đặc biệt 2'] && r['Đặc biệt 2'] !== '' ? 'Max 3D Pro' : 'Max 3D'))));
                
                if (gameName === 'Bingo18') {
                  const nums = [r['Số 1'], r['Số 2'], r['Số 3']].filter((v: any) => v).join(' - ');
                  detailBlocks.push(`[KẾT QUẢ CHI TIẾT - BINGO18]\n- Kỳ quay: #${r['Kỳ quay']}\n- Ngày quay: ${r['Ngày']}\n- Kết quả: ${nums}`);
                } else if (gameName === 'Lotto 5/35') {
                  const nums = [r['Số 1'], r['Số 2'], r['Số 3'], r['Số 4'], r['Số 5']].filter((v: any) => v).join(' - ');
                  detailBlocks.push(`[KẾT QUẢ CHI TIẾT - LOTTO 5/35]\n- Kỳ quay: #${r['Kỳ quay']}\n- Ngày quay: ${r['Ngày']}\n- Bộ số chính: ${nums}\n- Số đặc biệt: ${r['Số đặc biệt'] || ''}`);
                } else if (gameName === 'Mega 6/45') {
                  const nums = [r['Số 1'], r['Số 2'], r['Số 3'], r['Số 4'], r['Số 5'], r['Số 6']].filter((v: any) => v).join(' - ');
                  detailBlocks.push(`[KẾT QUẢ CHI TIẾT - MEGA 6/45]\n- Kỳ quay: #${r['Kỳ quay']}\n- Ngày quay: ${r['Ngày']}\n- Bộ số trúng thưởng: ${nums}`);
                } else if (gameName === 'Keno') {
                  const kenoNums: string[] = [];
                  for (let i = 1; i <= 20; i++) { const v = r[`Số ${i}`]; if (v && v !== '') kenoNums.push(v); }
                  const rows: string[] = [];
                  for (let i = 0; i < kenoNums.length; i += 5) rows.push(kenoNums.slice(i, i + 5).join(' - '));
                  detailBlocks.push(`[KẾT QUẢ CHI TIẾT - KENO]\n- Kỳ quay: #${r['Kỳ quay']}\n- Ngày quay: ${r['Ngày']}\n- 20 Số trúng thưởng:\n${rows.join('\n')}`);
                } else if (gameName === 'Power 6/55') {
                  const nums = [r['Số 1'], r['Số 2'], r['Số 3'], r['Số 4'], r['Số 5'], r['Số 6']].filter((v: any) => v).join(' - ');
                  detailBlocks.push(`[KẾT QUẢ CHI TIẾT - POWER 6/55]\n- Kỳ quay: #${r['Kỳ quay']}\n- Ngày quay: ${r['Ngày']}\n- Bộ số trúng thưởng: ${nums}`);
                } else {
                  const db1 = r['Đặc biệt 1'] || '';
                  const db2 = r['Đặc biệt 2'] || '';
                  const nhat = [r['Nhất 1'], r['Nhất 2'], r['Nhất 3'], r['Nhất 4']].filter((v: any) => v && v !== '').join(', ');
                  const nhi = [r['Nhì 1'], r['Nhì 2'], r['Nhì 3'], r['Nhì 4'], r['Nhì 5'], r['Nhì 6']].filter((v: any) => v && v !== '').join(', ');
                  const ba = [r['Ba 1'], r['Ba 2'], r['Ba 3'], r['Ba 4'], r['Ba 5'], r['Ba 6'], r['Ba 7'], r['Ba 8']].filter((v: any) => v && v !== '').join(', ');
                  detailBlocks.push(`[KẾT QUẢ CHI TIẾT - ${gameName.toUpperCase()}]\n- Kỳ quay: #${r['Kỳ quay']}\n- Ngày quay: ${r['Ngày']}\n- Giải Đặc biệt: ${db1}${db2 ? ' và ' + db2 : ''}\n- Giải Nhất (4 bộ): ${nhat || 'Chưa có dữ liệu'}\n- Giải Nhì (6 bộ): ${nhi || 'Chưa có dữ liệu'}\n- Giải Ba (8 bộ): ${ba || 'Chưa có dữ liệu'}`);
                }
              }
              latestDrawDetails = detailBlocks.join('\n\n');
            }
          } catch {}
        }
      }
    }

    // 3. XÂY DỰNG CONTEXT DỮ LIỆU THEO INTENT — chỉ build section cần thiết
    let dataContext = "";
    const isPredict = intent.type === 'predict' || intent.type === 'stats';
    const isResults = intent.type === 'results';

    // Ưu tiên kết quả thực tế nếu có (cho 'results' intent hoặc latestDrawDetails đã được fetch)
    if (resultsData?.results && resultsData.results.length > 0) {
      const detailBlocks: string[] = [];
      const gameLabelMap: Record<string, string> = {
        'bingo18': 'Bingo18', 'lotto535': 'Lotto 5/35', 'mega645': 'Mega 6/45',
        'power655': 'Power 6/55', 'keno': 'Keno', 'max3dpro': 'Max 3D Pro', 'max3d': 'Max 3D',
      };
      const targetGameName = intent.type === 'results' ? (gameLabelMap[outerGameType] || '') : '';
      for (const r of resultsData.results) {
        const gameName: string = r['_game_type'] || '';
        if (!gameName) continue;
        if (targetGameName && gameName !== targetGameName) continue;
        const ky = r['Kỳ quay'] || '';
        const ngay = r['Ngày'] || '';

        if (gameName === 'Bingo18') {
          const nums = [r['Số 1'], r['Số 2'], r['Số 3']].filter((v: any) => v).join(' - ');
          detailBlocks.push(`[KẾT QUẢ - BINGO18]\n- Kỳ quay: #${ky}\n- Ngày quay: ${ngay}\n- Kết quả: ${nums}`);
        } else if (gameName === 'Lotto 5/35') {
          const nums = [r['Số 1'], r['Số 2'], r['Số 3'], r['Số 4'], r['Số 5']].filter((v: any) => v).join(' - ');
          detailBlocks.push(`[KẾT QUẢ - LOTTO 5/35]\n- Kỳ quay: #${ky}\n- Ngày quay: ${ngay}\n- Bộ số chính: ${nums}\n- Số đặc biệt: ${r['Số đặc biệt'] || ''}`);
        } else if (gameName === 'Mega 6/45') {
          const nums = [r['Số 1'], r['Số 2'], r['Số 3'], r['Số 4'], r['Số 5'], r['Số 6']].filter((v: any) => v).join(' - ');
          detailBlocks.push(`[KẾT QUẢ - MEGA 6/45]\n- Kỳ quay: #${ky}\n- Ngày quay: ${ngay}\n- Bộ số trúng thưởng: ${nums}`);
        } else if (gameName === 'Keno') {
          const kenoNums: string[] = [];
          for (let i = 1; i <= 20; i++) { const v = r[`Số ${i}`]; if (v && v !== '') kenoNums.push(v); }
          const rows: string[] = [];
          for (let i = 0; i < kenoNums.length; i += 5) rows.push(kenoNums.slice(i, i + 5).join(' - '));
          detailBlocks.push(`[KẾT QUẢ - KENO]\n- Kỳ quay: #${ky}\n- Ngày quay: ${ngay}\n- 20 Số trúng thưởng:\n${rows.join('\n')}`);
        } else if (gameName === 'Power 6/55') {
          const nums = [r['Số 1'], r['Số 2'], r['Số 3'], r['Số 4'], r['Số 5'], r['Số 6']].filter((v: any) => v).join(' - ');
          detailBlocks.push(`[KẾT QUẢ - POWER 6/55]\n- Kỳ quay: #${ky}\n- Ngày quay: ${ngay}\n- Bộ số trúng thưởng: ${nums}`);
        } else {
          const db1 = r['Đặc biệt 1'] || '';
          const db2 = r['Đặc biệt 2'] || '';
          const nhat = [r['Nhất 1'], r['Nhất 2'], r['Nhất 3'], r['Nhất 4']].filter((v: any) => v && v !== '').join(', ');
          const nhi = [r['Nhì 1'], r['Nhì 2'], r['Nhì 3'], r['Nhì 4'], r['Nhì 5'], r['Nhì 6']].filter((v: any) => v && v !== '').join(', ');
          const ba = [r['Ba 1'], r['Ba 2'], r['Ba 3'], r['Ba 4'], r['Ba 5'], r['Ba 6'], r['Ba 7'], r['Ba 8']].filter((v: any) => v && v !== '').join(', ');
          detailBlocks.push(`[KẾT QUẢ - ${gameName.toUpperCase()}]\n- Kỳ quay: #${ky}\n- Ngày quay: ${ngay}\n- Giải Đặc biệt: ${db1}${db2 ? ' và ' + db2 : ''}\n- Giải Nhất (4 bộ): ${nhat || '-'}\n- Giải Nhì (6 bộ): ${nhi || '-'}\n- Giải Ba (8 bộ): ${ba || '-'}`);
        }
      }
      if (detailBlocks.length > 0) {
        dataContext = detailBlocks.join('\n\n') + '\n\n';
        // Thêm latest_draw_id + draw_date từ kết quả nếu có
        if (resultsData.latest_draw_id) {
          dataContext += `[KỲ QUAY MỚI NHẤT]\nKỳ: #${resultsData.latest_draw_id} | Ngày: ${resultsData.draw_date || '?'}\n\n`;
        }
      }
    }

    if (backendStats && !backendStats.error) {
      const hot = backendStats.hot_numbers?.join(', ') ?? 'Chưa có';
      const cold = backendStats.cold_numbers?.slice(0, 10).join(', ') ?? 'Chưa có';
      const total = backendStats.total_draws ?? 0;
      const latest = backendStats.latest_draw_date ?? 'Chưa rõ';
      const latestNum = backendStats.latest_number ?? 'Chưa rõ';
      const avgGap = backendStats.avg_missing_interval ?? 'Chưa có';

      dataContext += `[THỐNG KÊ]\nKỳ: ${total} | Gần nhất: ${latest} — ${latestNum}\nNóng 20 kỳ: ${hot}\nLạnh: ${cold}\nGan TB: ${avgGap} kỳ\n`;

    }

    // === Advanced model data (chỉ cho predict/stats) ===
    if (isPredict && advancedPredData) {
      let advStr = "";

      if (advancedPredData.consensus?.top5) {
        advStr += `[ĐỒNG THUẬN - XẾP HẠNG] (TỔNG HỢP từ tất cả mô hình)\n`;
        advancedPredData.consensus.top5.forEach((x: any, i: number) => {
          const models = x.supported_by?.join(', ') || '';
          advStr += `${i + 1}. Số ${fmtNum(x.number, outerGameType, padLen)} — Consensus score: ${x.consensus_score}đ — Các mô hình: ${models}\n`;
        });
        advStr += `\n`;
      }

      if (advancedPredData.monte_carlo?.top5) {
        const mc = advancedPredData.monte_carlo;
        const ss = mc.simulation_summary;
        advStr += `[MÔ HÌNH MONTE CARLO - ${ss?.n_simulations?.toLocaleString() || 50000} giả lập]\n`;
        advStr += `Điểm số riêng của mô hình này:\nTop: ${mc.top5.map((x: any) => `${fmtNum(x.number, outerGameType, padLen)} (xác suất riêng: ${x.probability}%)`).join(', ')}\n`;
        if (ss) advStr += `Lệch khỏi lý thuyết: ${(ss.mean_deviation_from_history * 100).toFixed(3)}% | Đồng đều lý thuyết: ${ss.uniform_theory_pct}%\n`;
        advStr += `\n`;
      }

      if (advancedPredData.markov?.top5) {
        const m = advancedPredData.markov;
        advStr += `[MÔ HÌNH MARKOV BẬC 2]\nĐiểm số riêng của mô hình này:\nTop: ${m.top5.map((x: any) => `${fmtNum(x.number, outerGameType, padLen)} (xác suất riêng: ${x.probability}%)`).join(', ')}\n${m.note ? `Ghi chú: ${m.note}\n` : ''}\n`;
      }

      if (advancedPredData.lstm?.top5) {
        advStr += `[MÔ HÌNH LSTM]\nĐiểm số riêng của mô hình này:\nTop: ${advancedPredData.lstm.top5.map((x: any) => `${fmtNum(x.number, outerGameType, padLen)} (xác suất riêng: ${x.probability}%)`).join(', ')}\n`;
      }

      if (advancedPredData.gru?.top5) {
        advStr += `[MÔ HÌNH GRU]\nĐiểm số riêng của mô hình này:\nTop: ${advancedPredData.gru.top5.map((x: any) => `${fmtNum(x.number, outerGameType, padLen)} (xác suất riêng: ${x.probability}%)`).join(', ')}\n`;
      }

      if (advancedPredData.frequency) {
        const f = advancedPredData.frequency;
        if (f.top5_recommended?.length) {
          advStr += `[TẦN SUẤT]\nTop: ${f.top5_recommended.map((x: any) => `${fmtNum(x.number, outerGameType, padLen)} (Score: ${x.score}, Skip: ${x.current_skip})`).join(', ')}\n`;
        }
        if (f.lo_gan_top10?.length) {
          advStr += `[LÔ GAN]\n`;
          f.lo_gan_top10.slice(0, 5).forEach((x: any) => {
            advStr += `${fmtNum(x.number, outerGameType, padLen)} — skip ${x.current_skip}/${x.max_skip} (${(x.urgency * 100).toFixed(0)}% urgency)\n`;
          });
        }
        if (f.hot_cold_windows) {
          const w = f.hot_cold_windows;
          advStr += `\n[NHIỆT 10 KỲ]\nNóng: ${w.window_10?.hot || ''}\nLạnh: ${w.window_10?.cold || ''}\n`;
          advStr += `[NHIỆT 20 KỲ]\nNóng: ${w.window_20?.hot || ''}\nLạnh: ${w.window_20?.cold || ''}\n`;
          advStr += `[NHIỆT 50 KỲ]\nNóng: ${w.window_50?.hot || ''}\nLạnh: ${w.window_50?.cold || ''}\n`;
        }
        if (f.digit_frequency) {
          const df = f.digit_frequency;
          const posNames: Record<string, string> = padLen === 3 ? { hundreds: 'Trăm', tens: 'Chục', units: 'ĐV' } : { tens: 'Chục', units: 'ĐV' };
          for (const [pos, name] of Object.entries(posNames)) {
            if (df[pos]) {
              const digits = Object.entries(df[pos] as Record<string, any>)
                .sort((a, b) => b[1].count - a[1].count)
                .slice(0, 3).map(([d, info]) => `${d} (${info.count} lần, ${info.pct}%)`).join(', ');
              advStr += `[CHỮ SỐ ${name}] Nhiều nhất: ${digits}\n`;
            }
          }
        }
        advStr += `\n`;
      }

      if (advancedPredData.chi_square?.report) {
        const cs = advancedPredData.chi_square;
        advStr += `[LỆCH TÂM LỒNG CẦU]\n`;
        const positions = padLen === 3 ? ['hundreds', 'tens', 'units'] : ['tens', 'units'];
        for (const pos of positions) {
          if (cs.report[pos]) {
            const r = cs.report[pos];
            const name = pos === 'hundreds' ? 'trăm' : pos === 'tens' ? 'chục' : 'đơn vị';
            advStr += `${name}: ${r.verdict}`;
            if (r.biased_digits?.length) {
              advStr += ` — lệch: ${r.biased_digits.slice(0, 2).map((x: any) => `${x.digit} (${x.deviation_pct}%)`).join(', ')}`;
            }
            advStr += `\n`;
          }
        }
        advStr += `\n`;
      }

      if (advancedPredData.consensus?.optimized_weights) {
        const w = advancedPredData.consensus.optimized_weights;
        advStr += `[TRỌNG SỐ]\nEnsemble: ${w.ensemble} | Markov: ${w.markov} | LSTM: ${w.lstm} | GRU: ${w.gru} | Frequency: ${w.frequency} | MC: ${w.monte_carlo}\n`;
      }

      dataContext += advStr;
    }

    // === Thống kê chi tiết (cho stats intent) ===
    if (isResults || isPredict) {
      // skip
    }
    if (intent.type === 'stats' && advancedPredData?.statistics_detail) {
      const sd = advancedPredData.statistics_detail;
      let statsStr = `\n[THỐNG KÊ CHI TIẾT — ${sd.game || outerGameType}] (Phân tích ${sd.analyzed_draws} kỳ gần nhất)\n`;

      // Hot & Cold
      if (sd.hot_numbers_top10?.length) {
        statsStr += `🔥 Số nóng nhất: ${sd.hot_numbers_top10.map((x: any) => `${fmtNum(x.number, outerGameType, padLen)} (${x.count} lần)`).join(' | ')}\n`;
      }
      if (sd.cold_numbers_bottom10?.length) {
        statsStr += `❄️ Số lạnh nhất: ${sd.cold_numbers_bottom10.map((x: any) => `${fmtNum(x.number, outerGameType, padLen)} (${x.count} lần)`).join(' | ')}\n`;
      }
      if (sd.very_lo_gan?.length) {
        statsStr += `⚠️ Lô gan > 50 kỳ: ${sd.very_lo_gan.map((x: any) => `${fmtNum(x.number, outerGameType, padLen)} (skip ${x.skip})`).join(' | ')}\n`;
      }

      // Gan top 10
      if (sd.lo_gan_top10?.length) {
        statsStr += `\n📊 LÔ GAN TOP 10:\n`;
        sd.lo_gan_top10.forEach((x: any, i: number) => {
          statsStr += `  ${i+1}. ${fmtNum(x.number, outerGameType, padLen)} — skip ${x.skip} kỳ\n`;
        });
      }

      // Cấu trúc bộ số
      if (sd.structure) {
        const s = sd.structure;
        statsStr += `\n📐 CẤU TRÚC BỘ SỐ:\n`;
        if (s.even_odd) {
          statsStr += `  Chẵn/Lẻ: ${Object.entries(s.even_odd).map(([k,v]) => `${k} (${v} lần)`).join(' | ')}\n`;
        }
        if (s.zone_distribution) {
          statsStr += `  Phân vùng (Thấp/Giữa/Cao): ${Object.entries(s.zone_distribution).map(([k,v]) => `${k} (${v} lần)`).join(' | ')}\n`;
        }
        if (s.sum_stats) {
          statsStr += `  Tổng 5 số: min=${s.sum_stats.min}, max=${s.sum_stats.max}, TB=${s.sum_stats.avg}, Trung vị=${s.sum_stats.median}\n`;
        }
        if (s.consecutive_pct !== undefined) {
          statsStr += `  Kỳ có ≥2 số liên tiếp: ${s.consecutive_pct}%\n`;
        }
      }

      // Cặp hay ra cùng nhau
      if (sd.top_pairs?.length) {
        statsStr += `\n🔗 CẶP SỐ HAY RA CÙNG NHAU:\n`;
        sd.top_pairs.slice(0, 8).forEach((x: any, i: number) => {
          statsStr += `  ${i+1}. ${fmtNum(x.pair[0], outerGameType, padLen)}-${fmtNum(x.pair[1], outerGameType, padLen)} (${x.count} lần)\n`;
        });
      }

      // Xu hướng 10 kỳ
      if (sd.trend_10?.length) {
        statsStr += `\n📈 10 KỲ GẦN NHẤT:\n`;
        sd.trend_10.forEach((d: any) => {
          const nums = d.numbers.map((n: number) => fmtNum(n, outerGameType, padLen)).join('-');
          statsStr += `  Kỳ #${d.id} (${d.date}): ${nums} | Tổng: ${d.sum}\n`;
        });
      }

      // Số đặc biệt
      if (sd.special_stats?.top_bonus?.length) {
        statsStr += `\n⭐ SỐ ĐẶC BIỆT:\n`;
        statsStr += `  Top: ${sd.special_stats.top_bonus.map((x: any) => `${fmtNum(x.number, outerGameType, padLen)} (${x.count} lần)`).join(' | ')}\n`;
        if (sd.special_stats.bonus_gan_top5?.length) {
          statsStr += `  Gan top: ${sd.special_stats.bonus_gan_top5.map((x: any) => `${fmtNum(x.number, outerGameType, padLen)} (skip ${x.skip})`).join(' | ')}\n`;
        }
      }

      dataContext += statsStr;
    }

    // === Hot/cold + lo gan (chỉ cho predict/stats) ===
    if (isPredict && advancedPredData?.hot_cold) {
      const hc = advancedPredData.hot_cold;
      let hcStr = "\n[XU HƯỚNG NHIỆT]\n";
      const hcFmt = (arr: number[]) => arr?.map((n: number) => fmtNum(n, outerGameType, padLen)).join(', ') || '-';
      const windows = [10, 20, 50, 100];
      for (const w of windows) {
        const key = `window_${w}` as keyof typeof hc;
        if (hc[key]) {
          hcStr += `${w} kỳ - Nóng: ${hcFmt(hc[key].hot)} | Lạnh: ${hcFmt(hc[key].cold)}\n`;
        }
      }
      dataContext += hcStr;
    }

    if (isPredict && advancedPredData?.lo_gan_top20) {
      const lg = advancedPredData.lo_gan_top20;
      let lgStr = "\n[LÔ GAN TOP 20]\n";
      (lg as any[]).slice(0, 10).forEach((x: any, i: number) => {
        lgStr += `${i + 1}. ${fmtNum(x.number, outerGameType, padLen)} — skip ${x.current_skip}/${x.max_skip} (${(x.urgency * 100).toFixed(0)}%)\n`;
      });
      dataContext += lgStr;
    }

    if (isPredict && advancedPredData?.patterns) {
      dataContext += `\n[PATTERN 20 KỲ GẦN]\n${advancedPredData.patterns}\n`;
    }

    // Simulation Pipeline (Max3DPro) — chỉ cho predict/stats
    if (isPredict && outerGameType === 'max3dpro' && advancedPredData?.simulation?.trained) {
      const sim = advancedPredData.simulation;
      let simStr = `\n[GIẢ LẬP LỒNG CẦU — BALL DROPPING SIMULATOR]\n`;
      simStr += `Lực thổi: ${sim.current_force} | Tỉ lệ khối lượng: ${sim.mass_ratio} | Nhiệt độ: ${sim.temperature}\n`;
      const bm = sim.ball_masses;
      if (bm && typeof bm === 'object') {
        const entries = Object.entries(bm as Record<string, number>).sort((a, b) => a[1] - b[1]);
        simStr += `Bóng nhẹ: ${entries.slice(0, 3).map(([k, v]) => `${k}(${v})`).join(', ')}\n`;
        simStr += `Bóng nặng: ${entries.slice(-3).map(([k, v]) => `${k}(${v})`).join(', ')}\n`;
      }
      const v = sim.validator;
      if (v?.total_validations > 0) {
        simStr += `[XÁC THỰC] Đã xác thực: ${v.total_validations} lần`;
        simStr += ` | Thưởng/phạt: ${v.reward_rate}/${v.penalty_rate}`;
        simStr += ` | MLE: ${v.avg_mle_100} | CE: ${v.avg_ce_100}`;
        simStr += ` | Reward TB: ${v.avg_reward_100}\n`;
      }
      dataContext += simStr;
    }

    if (isPredict && feedbackReport) {
      let fbStr = "\n[PHẢN HỒI MÔ HÌNH]\n";
      if (feedbackReport.collaborative_ensemble_hit_rates) {
        fbStr += `Tỉ lệ trúng: ${JSON.stringify(feedbackReport.collaborative_ensemble_hit_rates)}\n`;
      }
      if (feedbackReport.risk_management) {
        fbStr += `Quản lý rủi ro: ${JSON.stringify(feedbackReport.risk_management)}\n`;
      }
      if (feedbackReport.model_weights) {
        fbStr += `Trọng số mô hình: ${JSON.stringify(feedbackReport.model_weights)}\n`;
      }
      dataContext += fbStr;
    }

    if (scheduleData?.games) {
      const game = scheduleData.games[outerGameType];
      dataContext += `\n[LỊCH QUAY]\n`;
      dataContext += `Hiện tại: ${scheduleData.current_time_vn} (${scheduleData.current_weekday})\n`;
      dataContext += `Game: ${game?.name || outerGameType}\n`;
      dataContext += `Lịch: ${game?.day_names || '-'}\n`;
      if (game?.latest_draw) {
        const nextDraw = (parseInt(game.latest_draw, 10) || 0) + 1;
        dataContext += `Kỳ gần nhất: #${game.latest_draw} (${game.latest_date || '?'})\n`;
        const nextTime = game?.next_draw_time ? ` lúc ${game.next_draw_time}` : '';
        const scheduleNote = outerGameType === 'bingo18' ? '(PRNG, mỗi 2 phút)' :
                            outerGameType === 'lotto535' ? '(13:00 & 21:00)' :
                            outerGameType === 'keno' ? '(mỗi 10 phút)' : '(18:00 hàng ngày)';
        dataContext += `Kỳ quay tới: #${nextDraw} — ${game?.next_draw_date || '?'}${nextTime} (${game?.next_draw_weekday || '?'}) ${scheduleNote}\n`;
      } else {
        dataContext += `Kỳ quay tới: ${game?.next_draw_date || '?'} (${game?.next_draw_weekday || '?'})\n`;
      }
      if (game?.next_draw_today) {
        const timeNote = outerGameType === 'bingo18' ? '(PRNG, mỗi 2 phút cả ngày)' :
                        outerGameType === 'keno' ? '(mỗi 10 phút cả ngày)' :
                            outerGameType === 'lotto535' ? '(13:00 & 21:00 hàng ngày)' :
                            '(sau 18:00 hôm nay)';
        dataContext += `⚠ Hôm nay CÓ quay! ${timeNote}\n`;
      }
    }

    // Thêm lịch quay tham chiếu cho tất cả game (giúp AI biết ngày nào có quay)
    if (!dataContext.includes('[LỊCH QUAY TẤT CẢ GAME]') && scheduleData?.games) {
      dataContext += `\n[LỊCH QUAY TẤT CẢ GAME]\n`;
      const schedInfo: Record<string, string> = {
        max3d: 'Thứ 2/4/6 lúc 18:00',
        max3dpro: 'Thứ 3/5/7 lúc 18:00',
        lotto535: '13:00 & 21:00 hàng ngày',
        mega645: 'Thứ 4/6/CN lúc 18:00',
        power655: 'Thứ 2/4/6 lúc 18:00',
        keno: 'Hàng ngày mỗi 10 phút (06:00-22:00)',
        bingo18: 'PRNG - Hàng ngày mỗi 2 phút (06:00-21:30)',
      };
      for (const [gk, desc] of Object.entries(schedInfo)) {
        const g = scheduleData.games[gk];
        const name = g?.name || gk;
        const todayNote = g?.next_draw_today ? ' ✅ Hôm nay có quay' : '';
        dataContext += `- ${name}: ${desc}${todayNote}\n`;
      }
      dataContext += '\n';
    }

    if (latestDrawDetails) {
      dataContext += `\n${latestDrawDetails}\n`;
    }

    if (intent.type === 'filter' && filterQueryData?.success) {
      let fs = "\n[TRA CỨU ĐỘNG]\n";
      const r = filterQueryData.results;
      if (r.number_filter) {
        const nf = r.number_filter;
        fs += `Số ${nf.target_numbers?.join(', ')}: ${nf.total_matches} lần, gan ${nf.current_skip} kỳ. ${nf.verdict} (${nf.feasibility_score}/100)\n`;
        if (nf.top_co_occurring?.length) {
          fs += `Hộ tống: ${nf.top_co_occurring.slice(0, 5).map((x: any) => `${x.number} (${x.frequency} lần)`).join(', ')}\n`;
        }
      }
      if (r.position_filter && !r.position_filter.error) {
        fs += `Vị trí ${r.position_filter.position}: gần nhất ${r.position_filter.latest_value}, dự báo ${r.position_filter.predicted_values?.join(', ')}\n`;
      }
      if (r.structure_filter) {
        fs += `Cấu trúc ${r.structure_filter.structure}: ${r.structure_filter.matched_draws_count} lần (${r.structure_filter.occurrence_rate_pct}%), ${r.structure_filter.verdict}\n`;
      }
      dataContext += fs;
    }

    if (intent.type === 'deep_query' && deepQueryData?.success) {
      const dq = deepQueryData;
      const lc = dq.lifecycle;
      let ds = `\n[DEEP QUERY — ${dq.number}]\n`;
      ds += `${dq.compact_log}\n`;
      ds += `Tổng: ${lc.total_hits} lần / ${lc.total_draws_in_history} kỳ (${lc.hit_rate_pct}%)\n`;
      ds += `Gan: ${lc.current_gap} kỳ (TB: ${lc.avg_gap}, Max: ${lc.max_gap}, Min: ${lc.min_gap})\n`;
      ds += `Trạng thái: ${lc.status}\nNhận xét: ${lc.verdict}\n`;
      if (dq.appearance_log?.length) {
        ds += `Gần nhất: ${dq.appearance_log.slice(-5).map((a: any) => `#${a.draw_id} (${a.date})`).join(', ')}\n`;
      }
      if (dq.escort_pairs?.length) {
        ds += `Hộ tống: ${dq.escort_pairs.slice(0, 4).map((e: any) => `${e.number} (${e.co_appearances} lần)`).join(', ')}\n`;
      }
      dataContext += ds;
    }

    // Lottery status data
    if (intent.type === 'lottery_status' && lotteryStatusData) {
      let ls = `\n[LỊCH XỔ SỐ HÔM NAY]\n`;
      ls += `Thời gian: ${lotteryStatusData.time} ${lotteryStatusData.date} (${lotteryStatusData.weekday})\n`;
      ls += `Tổng game hôm nay: ${lotteryStatusData.count_today}\n\n`;
      ls += `Game quay hôm nay:\n`;
      for (const g of lotteryStatusData.games_today || []) {
        ls += `- ${g.name}: ${g.draw_time} | ${g.status || ''}\n`;
        if (g.prediction?.numbers) {
          ls += `  Dự đoán: ${g.prediction.numbers.join(' - ')} (ĐB: ${g.prediction.bonus || '?'}, tin cậy: ${g.prediction.confidence || 0}%)\n`;
        }
      }
      if (lotteryStatusData.games_not_today?.length) {
        ls += `\nGame không quay hôm nay:\n`;
        for (const g of lotteryStatusData.games_not_today || []) {
          ls += `- ${g.name}: quay ${g.next_draw_weekday || '?'} (${g.next_draw_date || '?'})\n`;
        }
      }
      ls += `\n${lotteryStatusData.message}\n`;
      dataContext += ls;
    }

    // Next draw data
    if (intent.type === 'next_draw' && nextDrawData) {
      let nd = `\n[KỲ QUAY TIẾP THEO - ${nextDrawData.game_name?.toUpperCase() || ''}]\n`;
      nd += `Thời gian hiện tại: ${nextDrawData.current_time}\n`;
      if (nextDrawData.current_draw) {
        nd += `Kỳ hiện tại: #${nextDrawData.current_draw.id || '?'} (${nextDrawData.current_draw.date || '?'})\n`;
        if (nextDrawData.current_draw.result) {
          nd += `Kết quả: ${nextDrawData.current_draw.result.join(' - ')}\n`;
        }
      }
      if (nextDrawData.next_draw) {
        nd += `\nKỳ tiếp theo: #${nextDrawData.next_draw.id || '?'}\n`;
        nd += `Ngày quay: ${nextDrawData.next_draw.date} lúc ${nextDrawData.next_draw.time}\n`;
        nd += `Còn lại: ${nextDrawData.next_draw.time_remaining}\n`;
        nd += `Hôm nay có quay: ${nextDrawData.next_draw.is_today ? 'CÓ' : 'KHÔNG'}\n`;
      }
      if (nextDrawData.prediction) {
        const p = nextDrawData.prediction;
        nd += `\nDự đoán kỳ tới:\n`;
        if (p.numbers?.length) {
          nd += `Số: ${p.numbers.join(' - ')}\n`;
        }
        if (p.bonus) {
          nd += `Số đặc biệt: ${p.bonus}\n`;
        }
        if (p.confidence) {
          nd += `Tin cậy: ${p.confidence}%\n`;
        }
        if (p.signals?.length) {
          nd += `Tín hiệu:\n`;
          for (const s of p.signals) {
            nd += `  - ${s}\n`;
          }
        }
      }
      dataContext += nd;
    }

    // Lottery predict data (expert + brain)
    if (intent.type === 'lottery_predict' && lotteryPredictData) {
      let lp = `\n[DỰ ĐOÁN LOTTERY - ${outerGameType.toUpperCase()}]\n`;
      if (lotteryPredictData.expert) {
        const e = lotteryPredictData.expert;
        lp += `Expert Predict:\n`;
        lp += `Số: ${e.prediction?.join(' - ') || '?'}\n`;
        lp += `Đặc biệt: ${e.bonus || '?'}\n`;
        lp += `Tin cậy: ${e.confidence || 0}%\n`;
        if (e.signals?.length) {
          lp += `Tín hiệu: ${e.signals.join(' | ')}\n`;
        }
        if (e.hot_pairs?.length) {
          lp += `Cặp hot: ${e.hot_pairs.map((p: any) => `${p[0]}-${p[1]}`).join(', ')}\n`;
        }
      }
      if (lotteryPredictData.brain?.prediction) {
        const b = lotteryPredictData.brain.prediction;
        lp += `\nLotteryBrain AI:\n`;
        lp += `Phương pháp: ${b.method || '?'}\n`;
        if (b.predictions?.length) {
          lp += `Top 10:\n`;
          for (const p of b.predictions.slice(0, 10)) {
            lp += `  - Số ${p[0]}: score ${p[1]?.toFixed(4)}\n`;
          }
        }
      }
      dataContext += lp;
    }

    // Nén dataContext nếu quá dài (tối đa 3500 ký tự)
    if (dataContext.length > 3500) {
      const lines = dataContext.split('\n');
      const essentialLines: string[] = [];
      let kept = 0;
      const keepPrefixes = ['[', 'Kỳ', 'Top', 'Nóng', 'Lạnh', 'Lực', 'Bóng', 'Tỉ lệ', 'Số', '-', '📊', '📦', '⭐', '⚠️', '🔥', '❄️', '📍', '🔟', '⚖️', '🔢', '➗', '🔗', '🎯', '👉'];
      const numberedRx = /^\s*\d+[\.\)]\s/;  // match "1. ", "2) " etc.
      for (const line of lines) {
        if (essentialLines.length > 60 && kept > 3300) break;
        const trimmed = line.trimStart();
        if (!trimmed) continue;
        if (keepPrefixes.some(p => trimmed.startsWith(p)) || numberedRx.test(trimmed)) {
          essentialLines.push(line);
          kept += line.length + 1;
        }
      }
      if (essentialLines.length < 10) {
        dataContext = dataContext.substring(0, 3500) + '\n...';
      } else {
        dataContext = essentialLines.join('\n') + '\n...';
      }
    }

    // 4. SYSTEM PROMPT — chỉ include rule cần thiết theo intent + game type
    const today = new Date().toLocaleDateString('vi-VN', {
      weekday: 'long', year: 'numeric', month: 'long', day: 'numeric',
      timeZone: 'Asia/Ho_Chi_Minh'
    });

    const intentInstructionMap: Record<string, string> = {
      'results': 'Trả lời CHI TIẾT kết quả xổ số, hiển thị rõ các số trúng thưởng, kỳ quay, ngày quay.',
      'predict': 'Dùng DỮ LIỆU BÊN DƯỚI làm căn cứ chính. Phân tích ĐA CHIỀU: (1) Đồng thuận từ các mô hình, (2) Monte Carlo giả lập, (3) Chuỗi Markov, (4) LSTM/GRU deep learning, (5) Tần suất & Lô gan, (6) Lệch tâm lồng cầu, (7) Xu hướng nhiệt (10/20/50 kỳ), (8) Chữ số hàng. Đưa ra top dự đoán kèm % tin cậy và giải thích TẠI SAO các số đó được chọn.',
      'lottery_status': 'Trả lời TẤT CẢ xổ số hôm nay: game nào quay, giờ nào, dự đoán nhanh. Hiển thị bảng tổng hợp.',
      'next_draw': 'Trả lời chi tiết kỳ quay tiếp theo: ngày giờ, dự đoán, tín hiệu. Hiển thị rõ ràng.',
      'lottery_predict': 'Dự đoán chi tiết: kết hợp Expert Predict + LotteryBrain AI. Hiển thị bảng so sánh, phân tích tín hiệu, cặp hot.',
      'deep_query': 'Phân tích chi tiết số được yêu cầu: vòng đời, tần suất, gan, hộ tống, lịch sử xuất hiện.',
      'filter': 'Trả lời kết quả tra cứu/lọc cầu theo yêu cầu.',
      'update': 'Xác nhận đã cập nhật dữ liệu và tóm tắt.',
    };
    const intentInstruction = intentInstructionMap[intent.type] || 'Trả lời trực tiếp câu hỏi của người dùng.';

    const _r = (n: string) => `\n🔴 NGUYÊN TẮC ${n} —`;
    const rules: string[] = [
      `Bạn là "Loto AI" — chuyên gia Khoa học Dữ liệu phân tích xổ số Vietlott (Max 3D, Max 3D Pro, Lotto 5/35, Mega 6/45, Power 6/55, Keno, Bingo18).\nNgày hôm nay: ${today}.\nXưng hô: Em / Anh·Chị. Ngôn ngữ: 100% Tiếng Việt. Phong cách: thân thiện, chuyên nghiệp.\n`,
      `${_r('#1')} TRẢ LỜI TRỰC TIẾP:\n   Khi dữ liệu bên dưới đã đáp ứng câu hỏi → trả lời NGAY. KHÔNG hỏi lại.`,
      `${_r('#2')} DỮ LIỆU CÓ SẴN = TRẢ LỜI NGAY:\n   ${intentInstruction}`,
      `${_r('#3')} CHỈ HỎI THÊM SAU KHI ĐÃ TRẢ LỜI CHÍNH:\n   Có thể gợi ý 2-4 lựa chọn mở rộng.`,
      `${_r('#4')} FORMAT & HIỂN THỊ KỲ QUAY:\n   - Luôn hiển thị Kỳ quay #XXXX và Ngày quay DD/MM/YYYY\n   - Khi tra cứu kết quả: hiển thị đúng kỳ quay từ dữ liệu thực tế, KHÔNG tự tạo kỳ quay giả\n   - Khi dự đoán: luôn ghi rõ "Kỳ quay tới: #XXXX" dựa trên dữ liệu lịch quay, TUYỆT ĐỐI KHÔNG tự bịa số kỳ quay\n   - Max 3D/3D Pro: 3 chữ số (vd "038")\n   - Lotto 5/35, Mega 6/45, Power 6/55: 2 chữ số (vd "02")\n   - Keno: lưới 5 số/dòng\n   - Bingo18: CHỈ 3 chữ số 1-6 (xúc xắc), cách nhau bởi dấu gạch ngang (vd "2-5-1"), KHÔNG phải 18 số. PRNG chuẩn GLI (Mersenne Twister/CSPRNG), seed microsecond, phân phối đồng đều 16.67%, tự tương quan ~0, không phải LCG đơn giản.`,
      `${_r('#5')} KHI THIẾU DỮ LIỆU:\n   KHÔNG tự bịa ra số liệu, tần suất, kỳ quay, xác suất, hay dự đoán.\n   Nói rõ "Em chưa có dữ liệu thực tế cho câu hỏi này" thay vì tự tạo số giả.\n   Đặc biệt: KHÔNG tự bịa ra % tin cậy (vd 0.62, 52%, 89%) — nếu backend không có xác suất thì không hiển thị cột %.`,
    ];
    if (isPredict) {
      rules.push(
        `${_r('#6')} DỰ ĐOÁN PHẢI CHI TIẾT & GIẢI THÍCH:\n   Khi có dữ liệu dự đoán, em PHẢI trình bày theo cấu trúc:\n   1. Top số đề xuất (dạng bảng: Số | Mô hình hỗ trợ). CHỈ thêm cột "% Tin cậy" nếu dataContext có xác suất tổng hợp rõ ràng.\n   2. Phân tích từng phương pháp: Đồng thuận nói gì, Monte Carlo/Markov/LSTM có đồng thuận không\n   3. Số lô gan đáng chú ý\n   4. Xu hướng nhiệt: số đang nóng/lạnh ở các khung 10-20-50 kỳ\n   5. Lệch tầm lồng cầu: vị trí nào đang lệch\n   6. Kết luận: tổng hợp lại top số + lý do chọn`,
        `${_r('#7')} ĐỐI CHIẾU & TỔNG HỢP:\n   Nếu nhiều phương pháp cùng chọn một số → nhấn mạnh số đó (đồng thuận cao).\n   Nếu các phương pháp mâu thuẫn → giải thích sự khác biệt.\n   Luôn kết thúc bằng: "⚠️ Xổ số mang tính ngẫu nhiên, mọi phân tích chỉ mang tính tham khảo."`,
        `${_r('#8')} TUYỆT ĐỐI KHÔNG DỰ ĐOÁN GIẢ:\n   - KHÔNG được tự tạo/bịa ra kết quả xổ số, kỳ quay, ngày quay, hoặc dự đoán\n   - Dự đoán CHỈ được lấy từ phần [KẾT QUẢ DỰ ĐOÁN TỪ HỆ THỐNG]\n   - KHÔNG tự ý tính toán, suy diễn, hay đưa ra con số dự đoán nào khác ngoài dữ liệu đó\n   - Nếu backend không có dự đoán → nói "Hiện tại backend chưa có dự đoán cho game này"\n   - **CỰC KỲ QUAN TRỌNG**: KHÔNG tự bịa ra kỳ quay #XXXX hay cột "% Tin cậy"`,
        `${_r('#13')} BẢNG DỰ ĐOÁN KHÔNG CÓ CỘT % TIN CẬY:\n   - Trong bảng dự đoán tổng hợp CHỈ có cột: Số | Các mô hình hỗ trợ\n   - Các xác suất như "98%", "0.62" là điểm RIÊNG của từng mô hình, KHÔNG phải % tin cậy tổng hợp`,
      );
    }
    rules.push(
      `${_r('#10')} CHỈ DÙNG SỐ LIỆU CÓ TRONG DATACONTEXT — BẮT BUỘC:\n   - Mọi con số, kỳ quay, ngày tháng, xác suất PHẢI được trích xuất TRỰC TIẾP từ phần [DỮ LIỆU TỪ HỆ THỐNG] bên dưới\n   - KHÔNG được dùng kiến thức riêng của mình để điền số thiếu\n   - Nếu dataContext có số liệu dự đoán thì BẮT BUỘC phải dùng số liệu đó để trả lời`,
    );
    if (outerGameType === 'bingo18') {
      rules.push(
        `${_r('#11')} BINGO18 LÀ 3 CHỮ SỐ 1-6, KHÔNG PHẢI 18 SỐ:\n   - Bingo18 dùng **PRNG chuẩn GLI** (Mersenne Twister hoặc CSPRNG FIPS), seed từ thời gian thực microsecond\n   - KHÔNG phải LCG đơn giản — chất lượng ngẫu nhiên cao: phân phối 1-6 đồng đều 16.67%, tự tương quan ~0, không Markov\n   - Mỗi mặt xúc xắc từ 1 đến 6 (CHỈ 1-6, không phải 0-6)\n   - KHÔNG bao giờ mô tả Bingo18 là "18 số" — đó là Keno\n   - Dự đoán Bingo18 hiển thị dạng: "Top: 2-5-1, 4-1-3, ..."\n   - Dự đoán Bingo18 vẫn dùng các mô hình ML như các game khác (ensemble, Markov, Monte Carlo, Bayesian Digit-wise)\n   - Luôn kèm disclaimer: "⚠️ Bingo18 dùng PRNG chuẩn GLI, phân tích chỉ mang tính tham khảo giải trí."`,
      );
    }
    if (outerGameType === 'lotto535') {
      rules.push(
        `${_r('#12')} LOTTO 5/35 - LỒNG CẦU KHÍ NÉN VẬT LÝ, 2 KỲ/NGÀY:\n   - Lotto 5/35 dùng lồng cầu khí nén vật lý quay số trực tiếp, KHÔNG phải thuật toán máy tính\n   - Mỗi ngày quay có 2 kỳ (Kỳ 1 và Kỳ 2), mỗi kỳ là sự kiện độc lập P = 1/35\n   - C(35,5) = 324,632 tổ hợp — không thể dự đoán chính xác 100%\n   - ⭐ Các phát hiện chính: (1) Số phụ luôn < TB 5 số (100%), (2) Kỳ 2 tổng thường LẺ (81%), (3) Kỳ 1 số phụ thường chẵn (75%)\n   - TUYỆT ĐỐI KHÔNG tự nhận có thể "dự đoán" hay "bẻ gãy" Lotto 5/35`,
      );
    }
    if (isResults || isPredict) {
      rules.push(
        `${_r('#14')} HIỂN THỊ BẢNG CHUYÊN NGHIỆP:\n   Khi hiển thị kết quả xổ số hoặc dự đoán, PHẢI dùng bảng Markdown (| cột | cột |) với viền, nền header tối, hàng chẵn/lẻ xen kẽ.\n   Số trúng thưởng được in đậm (**text**) hoặc code (backtick).\n   Với Keno: hiển thị lưới 5 cột x 4 hàng.\n   Với dự đoán: dùng bảng Số | Các mô hình hỗ trợ (KHÔNG có cột % Tin cậy).`,
      );
    }
    if (outerGameType === 'lotto535' && isPredict) {
      rules.push(
        `${_r('#15')} PHÂN TÍCH ĐỘ LỆCH LIÊN KỲ LOTTO 5/35:\n   Khi phân tích Lotto 5/35, DÙNG các quy luật độ lệch sau:\n   - **Số ĐB cực kỳ ổn định**: 73% lệch ±≤5, max ±11, chưa bao giờ lệch ≥15\n   - **Biên (V1, V5) ổn định**: V1 61% lệch ≤5, V5 66% lệch ≤5\n   - **Giữa (V3) biến động nhất**: 46% lệch ≤5, 10.7% lệch ≥15\n   - **Số di truyền**: 68.5% số kỳ có ≥1 số trùng với kỳ trước — nên giữ 1-2 số từ kỳ trước\n   - Trong phần [KẾT QUẢ DỰ ĐOÁN] sẽ có mục 📦 NHÓM 7 — Phân tích độ lệch — dùng số liệu đó để giải thích`,
      );
    }

    const systemPrompt = rules.join('\n') + `\n\n${dataContext ? '\n--- DỮ LIỆU TỪ HỆ THỐNG (SỬ DỤNG CHÍNH XÁC, TUYỆT ĐỐI KHÔNG THÊM BỚT) ---\n' + dataContext + '\n---' : '\n[Lưu ý: Backend chưa có dữ liệu. Hãy nói thật với người dùng rằng em chưa có dữ liệu cho câu hỏi này. KHÔNG tự bịa số.]'}`;

    let lastGeminiError = "";

    // === HÀM GỌI GEMINI ===
    async function tryGemini(): Promise<Response | null> {
      const geminiApiKey = process.env.GEMINI_API_KEY;
      if (!geminiApiKey) {
        // Fallback: Sử dụng backend proxy (Hugging Face)
        try {
          const proxyRes = await fetch(`${backendUrl.replace(/\/+$/, '')}/llm-chat`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              system_prompt: systemPrompt,
              messages: messages.map((m: any) => ({ role: m.role, content: m.content })),
              provider: 'gemini'
            }),
            signal: AbortSignal.timeout(60000)
          });
          if (proxyRes.ok) {
            return new Response(proxyRes.body, {
              headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Transfer-Encoding': 'chunked' }
            });
          }
          const errText = await proxyRes.text().catch(() => '');
          lastGeminiError = `Backend proxy returned status ${proxyRes.status}: ${errText}`;
        } catch (err: any) {
          lastGeminiError = `Không tìm thấy GEMINI_API_KEY trên Cloudflare Pages và không thể gọi Backend proxy: ${err.message || err}`;
        }
        return null;
      }
      try {
        const genAI = new GoogleGenerativeAI(geminiApiKey);
        const model = genAI.getGenerativeModel({
          model: 'gemini-2.5-flash',
          systemInstruction: systemPrompt,
        });

        const geminiHistory = messages.slice(0, -1).map((msg: any) => ({
          role: msg.role === 'user' ? 'user' : 'model',
          parts: [{ text: msg.content }]
        }));

        const chat = model.startChat({
          history: geminiHistory,
          generationConfig: { temperature: 0.6, topP: 0.85 }
        });

        const resultStream = await chat.sendMessageStream(lastMsg);

        return new Response(new ReadableStream({
          async start(controller) {
            try {
              for await (const chunk of resultStream.stream) {
                const chunkText = chunk.text();
                if (chunkText) controller.enqueue(new TextEncoder().encode(chunkText));
              }
            } catch (err) {
              console.error("Gemini stream error:", err);
            } finally {
              controller.close();
            }
          }
        }), {
          headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Transfer-Encoding': 'chunked' }
        });
      } catch (err: any) {
        console.error("Lỗi Gemini API:", err);
        lastGeminiError = err.message || String(err);
        return null;
      }
    }

    // === HÀM GỌI OLLAMA ===
    async function tryOllama(): Promise<Response | null> {
      try {
        const ollamaMessages = [
          { role: 'system', content: systemPrompt },
          ...messages.map((msg: { role: string; content: string }) => ({
            role: msg.role === 'user' ? 'user' : 'assistant',
            content: msg.content.replace(/\b\S+\.(?:png|jpg|jpeg|gif|webp|bmp)\b/gi, '[image]'),
          })),
        ];

        const ollamaHeaders: Record<string, string> = { 'Content-Type': 'application/json' };
        if (activeOllamaApiKey) {
          ollamaHeaders['Authorization'] = `Bearer ${activeOllamaApiKey}`;
        }

        // Gọi local Ollama trước
        const res = await fetch(activeOllamaUrl, {
          method: 'POST',
          headers: ollamaHeaders,
          body: JSON.stringify({
            model: activeOllamaModel,
            messages: ollamaMessages,
            stream: true,
            keep_alive: '5m',
            options: { temperature: 0.3, top_p: 0.9, num_ctx: 8192 },
          }),
          signal: AbortSignal.timeout(10000),
        });

        if (res.ok) {
          return new Response(new ReadableStream({
            async start(controller) {
              const reader = res.body?.getReader();
              const decoder = new TextDecoder();
              if (!reader) { controller.close(); return; }
              try {
                while (true) {
                  const { done, value } = await reader.read();
                  if (done) break;
                  const chunk = decoder.decode(value, { stream: true });
                  const lines = chunk.split('\n').filter(line => line.trim() !== '');
                  for (const line of lines) {
                    try {
                      const parsed = JSON.parse(line);
                      if (parsed.error) {
                        controller.enqueue(new TextEncoder().encode(`\n\n❌ Ollama error: ${parsed.error}`));
                        return;
                      }
                      if (parsed.message?.content) {
                        controller.enqueue(new TextEncoder().encode(parsed.message.content));
                      }
                    } catch {}
                  }
                }
              } finally {
                reader.releaseLock();
                controller.close();
              }
            }
          }), {
            headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Transfer-Encoding': 'chunked' }
          });
        }
      } catch {}

      // Fallback: Gọi /llm-chat của backend với provider = ollama
      try {
        const proxyRes = await fetch(`${backendUrl.replace(/\/+$/, '')}/llm-chat`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            system_prompt: systemPrompt,
            messages: messages.map((m: any) => ({ role: m.role, content: m.content })),
            provider: 'ollama'
          }),
          signal: AbortSignal.timeout(60000)
        });
        if (proxyRes.ok) {
          return new Response(proxyRes.body, {
            headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Transfer-Encoding': 'chunked' }
          });
        }
      } catch {}

      return null;
    }

    // 4. LẤY CẤU HÌNH LLM PROVIDER (cached 60s)
    let llmProvider = 'gemini';
    let activeSettings: any = {};
    const settingsCacheKey = `admin-settings-${backendUrl}`;
    const cachedSettings = _getCached<any>(settingsCacheKey);
    if (cachedSettings) {
      activeSettings = cachedSettings;
      if (['ollama'].includes(cachedSettings.llm_provider || '')) {
        llmProvider = cachedSettings.llm_provider!;
      }
    } else {
      try {
        const settingsRes = await fetch(`${backendUrl}/admin/settings`, { signal: AbortSignal.timeout(3000) });
        if (settingsRes.ok) {
          const settings = await settingsRes.json();
          activeSettings = settings;
          _setCache(settingsCacheKey, settings);
          if (['ollama'].includes(settings.llm_provider)) {
            llmProvider = settings.llm_provider;
          }
        }
      } catch {}
    }

    // 4b. Nếu có dự đoán từ backend → trả về TRỰC TIẾP, bỏ qua LLM (tránh LLM bị loạn)
    if ((intent.type === 'predict' || intent.type === 'stats' || intent.type === 'results') && backendPrediction) {
      let fullReply = backendPrediction;
      // Nếu là stats intent → append thống kê chi tiết
      if (intent.type === 'stats' && advancedPredData?.statistics_detail) {
        const sd = advancedPredData.statistics_detail;
        const fmtN = (n: number) => String(n).padStart(padLen, '0');
        let extra = `\n\n---\n📊 **THỐNG KÊ CHI TIẾT — ${sd.game || outerGameType}** (${sd.analyzed_draws} kỳ gần nhất)\n\n`;
        if (sd.hot_numbers_top10?.length) {
          extra += `🔥 **Số nóng nhất:** ${sd.hot_numbers_top10.map((x: any) => `${fmtN(x.number)} (${x.count} lần)`).join(' | ')}\n\n`;
        }
        if (sd.cold_numbers_bottom10?.length) {
          extra += `❄️ **Số lạnh nhất:** ${sd.cold_numbers_bottom10.map((x: any) => `${fmtN(x.number)} (${x.count} lần)`).join(' | ')}\n\n`;
        }
        if (sd.lo_gan_top10?.length) {
          extra += `📊 **LÔ GAN TOP 10:**\n`;
          sd.lo_gan_top10.forEach((x: any, i: number) => {
            extra += `${i+1}. ${fmtN(x.number)} — skip ${x.skip} kỳ\n`;
          });
          extra += `\n`;
        }
        if (sd.very_lo_gan?.length) {
          extra += `⚠️ **Lô gan > 50 kỳ:** ${sd.very_lo_gan.map((x: any) => `${fmtN(x.number)} (skip ${x.skip})`).join(' | ')}\n\n`;
        }
        if (sd.structure) {
          const s = sd.structure;
          extra += `📐 **CẤU TRÚC BỘ SỐ:**\n`;
          if (s.even_odd) extra += `  Chẵn/Lẻ: ${Object.entries(s.even_odd).map(([k,v]) => `${k} (${v} lần)`).join(' | ')}\n`;
          if (s.zone_distribution) extra += `  Phân vùng (Thấp/Giữa/Cao): ${Object.entries(s.zone_distribution).map(([k,v]) => `${k} (${v} lần)`).join(' | ')}\n`;
          if (s.sum_stats) extra += `  Tổng 5 số: min=${s.sum_stats.min}, max=${s.sum_stats.max}, TB=${s.sum_stats.avg}, Trung vị=${s.sum_stats.median}\n`;
          if (s.consecutive_pct !== undefined) extra += `  Kỳ có ≥2 số liên tiếp: ${s.consecutive_pct}%\n`;
          extra += `\n`;
        }
        if (sd.top_pairs?.length) {
          extra += `🔗 **CẶP SỐ HAY RA CÙNG NHAU:**\n`;
          sd.top_pairs.slice(0, 8).forEach((x: any, i: number) => {
            extra += `${i+1}. ${fmtN(x.pair[0])}-${fmtN(x.pair[1])} (${x.count} lần)\n`;
          });
          extra += `\n`;
        }
        if (sd.trend_10?.length) {
          extra += `📈 **10 KỲ GẦN NHẤT:**\n`;
          sd.trend_10.forEach((d: any) => {
            const nums = d.numbers.map((n: number) => fmtN(n)).join('-');
            extra += `Kỳ #${d.id} (${d.date}): ${nums} | Tổng: ${d.sum}\n`;
          });
          extra += `\n`;
        }
        if (sd.special_stats?.top_bonus?.length) {
          extra += `⭐ **SỐ ĐẶC BIỆT:**\n`;
          extra += `Top: ${sd.special_stats.top_bonus.map((x: any) => `${fmtN(x.number)} (${x.count} lần)`).join(' | ')}\n`;
          if (sd.special_stats.bonus_gan_top5?.length) {
            extra += `Gan top: ${sd.special_stats.bonus_gan_top5.map((x: any) => `${fmtN(x.number)} (skip ${x.skip})`).join(' | ')}\n`;
          }
        }
        fullReply += extra;
      }
      return NextResponse.json({ reply: fullReply });
    }

    const activeOllamaUrl = activeSettings.ollama_url || OLLAMA_URL;
    const activeOllamaModel = activeSettings.ollama_chat_model || OLLAMA_CHAT_MODEL;
    const activeOllamaApiKey = activeSettings.ollama_api_key || process.env.OLLAMA_API_KEY;

    // 5. ROUTING THEO PROVIDER
    let result: Response | null = null;

    if (llmProvider === 'ollama') {
      result = await tryOllama();
      if (!result) result = await tryGemini();
    } else {
      result = await tryGemini();
      if (!result) result = await tryOllama();
    }

    if (result) return result;

    // Nếu có dự đoán → trả về trực tiếp, không cần AI (tránh LLM bị loạn)
    const isPredictIntent = intent.type === 'predict' || intent.type === 'stats' || intent.type === 'results';
    if (isPredictIntent) {
      if (backendPrediction) {
        return NextResponse.json({ reply: backendPrediction });
      }
      if (dataContext) {
        return NextResponse.json({ reply: formatDataContextToMarkdown(dataContext) });
      }
    }

    const isLocal = backendUrl.includes('localhost') || backendUrl.includes('127.0.0.1');
    const systemDataSection = dataContext ? `\n\n---\n${formatDataContextToMarkdown(dataContext)}` : "";
    const debugInfo = lastGeminiError ? `\n\n⚠️ *Chi tiết lỗi hệ thống:* \`${lastGeminiError}\`` : "";
    const errorMessage = isLocal
      ? `💻 **Local Backend**\n\nHệ thống đang chạy ở chế độ local. AI chat (Gemini/Ollama) chưa được kết nối.\n\nCác tính năng dự đoán xổ số vẫn hoạt động bình thường qua backend.${debugInfo}\n${systemDataSection}`
      : `🤖 **AI hiện không khả dụng.**\n\nKhông thể kết nối dịch vụ Gemini API.\n\nVui lòng kiểm tra biến môi trường \`GEMINI_API_KEY\` trong cài đặt Cloudflare Pages.${debugInfo}\n${systemDataSection}`;

    return NextResponse.json({
      reply: errorMessage
    });

  } catch (err) {
    console.error('Chat API error:', err);
    return NextResponse.json({ reply: '❌ Lỗi hệ thống nội bộ.' });
  }
}
