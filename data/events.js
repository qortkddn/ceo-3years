// 사건 데이터 (docs/사건문안.md 에서 옮김) — 1단계 뼈대용 일부
// 효과 수치는 전부 TEMP(밸런스 시뮬레이션으로 조정 예정)
//
// 효과 키
//   cash      : 연 매출 대비 % (예: -3 = 연 매출의 3%만큼 현금 지출)
//   asset     : 현금이 자산(설비·지분)으로 바뀜, 연 매출 대비 %
//   share     : 시장점유율 %p
//   margin    : 영업이익률 %p, { pp, months } 동안 유지
//   sentiment : 주가 분위기 % (즉시)
//   shareholder, board, morale, reputation : 게이지 점수
//   risk      : 숨은 회계 리스크 점수
//   inflate   : 이익 부풀리기 (연 매출 대비 %) — 감사에서 적발되면 되돌림
//   later     : [{ after: 개월, text, effects }] 나중에 터지는 효과
//   only      : 해당 출신만 보이는 선택지
//   industries: 해당 업종에서만 나오는 사건

export const EVENTS = [
  {
    id: 'A1', kind: 'big', title: '구조조정 압박',
    who: '전략실장',
    text: '적자 사업부 두 곳이 3년째 회사 전체 이익을 깎아 먹고 있습니다. 시장은 대표님이 칼을 빼 들길 기다립니다.',
    choices: [
      { label: '희망퇴직을 실시한다', result: '퇴직금이 나갔지만 시장은 결단을 반겼다.',
        effects: { cash: -1.5, sentiment: 4, morale: -15, margin: { pp: 1.0, months: 24 } } },
      { label: '사업부를 매각한다', result: '현금이 들어왔다. 매각 사업부 직원들이 고용 승계를 요구하고 있다.',
        effects: { cash: 2.0, share: -2, sentiment: 3, morale: -8 } },
      { label: '1년 더 지켜본다', result: '결정을 미뤘다. 이사회와 주주들이 실망했다.',
        effects: { shareholder: -6, board: -6 } },
      { label: '직접 사업부를 맡아 살려 보겠다', only: 'insider', result: '현장이 들썩였다. 6개월 뒤 성과가 나온다.',
        effects: { morale: 15, board: -5, later: [{ after: 6, text: '직접 맡은 사업부가 흑자 전환에 성공했다.', effects: { margin: { pp: 0.8, months: 24 }, board: 8 } }] } },
    ],
  },
  {
    id: 'A2', kind: 'big', title: '경쟁사가 매물로 나왔다',
    who: '투자은행',
    text: '업계 3위 회사를 사모펀드가 내놨습니다. 사면 단숨에 점유율 1위입니다. 다만 몸값이 비쌉니다.',
    choices: [
      { label: '차입금으로 인수한다', borrow: 6, sets: 'acquired', result: '빚을 내 인수했다. 점유율이 뛰었다.',
        effects: { asset: 6, cash: -6, share: 3, sentiment: 3, later: [{ after: 12, text: '인수한 회사의 실적이 기대에 못 미친다.', chance: 0.4, effects: { margin: { pp: -0.8, months: 12 } } }] } },
      { label: '신주를 발행해 인수한다', result: '지분이 희석돼 주가가 흔들렸지만 빚은 늘지 않았다.',
        effects: { share: 3, sentiment: -6, shareholder: -6, issueEquity: 6 } },
      { label: '포기한다', result: '경쟁사가 대신 인수할지도 모른다.',
        effects: { later: [{ after: 6, text: '라이벌이 그 회사를 인수했다. 점유율을 빼앗기기 시작했다.', effects: { share: -2 } }] } },
      { label: '실사를 한 번 더 깐깐하게 한다', only: 'hired', sets: 'acquired', result: '숨은 부실을 찾아내 가격을 깎았다.',
        effects: { asset: 4, cash: -4, share: 3, sentiment: 2, board: 4 } },
    ],
  },
  {
    id: 'B1', kind: 'small', title: '대형 R&D 예산 승인',
    who: '연구소장',
    text: '차세대 제품 개발에 큰 예산이 필요합니다. 성공 가능성은 반반입니다.',
    choices: [
      { label: '전액 승인한다', result: '연구소에 불이 켜졌다. 1년 뒤 결과가 나온다.', sets: 'rnd',
        effects: { cash: -1.2, margin: { pp: -0.5, months: 12 }, morale: 5, later: [{ after: 12, chance: 0.5, text: '차세대 제품 개발에 성공했다!', fail: '차세대 제품 개발이 실패로 끝났다.', effects: { share: 3, sentiment: 6 } }] } },
      { label: '절반만 승인한다', result: '반쪽 예산으로 출발했다.', sets: 'rnd',
        effects: { cash: -0.6, later: [{ after: 12, chance: 0.3, text: '개발에 성공했다.', fail: '개발이 흐지부지됐다.', effects: { share: 2, sentiment: 3 } }] } },
      { label: '반려한다', result: '연구원들이 실망했다.', effects: { morale: -8 } },
    ],
  },
  {
    id: 'B2', kind: 'small', title: '개발비를 자산으로 잡을까',
    who: '회계팀장', requires: 'rnd',
    text: 'R&D 비용을 개발비로 자산 처리하면 올해 이익이 확 좋아 보입니다. 다만 요건이 좀 애매합니다.',
    choices: [
      { label: '비용으로 처리한다', result: '보수적으로 처리했다.', effects: {} },
      { label: '자산으로 처리한다', result: '이익이 좋아 보이게 됐다. 감사인이 어떻게 볼지는 모른다.',
        effects: { inflate: 0.6, sentiment: 3, risk: 20 } },
    ],
  },
  {
    id: 'B3', kind: 'small', title: '임원 법인카드 사적 사용',
    who: '감사팀',
    text: '한 전무가 법인카드로 개인 골프와 유흥비를 결제해 왔습니다.',
    choices: [
      { label: '해임하고 공시한다', result: '원칙을 지켰다. 그 전무와 가까운 이사들은 불편해한다.', effects: { reputation: 6, board: -5 } },
      { label: '조용히 사표를 받는다', result: '일단 덮었다.',
        effects: { later: [{ after: 8, chance: 0.4, text: '언론이 전무의 법인카드 사용을 보도했다.', effects: { reputation: -12, sentiment: -3 } }] } },
      { label: '경고로 끝낸다', result: '직원들은 지켜보고 있었다.', effects: { morale: -6, risk: 5 } },
    ],
  },
  {
    id: 'B6', kind: 'small', title: '유동성 위기 지라시',
    who: 'IR팀',
    text: '"자금난" 지라시가 메신저로 돌고 있습니다. 오늘 주가가 급락했습니다.',
    onShow: { sentiment: -5 },
    choices: [
      { label: '해명 공시를 낸다', result: '시장이 조금 진정됐다.', effects: { sentiment: 2 } },
      { label: '자사주를 매입한다 (소각 예정)', result: '회사가 자기 주식을 사자 주가가 반등했다.', effects: { buyback: 0.8, sentiment: 6, shareholder: 4 } },
      { label: '무시한다', result: '지라시가 더 퍼졌다.', effects: { sentiment: -3 } },
    ],
  },
  {
    id: 'B9', kind: 'small', title: '연말 밀어내기 매출',
    who: '영업본부장', months: [10, 11, 12],
    text: '12월에 대리점에 물량을 미리 넘기면 올해 목표를 맞출 수 있습니다.',
    choices: [
      { label: '밀어낸다', result: '올해 매출 목표를 맞췄다.',
        effects: { inflate: 0.8, sentiment: 2, risk: 25, later: [{ after: 3, text: '대리점 반품이 쏟아졌다.', effects: { share: -1 } }] } },
      { label: '하지 않는다', result: '목표에 못 미쳤다.', effects: { shareholder: -3 } },
    ],
  },
  {
    id: 'B14', kind: 'small', title: '사내 복지 요구',
    who: '사내 게시판',
    text: '경쟁사는 주 4.5일제를 시작했다는데 우리는요?',
    choices: [
      { label: '시범 도입한다', result: '직원들이 환호했다.', effects: { morale: 15, margin: { pp: -0.3, months: 12 } } },
      { label: '성과급으로 대신한다', result: '현금이 나갔지만 불만은 가라앉았다.', effects: { morale: 7, cash: -0.3 } },
      { label: '답하지 않는다', result: '게시판 분위기가 싸늘해졌다.', effects: { morale: -8 } },
    ],
  },
  {
    id: 'C5', kind: 'politics', title: '대주주의 계열사 지원 요청',
    who: '대주주 측',
    text: '형편이 어려운 계열사와 거래를 좀 늘려 주시죠.',
    choices: [
      { label: '거래를 몰아준다', result: '대주주는 만족했다. 소액주주들은 의심하기 시작했다.', effects: { board: 10, reputation: -8, risk: 10, margin: { pp: -0.3, months: 12 } } },
      { label: '시장가 거래만 한다', result: '대주주 측이 불쾌해했다.', effects: { board: -8 } },
      { label: '이사회 공개 안건으로 올린다', only: 'hired', result: '투명하다는 평가를 받았지만, 대주주와의 관계는 얼어붙었다.', effects: { reputation: 10, board: -14, shareholder: 5 } },
    ],
  },
  {
    id: 'E1', kind: 'industry', industries: ['semi'], title: '업황 사이클 급반전',
    who: '메모리사업부장',
    text: '메모리 가격이 몇 달 사이에 급락하고 있습니다. 재고가 쌓이기 시작했습니다.',
    onShow: { cycle: -0.5 },
    choices: [
      { label: '감산한다', result: '생산을 줄여 재고를 관리했다.', effects: { share: -1, margin: { pp: 1.0, months: 6 } } },
      { label: '버틴다 — 평가손실은 바로 인식', result: '재고 평가손실을 반영했다.', effects: { margin: { pp: -2.0, months: 3 } } },
      { label: '버틴다 — 평가손실은 미룬다', result: '숫자는 지켰다. 감사인이 볼 차례다.', effects: { inflate: 0.8, risk: 20 } },
    ],
  },
  {
    id: 'E6', kind: 'industry', industries: ['auto'], title: '대규모 리콜',
    who: '품질본부',
    text: '특정 차종에서 결함이 확인됐습니다.',
    choices: [
      { label: '자발적으로 전량 리콜한다', result: '비용은 컸지만 신뢰를 지켰다.', effects: { cash: -1.0, reputation: 10 } },
      { label: '부분 리콜한다', result: '비용은 아꼈지만 여론이 나빠졌다.',
        effects: { cash: -0.4, reputation: -10, later: [{ after: 6, chance: 0.5, text: '리콜 대상 외 차량 소유주들이 집단소송을 냈다.', effects: { cash: -0.5, reputation: -5 } }] } },
    ],
  },
  {
    id: 'E9', kind: 'industry', industries: ['retail'], title: '이커머스 공세',
    who: '전략기획실',
    text: '대형 온라인 플랫폼이 당일배송으로 우리 오프라인 매장을 잠식하고 있습니다.',
    choices: [
      { label: '물류센터에 투자한다', result: '대규모 투자를 시작했다.', effects: { asset: 2.5, cash: -2.5, later: [{ after: 12, text: '물류센터가 가동되며 점유율을 되찾기 시작했다.', effects: { share: 2 } }] } },
      { label: '점포를 구조조정한다', result: '점포를 줄였다.', effects: { share: -1, margin: { pp: 0.4, months: 24 }, morale: -10 } },
      { label: '온라인 업체와 제휴한다', result: '이익 일부를 나누는 대신 버텼다.', effects: { margin: { pp: -0.2, months: 24 } } },
    ],
  },
  {
    id: 'E13', kind: 'industry', industries: ['it'], title: '개인정보 유출',
    who: '보안팀',
    text: '회원 정보가 대량으로 유출됐습니다.',
    choices: [
      { label: '즉시 공개하고 보상한다', result: '빠른 사과에 여론이 조금 누그러졌다.', effects: { cash: -0.5, reputation: -5 } },
      { label: '축소 발표한다', result: '일단 넘어갔다.', effects: { later: [{ after: 4, text: '유출 규모가 축소 발표됐다는 사실이 드러났다. 과징금이 부과됐다.', effects: { cash: -1.0, reputation: -18, sentiment: -6 } }] } },
    ],
  },
  {
    id: 'E18', kind: 'industry', industries: ['consumer'], title: '불매운동',
    who: '홍보팀',
    text: '브랜드 논란으로 불매가 시작됐습니다.',
    choices: [
      { label: '사과하고 쇄신안을 낸다', result: '매출은 줄었지만 회복이 빠를 것이다.', effects: { share: -1, reputation: 6 } },
      { label: '버틴다', result: '불매가 길어지고 있다.', effects: { share: -3, reputation: -8 } },
    ],
  },
];

// 돌발 변수 (선택 없음)
export const SHOCKS = [
  { id: 'F1', title: '기준금리 급등', text: '중앙은행이 기준금리를 큰 폭으로 올렸다.', effects: { baseRate: 0.5, sentiment: -4 } },
  { id: 'F6', title: '경쟁사 파산', text: '업계 경쟁사 하나가 문을 닫았다.', effects: { share: 2 } },
  { id: 'F3', title: '공장 대형 화재', text: '주력 공장에 큰 불이 났다.', industries: ['semi', 'auto'], effects: { cash: -0.8, share: -1, sentiment: -3 } },
  { id: 'F5', title: '이물질 보도', text: '우리 제품에서 이물질이 나왔다는 보도가 났다.', industries: ['retail', 'consumer'], effects: { reputation: -10, share: -1 } },
  { id: 'F4', title: '랜섬웨어 공격', text: '서비스가 몇 시간 동안 멈췄다.', industries: ['it'], effects: { reputation: -8, cash: -0.2 } },
];
