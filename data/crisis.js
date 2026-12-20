// 억까 시장 · 법률 리스크 · 경영활동 데이터 — 수치는 전부 TEMP(게임 설정값)

// ---------- 증시 급락 (1년에 한 번꼴) ----------
// drop: 지수 하락 폭(%), months: 몇 달에 걸쳐 빠지는지
export const CRASHES = [
  { id: 'M1', title: '글로벌 금융위기', text: '해외 대형 금융사 파산설에 전 세계 증시가 무너지고 있다. 실적과 상관없이 모든 종목이 팔려 나간다.', drop: 28, months: 4, econ: -0.6 },
  { id: 'M2', title: '외국인 대량 매도', text: '외국인 투자자들이 한국 주식을 기록적으로 팔아 치우고 있다.', drop: 12, months: 2 },
  { id: 'M3', title: '미국 금리 쇼크', text: '미국 중앙은행이 예상보다 큰 폭으로 금리를 올렸다. 위험자산 회피 심리가 번진다.', drop: 14, months: 2, baseRate: 0.25 },
  { id: 'M4', title: '지정학 리스크', text: '인접국 사이의 군사 긴장이 높아졌다. 증시가 출렁인다.', drop: 10, months: 1 },
  { id: 'M5', title: '공매도 공세', text: '대형 헤지펀드들이 국내 대형주를 공매도하기 시작했다. 우리 회사도 표적이 됐다.', drop: 9, months: 2, own: true },
  { id: 'M6', title: '버블 붕괴 우려', text: '"증시가 너무 올랐다"는 경고 보고서가 잇따르며 차익 실현 매물이 쏟아진다.', drop: 15, months: 3 },
];

// ---------- 법률 리스크 사건 단계 ----------
// heat: 수사기관이 보는 혐의의 무게 (0~100). 단계마다 선택으로 오르내린다.
export const LEGAL = {
  allegation: {
    title: '의혹 보도', who: '홍보실',
    textBy: { own: '"대표이사가 회계 처리와 계열사 거래에 직접 개입했다"는 보도가 나왔습니다.', target: '근거가 약한 의혹 보도가 나왔습니다. 경쟁사가 흘렸다는 말도 있습니다.' },
    choices: [
      { label: '즉시 해명 기자회견을 연다', heat: -5, effects: { reputation: 2 }, result: '정면으로 해명했다. 여론이 반반으로 갈렸다.' },
      { label: '침묵하고 지켜본다', heat: 0, effects: { reputation: -4 }, result: '"침묵은 인정"이라는 기사가 붙었다.' },
      { label: '언론사를 명예훼손으로 고소한다', heat: 5, effects: { reputation: -2, board: -3 }, result: '강경 대응에 오히려 관심이 커졌다.' },
    ],
  },
  raid: {
    title: '검찰 압수수색', who: '법무팀',
    text: '검찰이 본사와 대표이사 집무실을 압수수색했습니다. 수사가 본격화됩니다.',
    onShow: { sentiment: -5, reputation: -6 },
    choices: [
      { label: '대형 로펌을 선임한다', heat: -12, effects: { cash: -0.05 }, result: '전관 출신 변호인단을 꾸렸다.' },
      { label: '수사에 전면 협조한다', heat: -6, effects: { reputation: 4, board: -3 }, result: '자료를 모두 제출했다. 일부 임원이 불안해한다.' },
      { label: '불리한 자료를 정리하라고 지시한다', heat: -20, risky: true, effects: {}, result: '서류 일부가 사라졌다. 들키지만 않으면 된다.' },
    ],
  },
  hearing: {
    title: '국회 청문회 출석', who: '대관팀',
    text: '국회가 대표님을 청문회 증인으로 불렀습니다. 생중계됩니다.',
    scolds: ['"이게 대기업 대표의 윤리 의식입니까!"', '"국민 앞에 고개를 들 수 있습니까?"', '"모른다는 말만 반복하실 겁니까!"', '"주주와 직원들에게 부끄럽지 않습니까?"'],
    choices: [
      { label: '고개 숙여 사과한다', heat: -4, effects: { reputation: 6, shareholder: 2 }, result: '사과 장면이 메인 뉴스에 나왔다. 여론이 조금 누그러졌다.' },
      { label: '조목조목 반박한다', heat: 0, gamble: true, effects: {}, result: '' },
      { label: '"기억나지 않습니다"로 버틴다', heat: 8, effects: { reputation: -12 }, result: '"기억 안 나는 CEO"가 유행어가 됐다.' },
    ],
  },
  warrant: {
    title: '구속영장 심사', who: '변호인단',
    text: '검찰이 대표님에 대한 구속영장을 청구했습니다. 내일 영장실질심사입니다.',
    choices: [
      { label: '혐의를 다툰다', heat: 0, effects: {}, result: '' },
      { label: '일부 혐의를 인정하고 선처를 구한다', heat: -12, effects: { reputation: -4, board: -6 }, result: '' },
    ],
  },
};

