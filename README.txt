[배포 방법] (Vercel)
1) 이 폴더(index.html 이 바로 보이는 폴더) 그대로 Vercel에 올립니다. 위 폴더를 또 감쌀 필요 없어요. (index.html, api/, lyric/, shorts/, cardnews2/, carousel-local/ 이 한 폴더에 같이 있으면 돼요)
   - Vercel 새 프로젝트로 폴더를 올리거나, GitHub에 올린 뒤 Import 하세요. (Framework: Other, 빌드 명령 없음)
2) AI 기능을 쓰려면 Vercel > 프로젝트 > Settings > Environment Variables 에 추가:
   - GEMINI_API_KEY : Google AI Studio(aistudio.google.com)에서 발급한 키 (필수)
   - ACCESS_CODE    : 아무 비밀 문구 (선택. 정하면 이 코드를 입력한 사람만 AI 사용 가능. 주소를 아는 아무나 키를 쓰는 걸 막아줘요)
   - GEMINI_MODEL   : 모델 이름을 바꾸고 싶을 때만 (기본 gemini-2.5-flash)
   추가한 뒤 Redeploy 하세요.
3) 접속 주소 /  → 목차(가사 영상 편집기 · 쇼츠 · 카드뉴스 2 · 캐러셀 스튜디오)
[참고] 가사 영상 편집기 주소가 /lyric/ 으로 바뀌었어요. 같은 도메인이면 기존 자동저장 작업은 그대로 보여요.

[카드뉴스 2]
배포 전에는 cardnews2/index.html을 브라우저에서 열고 ‘예시 카드 보기’ 또는 ‘AI로 다듬기’를 끈 상태에서 대본 생성과 PNG·ZIP 저장을 사용할 수 있어요.
캐러셀 스튜디오 메뉴는 설치 안내와 로컬 실행 링크입니다. 설치에 필요한 캐러셀스튜디오_설치.md는 이 압축 파일에 포함되어 있지 않습니다.
