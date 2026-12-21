// 4단계: 등장인물 · 회장 갈등 · 라이벌 · 챕터 — 효과 수치는 전부 TEMP(게임 설정값)
// 문장 속 {chair} {rival} {union} {reporter} {sibling} {company}는 판마다 정해지는 이름으로 바뀐다

// 회장(대주주)과의 갈등 — 출신마다 다른 사건
export const CHAIR_EVENTS = [
  // 외부 영입: 회장은 남. 단기 실적 압박과 신임이 생명줄
  { id: 'H1', origin: 'hired', title: '회장의 아들', who: '{chair} 회장',
    text: '"우리 아이가 경영 수업을 받을 때가 됐어. 전략기획 부사장 자리 하나 만들어 주게."',
    choices: [
      { label: '자리를 만든다', effects: { chair: 12, board: -4, shareholder: -6, morale: -5 }, result: '회장은 흡족해했다. 임원들 사이에 "낙하산"이라는 말이 돈다.' },
      { label: '경력을 쌓고 오시라고 정중히 거절한다', effects: { chair: -12, reputation: 3 }, result: '회장의 얼굴이 굳었다.' },
      { label: '자회사 임원으로 보낸다', effects: { chair: 4, board: -2 }, result: '절충안에 회장도 고개를 끄덕였다.' },
    ] },
  { id: 'H2', origin: 'hired', title: '이번 분기는 무조건', who: '{chair} 회장',
    text: '"이번 분기 실적이 안 나오면 나도 자네를 지켜 줄 수 없어. 무슨 수를 써서라도 맞추게."',
    choices: [
      { label: '연말 매출을 앞당겨 잡는다', effects: { chair: 8, inflate: 0.4, risk: 15 }, result: '숫자는 맞췄다. 회장은 만족했다. 감사인이 볼 것이다.' },
      { label: '정직한 숫자로 보고하고 설득한다', effects: { chair: -8, reputation: 2 }, result: '"원칙은 좋은데 결과로 말하게." 회장의 목소리가 차가웠다.' },
    ] },
  { id: 'H3', origin: 'hired', title: '회장의 인사 개입', who: '{chair} 회장',
    text: '"재무본부장 말이야, 내 사람으로 바꾸지. 자네도 편할 거야."',
    choices: [
      { label: '받아들인다', effects: { chair: 8, board: 3, risk: 6 }, result: '회장 측 인사가 재무를 맡았다. 이제 회장은 모든 숫자를 먼저 본다.' },
      { label: '인사권은 대표에게 있다고 버틴다', effects: { chair: -10, morale: 4 }, result: '직원들은 "우리 대표 줏대 있다"며 반겼다.' },
    ] },
  // 사원 출신: 회장과 거리가 있고, 옛 라인·노조와 얽혀 있다
  { id: 'H4', origin: 'insider', title: '"자네는 내 사람이야"', who: '{chair} 회장',
    text: '"자네를 대표로 올린 게 누군지 잊지 말게. 이번 계열사 거래, 자네가 알아서 처리해 줘."',
    choices: [
      { label: '알아서 처리한다', effects: { chair: 10, risk: 15, legal: 8 }, result: '회장은 만족했다. 서류에는 대표님 서명만 남았다.' },
      { label: '이사회에 정식 안건으로 올린다', effects: { chair: -8, board: 4, reputation: 3 }, result: '"융통성이 없군." 회장이 혀를 찼다.' },
    ] },
  { id: 'H5', origin: 'insider', title: '옛 상사의 복귀', who: '{chair} 회장',
    text: '"자네 옛날 상무님 말이야, 고문으로 다시 모시게. 회사 사정 잘 아는 사람이잖나."',
    choices: [
      { label: '고문으로 모신다', effects: { chair: 6, morale: -3, board: 2 }, result: '옛 라인이 다시 힘을 얻기 시작했다.' },
      { label: '정중히 사양한다', effects: { chair: -6, morale: 4 }, result: '젊은 직원들이 반겼다.' },
    ] },
  { id: 'H6', origin: 'insider', title: '입사 동기의 부탁', who: '{union} 노조위원장',
    text: '"야, 우리 동기잖아. 이번 임금협상만 좀 봐줘. 현장 분위기 진짜 안 좋다."',
    choices: [
      { label: '동기 부탁을 들어준다', effects: { morale: 12, margin: { pp: -0.5, months: 12 }, chair: -4 }, result: '현장이 환호했다. 회장은 "대표가 노조 편이냐"며 못마땅해했다.' },
      { label: '공과 사는 구분한다', effects: { morale: -8, chair: 4 }, result: '동기는 말없이 돌아섰다.' },
    ] },
  // 오너 일가: 회장은 아버지. 형제와의 후계 경쟁
  { id: 'H7', origin: 'owner', title: '아버지의 간섭', who: '{chair} 회장 (아버지)',
    text: '"내가 일군 회사다. 그 신사업, 내 허락 없이는 안 된다."',
    choices: [
      { label: '아버지 뜻을 따른다', effects: { chair: 10, sentiment: -3, shareholder: -3 }, result: '아버지는 흡족해했다. 시장은 "아직도 회장님 회사"라며 실망했다.' },
      { label: '"이제 제가 대표입니다"라고 맞선다', effects: { chair: -12, shareholder: 5, reputation: 3 }, result: '부자 갈등설이 기사로 났다. 다만 시장은 독립 경영을 반겼다.' },
    ] },
  { id: 'H8', origin: 'owner', title: '동생의 계열사', who: '{sibling} 부사장 (동생)',
    text: '"형, 내 계열사가 어려워. 물량 좀 몰아줘. 아버지도 그러라고 하셨어."',
    choices: [
      { label: '물량을 몰아준다', effects: { chair: 6, risk: 15, legal: 8, shareholder: -5 }, result: '가족은 만족했다. 공정위가 지켜보고 있다.' },
      { label: '시장 가격으로만 거래한다', effects: { chair: -6, reputation: 3 }, result: '동생이 아버지에게 달려갔다.' },
    ] },
  { id: 'H9', origin: 'owner', title: '상속세 고지서', who: '가족 자산관리인',
    text: '"상속세가 수조 원입니다. 회장님은 배당을 크게 늘리라고 하십니다."',
    choices: [
      { label: '배당을 크게 늘린다', effects: { buyback: 1, chair: 8, sentiment: 3, reputation: -4 }, result: '"상속세용 배당"이라는 비판도 나왔지만, 주주들도 배당을 받았다.' },
      { label: '회사 투자가 먼저라고 설득한다', effects: { chair: -8, margin: { pp: 0.3, months: 12 } }, result: '아버지는 "네가 가족을 생각하긴 하냐"며 언성을 높였다.' },
    ] },
];

