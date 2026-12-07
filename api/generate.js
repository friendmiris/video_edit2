// Vercel 서버리스 함수: 주제를 받아 카드뉴스 / 쇼츠 대본을 Gemini로 만들어 줍니다.
// 환경변수: GEMINI_API_KEY (필수), ACCESS_CODE (선택: 설정하면 이 코드를 아는 사람만 사용 가능), GEMINI_MODEL (선택)
const MODEL = process.env.GEMINI_MODEL || 'gemini-2.5-flash';
const clip = (s, n) => String(s || '').slice(0, n);

function buildCards2(b) {
  const n = parseInt(b.count) || 0, tone = clip(b.tone, 40) || '정보형', src = clip(b.script, 12000);
  return `당신은 한국어 SNS 카드뉴스 기획자입니다. ${b.youtubeUrl ? '첨부된 유튜브 영상의 내용을' : '아래 대본/자료를'} 읽고 카드뉴스로 재구성하세요.
${src ? '대본/자료:\n' + src + '\n' : ''}톤: ${tone}
카드 수: ${n ? n + '장' : '내용에 맞게 6~9장'}
규칙:
- 1장은 kind "cover", 마지막은 "end". 나머지는 list(항목 나열), number(숫자·순서 강조), quote(핵심 한 문장), table(항목|설명 표), photo(사진과 함께 소개) 중 내용에 맞게 고르기.
- title 최대 24자. body는 줄바꿈(\\n)으로 항목 구분, list는 3~5줄(각 줄 40자 이내), table은 각 줄을 "항목 | 설명" 형식, number는 num에 숫자/기호(예: "01", "3배") 와 body 한두 줄.
- 영상/자료에 없는 사실을 지어내지 말 것. 중요한 단어는 **이렇게** 별표 두 개로 강조.
JSON만 출력: {"title":"전체 제목","cards":[{"kind":"cover|list|number|quote|table|photo|end","title":"","body":"","num":""}]}`;
}
function buildPrompt(b) {
  if (b.kind === 'cards2') return buildCards2(b);
  const topic = clip(b.topic, 1500), tone = clip(b.tone, 200), brand = clip(b.brand, 300), extra = clip(b.extra, 1500);
  const common = `주제/자료: ${topic}\n${brand ? '브랜드/계정 설명: ' + brand + '\n' : ''}${tone ? '말투/분위기: ' + tone + '\n' : ''}${extra ? '추가 요청: ' + extra + '\n' : ''}`;
  if (b.kind === 'shorts') {
    const total = Math.min(Math.max(parseInt(b.seconds) || 30, 10), 60);
    return `당신은 한국어 유튜브 쇼츠 기획자입니다. 아래 주제로 약 ${total}초 분량의 세로 영상(쇼츠) 구성을 만드세요.
${common}
규칙:
- 첫 장면은 3초 안에 시선을 끄는 질문/충격/약속(훅)으로 시작.
- 장면은 5~9개, 각 장면의 caption은 화면에 크게 띄울 짧은 문장(최대 24자, 줄바꿈은 \\n).
- narration은 그 장면에서 읽을 자연스러운 대본(구어체, 1~2문장).
- visual은 그 장면에 넣으면 좋은 사진/영상 아이디어를 한 줄로.
- sec는 장면 길이(초, 2~8). 전체 합이 약 ${total}초.
- 마지막 장면은 행동 유도(구독/저장/댓글 등).
- 과장·허위 정보 금지.
JSON만 출력: {"title":"영상 제목","scenes":[{"caption":"","narration":"","visual":"","sec":4}],"description":"유튜브 설명란 글","hashtags":["#태그"]}`;
  }
  const n = Math.min(Math.max(parseInt(b.count) || 7, 4), 12);
  return `당신은 한국어 SNS(인스타그램) 카드뉴스 기획자입니다. 아래 주제로 카드뉴스 ${n}장을 만드세요.
${common}
규칙:
- 1장은 cover 또는 keyword(핵심 단어를 강조한 표지), 마지막 장은 end(저장/팔로우/문의 유도). 나머지는 content(제목+본문), qa(질문 제목 + 답 본문), rank(순위·번호가 있는 항목), quote(인상적인 한 문장) 중 내용에 맞게 고르기. 중요한 단어는 **이렇게** 별표 두 개로 감싸 강조(제목당 1~2곳).
- title은 최대 22자(줄바꿈은 \\n), body는 최대 90자. 짧고 읽기 쉽게.
- 정보는 정확하게, 모르는 사실을 지어내지 말 것.
JSON만 출력: {"title":"전체 제목","cards":[{"type":"cover|keyword|content|qa|rank|quote|end","title":"","body":""}],"caption":"인스타그램 게시글 본문","hashtags":["#태그"]}`;
}

module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'POST') return res.status(405).json({ error: 'POST만 가능해요' });
  const need = process.env.ACCESS_CODE;
  if (need && req.headers['x-access-code'] !== need) return res.status(401).json({ error: '접속 코드가 맞지 않아요', code: 'BAD_CODE' });
  const key = process.env.GEMINI_API_KEY;
  if (!key) return res.status(500).json({ error: '서버에 GEMINI_API_KEY가 설정되지 않았어요 (Vercel > Settings > Environment Variables)' });
  let body = req.body;
  if (typeof body === 'string') { try { body = JSON.parse(body); } catch (e) { body = {}; } }
  body = body || {};
  if (body.kind === 'cards2' ? !(clip(body.script, 10).trim() || clip(body.youtubeUrl, 10).trim()) : !clip(body.topic, 10).trim()) return res.status(400).json({ error: '주제나 대본을 입력해 주세요' });
  try {
    const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key },
      body: JSON.stringify({
        contents: [{ role: 'user', parts: (() => { const p = []; const yu = String(body.youtubeUrl || ''); if (body.kind === 'cards2' && /^https:\/\/(www\.)?(youtube\.com|youtu\.be)\//.test(yu)) p.push({ fileData: { fileUri: yu } }); p.push({ text: buildPrompt(body) }); return p; })() }],
        generationConfig: { responseMimeType: 'application/json', temperature: 0.8 },
      }),
    });
    const j = await r.json();
    if (!r.ok) return res.status(502).json({ error: 'AI 호출 실패: ' + clip((j.error && j.error.message) || r.status, 200) });
    const text = j.candidates && j.candidates[0] && j.candidates[0].content && j.candidates[0].content.parts.map(p => p.text || '').join('');
    if (!text) return res.status(502).json({ error: 'AI가 빈 답을 줬어요. 다시 시도해 주세요' });
    let data;
    try { data = JSON.parse(text.replace(/^```json\s*|```$/g, '').trim()); } catch (e) { return res.status(502).json({ error: 'AI 답을 읽지 못했어요. 다시 시도해 주세요' }); }
    return res.status(200).json(data);
  } catch (e) {
    return res.status(500).json({ error: '서버 오류: ' + clip(e && e.message, 150) });
  }
};
