# 60초 스피드 퀴즈 (speed-quiz)

앱팩(AppPack) 스낵 시리즈 — 몸으로 말해요·인물·연예인·영화·드라마·음식·브랜드 제시어 160개로
하는 모임용 스피드 퀴즈 웹앱입니다.

- 배포: https://snack-speed-quiz.pages.dev (Cloudflare Pages, 앱팩 공용 계정)
- 저장소 이름은 `speed-quiz`입니다. `speed-quiz.pages.dev`는 이미 다른 사람이 쓰고 있어
  배포 프로젝트 이름을 `snack-speed-quiz`로 정했습니다.
- 포탈: https://apppack.pages.dev

## 기능
- 카테고리: 랜덤 전체 / 몸으로 말해요 / 인물·연예인 / 영화·드라마 / 음식·브랜드 (각 40개)
- 30·60·90초 카운트다운 타이머, 마지막 10초 경고
- 큰 정답(초록)·패스(회색) 버튼 — 한 손 터치, 가로 화면 레이아웃
- 팀 2~4개, 라운드별 점수·팀별 합계 점수판
- 라운드 결과 요약(맞힌 제시어 / 패스한 제시어)
- PNG 결과 카드 + Web Share API(모바일 공유 시트), PC는 다운로드 + 결과 문구 클립보드 복사
- Fisher-Yates 셔플 큐, 한 바퀴 전 중복 없음 (`localStorage` 키 `ap_speed_quiz_v1`)

## 구조
```
index.html        화면 + SEO 메타 + JSON-LD + 애드센스 슬롯
styles.css        스타일(라이트/다크 자동)
app.js            게임 엔진(타이머·제시어 큐·점수·결과 카드)
data.js           생성 파일 — tools/content.py 원본에서 build.py가 생성
privacy/ terms/   개인정보처리방침 / 이용약관
tools/content.py  제시어 원본(카테고리별 40개)
tools/build.py    data.js 생성 + index.html의 제시어 목록/개수 갱신
robots.txt sitemap.xml ads.txt
```

## 수정 방법
```bash
python3 tools/build.py     # 제시어 수정 후 실행 → data.js, 전체 제시어 목록 갱신
```

## 수익화·검색
- Google AdSense 게시자 ID `ca-pub-4000901278017603` (앱팩 공용)
- `ads.txt`, `robots.txt`, `sitemap.xml`, Open Graph, canonical, JSON-LD(WebApplication·BreadcrumbList·FAQPage)

## 콘텐츠 기준
카테고리별 40개, 총 160개(카테고리 간 중복 없음). 인물 이름·작품 제목·상표는 각 권리자에게 있으며
이 앱은 해당 인물·기업과 제휴하지 않습니다.
