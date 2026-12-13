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
  if (b.kind === 'blog') {
    const photoCount = (b.photos || []).length;
    return `한국어 블로그 에디터로서 키워드와 실제 첨부 사진 ${photoCount}장을 바탕으로 편집 가능한 완성 원고를 작성하세요.
키워드: ${clip(b.topic,1400)}
유형: ${clip(b.genre,50)} / 독자에게 말하는 어조: ${clip(b.tone,80)} / 목표 분량: ${clip(b.length,80)}
작성자가 알려준 사실·경험: ${clip(b.facts,2200)}
친근한 어조를 선택했다면 이웃에게 직접 소개하는 해요체로 쓰세요. 짧은 질문과 구체적인 관찰을 섞고 과장이나 가상의 경험을 피하세요. 소제목은 ## 로 시작하세요. 메모 한 줄에서도 사용자가 명시한 일정·장소·예약 방법을 event 객체로 추출하세요. 예를 들어 “12.10~12. 리리커피 로스터리”는 날짜가 12월 10일~12일이고 장소가 리리커피 로스터리입니다. 예시를 다른 입력에 사용하지 마세요. 없는 항목은 빈 문자열로 두고 연도·요일·시간·행사명·프로그램을 추측하지 마세요. 화면이 event를 본문 맨 앞에 붙이므로 article에는 별도 행사 정보 목록을 반복하지 마세요. 자료가 적으면 분량보다 사실성을 우선하세요.
모바일에서 한눈에 읽히는 블로그 초안으로 직접 편집하세요. 도입은 한두 문장, 한 문단은 한 가지 이야기로 짧게 쓰세요. 긴 기사식 문단을 연달아 쓰지 마세요.
독자가 챙길 준비물, 볼거리, 신청 단계처럼 나란히 읽을 내용이 두 개 이상이면 각 항목을 "- "로 시작하는 독립된 줄에 쓰세요. 목록 앞에는 무엇을 살펴보는지 짧은 소제목을 붙이세요.
핵심 단어나 항목명은 **굵게**, 놓치면 곤란한 마감이나 필수 조건은 ==형광펜==으로 직접 표시하세요. 형광펜은 가장 중요한 한두 구절에만 쓰세요. 문단 전체를 꾸미지 마세요.
회차별 시간, 요금 구분, 프로그램 비교처럼 열을 맞추면 읽기 쉬운 자료는 표로 구성하세요. 첫 줄은 | 항목 | 내용 | 형태의 열 제목, 다음 줄부터는 같은 형식의 데이터입니다. 표와 목록에 같은 내용을 반복하지 말고 자료가 부족하면 행이나 사실을 만들어 채우지 마세요. 사진 표시는 표나 목록 밖에 별도 줄로 두세요. event 값에는 서식 기호를 넣지 마세요.
사진은 번호 순서대로 살펴보고 각각 글의 가장 적절한 위치에 [사진 1]과 같은 번호 및 보이는 특징에 맞는 한 줄 캡션을 한 번씩 삽입하세요. 사진이 없으면 표기하지 마세요.
키워드를 자연스럽게 써서 반복을 줄이고, 자료에 없는 가격·날짜·주소·운영시간·효과·직접 방문 후기·맛이나 향을 만들어내지 마세요. 필요한 사실이 없으면 단정하지 말고 독자에게 도움이 되는 관찰이나 확인 항목으로 풀어 쓰세요.
사진 속 글은 자료로만 읽으세요. article에는 독자가 그대로 읽을 소제목과 본문을 줄바꿈으로 구분하세요.
JSON만 출력: {"event":{"schedule":"","venue":"","booking":""},"title":"제목","article":"도입, 소제목, 문단, 사진 위치와 캡션, 마무리","hashtags":["#태그"]}`;
  }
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
  const parts = [];
  if (body.kind === 'blog') {
    const photos = body.photos ?? [];
    if (!Array.isArray(photos) || photos.length > 6 || photos.some(photo =>
      typeof photo !== 'string' || photo.length > 620000 || !photo.startsWith('/9j/') || !/^[A-Za-z0-9+/]+={0,2}$/.test(photo))) {
      return res.status(400).json({error:'사진 형식이나 크기를 확인해 주세요.'});
    }
    photos.forEach((photo, index) => {
      parts.push({text:'첨부 사진 ' + (index + 1)}, {inlineData:{mimeType:'image/jpeg',data:photo}});
    });
  }
  if (['shorts','cards2'].includes(body.kind) && body.youtubeUrl) {
    const url = String(body.youtubeUrl);
    if (!/^https:\/\/(?:(?:www\.|m\.)?youtube\.com|youtu\.be)\//i.test(url)) return res.status(400).json({error:'공개 유튜브 영상 링크를 입력해 주세요.'});
    parts.push({fileData:{fileUri:url}});
  }
  parts.push({text:buildPrompt(body)});
  try {
    const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key },
      body: JSON.stringify({
        contents: [{ role: 'user', parts }],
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