// ---------- 경영활동 (대표이사 특별 정책, 1년에 2번) ----------
// big: 이사회 결의 필요
export const POLICIES = [
  { id: 'repay', icon: '💳', title: '부채 상환', desc: '현금으로 차입금을 갚습니다. 부채비율과 이자가 줄고 신용등급에 유리합니다.', big: true },
  { id: 'sell', icon: '🏷️', title: '비핵심 자산 매각', desc: '알짜가 아닌 사업과 부동산을 팝니다. 현금이 들어오는 대신 점유율이 조금 줄어듭니다.', big: true,
    effects: { cash: 3, share: -1, sentiment: 1 } },
  { id: 'newbiz', icon: '🚀', title: '신사업 투자', desc: '미래 먹거리에 크게 겁니다. 2년 뒤 성공하면 크게 오르고, 실패하면 손상차손이 납니다.', big: true,
    effects: { asset: 3, cash: -3, sentiment: 4, later: [{ after: 24, chance: 0.5, text: '신사업이 궤도에 올랐다. 새 매출원이 생겼다.', fail: '신사업이 실패했다. 투자금 상당 부분을 손상 처리했다.', effects: { share: 3, margin: { pp: 1.0, months: 36 }, sentiment: 8 } }] } },
  { id: 'mna', icon: '🤝', title: '경쟁사 인수 (M&A)', desc: '빚을 내 경쟁사를 삽니다. 점유율이 크게 늘지만, 실적이 안 나오면 영업권 손상 위험이 있습니다.', big: true, borrow: 5, sets: 'acquired',
    effects: { asset: 5, cash: -5, share: 3.5, sentiment: 3, later: [{ after: 15, chance: 0.35, text: '인수한 회사가 부진하다. 영업권 손상을 반영했다.', effects: { cash: -1.2, sentiment: -5 } }] } },
  { id: 'rnd', icon: '🔬', title: 'R&D 대폭 확대', desc: '1년간 이익률이 낮아지지만, 이후 점유율과 이익률이 좋아집니다.',
    effects: { margin: { pp: -1.0, months: 12 }, morale: 6, later: [{ after: 12, text: '확대한 R&D가 신제품으로 이어졌다.', effects: { share: 2, margin: { pp: 0.8, months: 36 } } }] } },
  { id: 'restructure', icon: '🏭', title: '구조조정', desc: '인력과 사업을 줄여 비용을 낮춥니다. 이익률이 오르지만 사기와 평판이 떨어집니다.', big: true,
    effects: { cash: -1.0, margin: { pp: 1.2, months: 36 }, morale: -18, reputation: -8, sentiment: 4 } },
  { id: 'payout', icon: '💰', title: '특별 주주환원', desc: '대규모 자사주 소각입니다. 주가와 주주 신뢰가 오르고 현금이 줄어듭니다.', big: true,
    effects: { buyback: 2, sentiment: 7, shareholder: 10 } },
  { id: 'equity', icon: '📈', title: '유상증자', desc: '새 주식을 발행해 자본을 늘립니다. 부채비율이 내려가지만 지분 희석으로 주가가 떨어집니다.', big: true,
    effects: { issueEquity: 4, sentiment: -8, shareholder: -6 } },
  { id: 'offshore', icon: '🌏', title: '해외 생산기지 이전', desc: '원가가 내려가지만 평판과 사기가 떨어집니다. 1년 뒤부터 효과가 납니다.',
    effects: { cash: -0.8, reputation: -8, morale: -10, later: [{ after: 12, text: '해외 생산기지가 가동돼 원가가 내려갔다.', effects: { margin: { pp: 1.0, months: 48 } } }] } },
  { id: 'compliance', icon: '⚖️', title: '준법경영 강화', desc: '준법감시 조직과 외부 감시를 강화합니다. 비용이 들지만 숨은 법률·회계 리스크가 크게 줄어듭니다.',
    effects: { cash: -0.15, reputation: 5, risk: -30, legal: -40 } },
];
export const POLICY_PER_YEAR = 2;