// 라이벌 CEO · 기자 · 노조 — 모든 출신 공통
export const CAST_EVENTS = [
  { id: 'R1', title: '라이벌의 가격 전쟁', who: '경쟁사 {rival} 대표',
    text: '"{company}는 비싸기만 하죠." 경쟁사 {rival} 대표가 인터뷰에서 우리를 저격하며 가격을 20% 내렸습니다.',
    choices: [
      { label: '우리도 가격을 내려 맞선다', effects: { margin: { pp: -1, months: 9 }, share: 0.6 }, result: '피 튀기는 가격 전쟁이 시작됐다.' },
      { label: '품질로 차별화한다', effects: { cash: -0.2, reputation: 3 }, later: [{ after: 6, chance: 0.5, text: '품질 전략이 통했다. 고객들이 돌아왔다.', fail: '가격 차이를 끝내 극복하지 못했다.', effects: { share: 1 } }], result: '맞불 대신 품질로 가기로 했다.' },
      { label: '{rival} 대표에게 몰래 연락해 가격을 맞추자고 한다', effects: { margin: { pp: 0.6, months: 12 }, legal: 20, risk: 15 }, result: '가격이 다시 올랐다. 이건 담합이다.' },
    ] },
  { id: 'R2', title: '라이벌의 인재 빼가기', who: '인사팀',
    text: '경쟁사 {rival} 대표가 우리 사업부장 셋에게 직접 연락해 두 배 연봉을 제시했습니다.',
    choices: [
      { label: '연봉을 맞춰 준다', effects: { cash: -0.1, morale: 4 }, result: '셋 다 남았다.' },
      { label: '전직 금지 가처분을 신청한다', effects: { reputation: -3, morale: -4 }, result: '법적으로는 막았지만 분위기가 싸해졌다.' },
      { label: '보내 준다', effects: { share: -0.8, morale: -3 }, result: '{rival}의 회사가 우리 영업망을 흔들기 시작했다.' },
    ] },
  { id: 'R3', title: '기자의 전화', who: '한빛경제 {reporter} 기자',
    text: '"대표님, 내일 아침 단독 기사가 나갑니다. 회사 내부 갈등에 관한 건데, 하실 말씀 있으세요?"',
    choices: [
      { label: '직접 통화해 사실관계를 설명한다', effects: { reputation: 3 }, result: '{reporter} 기자는 반론을 충실히 실었다. 기사 톤이 누그러졌다.' },
      { label: '"노코멘트"', effects: { reputation: -3 }, result: '"회사는 답하지 않았다"로 끝나는 기사가 나갔다.' },
      { label: '광고를 빼겠다고 압박한다', effects: { reputation: -10, legal: 6 }, result: '그 통화 내용까지 기사에 실렸다.' },
    ] },
  { id: 'R4', title: '행동주의 펀드의 공개서한', who: '{activist} 대표',
    text: '"{company}는 현금을 쌓아 두고 주주를 무시합니다." 행동주의 펀드 {activist} 대표가 공개서한을 보냈습니다.',
    choices: [
      { label: '만나서 계획을 설명한다', effects: { shareholder: 5 }, result: '{activist} 대표는 "일단 지켜보겠다"고 했다.' },
      { label: '배당을 늘린다', effects: { buyback: 0.6, shareholder: 6, sentiment: 2 }, result: '펀드가 한발 물러섰다.' },
      { label: '무시한다', effects: { shareholder: -6 }, result: '펀드가 지분을 늘리기 시작했다.' },
    ] },
];

// 연차 챕터 — 임기 0·12·24개월째에 뜬다
export const CHAPTERS = [
  { title: '신임 대표의 첫해', text: '모두가 새 대표를 지켜본다. 첫 결정들이 앞으로 3년의 색깔을 정한다.' },
  { title: '시험대', text: '허니문은 끝났다. 이제 시장은 숫자로 말하라고 한다.' },
  { title: '연임의 해', text: '주총까지 1년. 지금부터 하는 모든 결정이 주주들의 표가 된다.' },
];
