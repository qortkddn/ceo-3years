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
  police: {
    title: '경찰 수사', who: '법무팀',
    text: '경찰이 본사에 수사관을 보냈습니다. 대표이사 소환 조사도 예고됐습니다.',
    onShow: { sentiment: -3, reputation: -4 },
    choices: [
      { label: '소환에 응하고 책임을 인정한다', heat: -8, effects: { reputation: 3, board: -3 }, result: '"책임을 통감한다"며 고개를 숙였다. 수사가 빠르게 정리되고 있다.' },
      { label: '변호인단을 꾸려 방어한다', heat: -10, effects: { cash: -0.05 }, result: '변호인단이 법리 다툼에 나섰다.' },
      { label: '현장 책임자 선에서 끝내려 한다', heat: 5, risky: true, effects: { morale: -6 }, result: '책임을 아래로 돌렸다. 직원들의 시선이 싸늘하다.' },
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
    effects: { asset: 3, cash: -3, sentiment: 4 } },
  { id: 'mna', icon: '🤝', title: '경쟁사 인수 (M&A)', desc: '빚을 내 경쟁사를 삽니다. 점유율이 크게 늘지만, 실적이 안 나오면 영업권 손상 위험이 있습니다.', big: true, borrow: 5, sets: 'acquired',
    effects: { asset: 5, cash: -5, share: 3.5, sentiment: 3 } },
  { id: 'launch', icon: '🎁', title: '신제품 출시', desc: '야심작을 시장에 내놓습니다. 몇 달 뒤 반응이 나옵니다. 성공하면 점유율과 주가가 오르고, 실패하면 재고와 개발비가 남습니다.',
    effects: { cash: -0.6, sentiment: 2 } },
  { id: 'marketing', icon: '📣', title: '공격적 마케팅', desc: '광고·판촉에 크게 씁니다. 6개월간 이익률이 깎이지만 점유율이 바로 오르고, 브랜드가 남으면 더 오릅니다.',
    effects: { margin: { pp: -0.8, months: 6 }, share: 1.0, reputation: 3 } },
  { id: 'rnd', icon: '🔬', title: 'R&D 대폭 확대', desc: '1년간 이익률이 낮아지지만, 이후 점유율과 이익률이 좋아집니다.',
    effects: { margin: { pp: -1.0, months: 12 }, morale: 6 } },
  { id: 'restructure', icon: '🏭', title: '구조조정', desc: '인력과 사업을 줄여 비용을 낮춥니다. 당장은 퇴직금으로 현금이 나가지만, 이후 3년간 이익률이 올라 1년 안팎이면 회수합니다. 사기와 평판은 떨어집니다.', big: true,
    effects: { cash: -1.0, margin: { pp: 1.2, months: 36 }, morale: -18, reputation: -8, sentiment: 4 } },
  { id: 'payout', icon: '💰', title: '특별 주주환원', desc: '대규모 자사주 소각입니다. 주가와 주주 신뢰가 오르고 현금이 줄어듭니다.', big: true,
    effects: { buyback: 2, sentiment: 7, shareholder: 10 } },
  { id: 'equity', icon: '📈', title: '유상증자', desc: '새 주식을 발행해 자본을 늘립니다. 부채비율이 내려가지만 지분 희석으로 주가가 떨어집니다.', big: true,
    effects: { issueEquity: 4, sentiment: -8, shareholder: -6 } },
  { id: 'offshore', icon: '🌏', title: '해외 생산기지 이전', desc: '원가가 내려가지만 평판과 사기가 떨어집니다. 1년 뒤부터 효과가 납니다.',
    effects: { cash: -0.8, reputation: -8, morale: -10 } },
  { id: 'compliance', icon: '⚖️', title: '준법경영 강화', desc: '준법감시 조직과 외부 감시를 강화합니다. 비용이 들지만 숨은 법률·회계 리스크가 크게 줄어듭니다.',
    effects: { cash: -0.15, reputation: 5, risk: -30, legal: -40 } },
];
export const POLICY_PER_YEAR = 4; // 분기에 한 번꼴

// ---------- 수시 뉴스: 회사에 터지는 호재·악재·사법 리스크 (매달 35%) ----------
// tone: good / bad / legal
export const FLASH = [
  { id: 'N1', tone: 'good', title: '대형 수주 공시', text: '해외 고객사와 대규모 공급 계약을 맺었다. 공시 직후 주가가 뛰었다.', effects: { share: 0.5, sentiment: 3 } },
  { id: 'N2', tone: 'good', title: '신제품 대박', text: '새로 내놓은 제품이 입소문을 타며 품절 행진이다.', effects: { share: 0.6, sentiment: 2, reputation: 3 } },
  { id: 'N3', tone: 'good', title: '목표주가 줄상향', text: '증권사들이 일제히 목표주가를 올렸다.', effects: { sentiment: 3, shareholder: 3 } },
  { id: 'N4', tone: 'good', title: '정부 국책과제 선정', text: '정부 대형 국책과제의 주관사로 선정됐다.', effects: { reputation: 4, sentiment: 2 } },
  { id: 'N5', tone: 'good', title: '경쟁사 악재', text: '경쟁사에 대형 리콜이 터졌다. 반사이익이 기대된다.', effects: { share: 0.5, sentiment: 1.5 } },
  { id: 'N6', tone: 'good', title: '일하기 좋은 기업 1위', text: '취업준비생 선호 기업 조사에서 1위에 올랐다.', effects: { morale: 5, reputation: 4 } },
  { id: 'N7', tone: 'good', title: 'ESG 등급 상향', text: 'ESG 평가에서 최고 등급을 받았다. 연기금 매수세가 들어온다.', effects: { shareholder: 4, sentiment: 1.5 } },
  { id: 'N8', tone: 'good', title: '특허 소송 승소', text: '해외 경쟁사와의 특허 소송에서 이겼다. 로열티 수입이 생긴다.', effects: { cash: 0.1, sentiment: 2 } },
  { id: 'N9', tone: 'bad', title: '공장 화재', text: '주력 공장에서 불이 났다. 인명 피해는 없지만 생산 차질이 불가피하다.', effects: { cash: -0.2, share: -0.6, sentiment: -3 }, trigger: 'police', why: '화재 원인을 두고 경찰이 안전관리 책임을 수사합니다.' },
  { id: 'N10', tone: 'bad', title: '핵심 임원 경쟁사행', text: '사업부를 이끌던 핵심 임원이 경쟁사로 옮겼다.', effects: { morale: -5, sentiment: -1.5 } },
  { id: 'N11', tone: 'bad', title: '고객정보 해킹', text: '해킹으로 고객 정보가 유출됐다. 과징금과 소송이 예상된다.', effects: { cash: -0.1, reputation: -7, legal: 5 }, trigger: 'hearing', why: '개인정보 유출 사태로 국회가 대표이사를 부릅니다.' },
  { id: 'N12', tone: 'bad', title: '품질 결함 의혹', text: '주력 제품에 결함이 있다는 소비자 제보가 잇따른다.', effects: { reputation: -5, share: -0.4, sentiment: -2 }, trigger: 'hearing', why: '소비자 피해가 커지자 국회 상임위가 대표이사를 증인으로 채택했습니다.' },
  { id: 'N13', tone: 'bad', title: '목표주가 하향', text: '대형 증권사가 "성장 둔화"를 이유로 목표주가를 내렸다.', effects: { sentiment: -3, shareholder: -2 } },
  { id: 'N14', tone: 'bad', title: '오너 일가 구설', text: '오너 일가의 갑질 논란이 터졌다. 회사로 불똥이 튄다.', effects: { reputation: -6, sentiment: -1.5 }, trigger: 'hearing', why: '갑질 논란이 정치권으로 번져 국회가 대표이사를 부릅니다.' },
  { id: 'N15', tone: 'bad', title: '대형 거래처 이탈', text: '오랜 거래처가 경쟁사로 공급선을 바꿨다.', effects: { share: -0.8, sentiment: -2 } },
  { id: 'N16', tone: 'bad', title: '산업재해 사망사고', text: '협력업체 직원이 작업 중 숨졌다. 중대재해처벌법 수사가 시작될 수 있다.', effects: { reputation: -8, morale: -5, legal: 12 }, trigger: 'police', why: '중대재해처벌법 위반 여부를 두고 경찰과 고용노동부가 수사에 나섭니다.' },
  { id: 'N17', tone: 'legal', title: '공정위 현장조사', text: '공정거래위원회가 하도급 거래를 문제 삼아 본사를 찾아왔다.', effects: { reputation: -3, legal: 10 } },
  { id: 'N18', tone: 'legal', title: '국세청 세무조사', text: '국세청이 비정기 세무조사에 들어왔다. 추징금이 나올 수 있다.', effects: { cash: -0.1, legal: 6 } },
  { id: 'N19', tone: 'legal', title: '내부고발', text: '퇴사한 직원이 회사의 부당 행위를 언론에 제보했다.', effects: { reputation: -5, legal: 12 }, trigger: 'police', why: '제보 내용을 두고 경찰이 내사에 들어갔습니다.' },
  { id: 'N20', tone: 'legal', title: '금감원 감리 착수', text: '금융감독원이 회계 처리에 대한 감리에 들어갔다.', effects: { sentiment: -2, legal: 8, risk: 5 } },
  { id: 'N21', tone: 'legal', title: '노동부 특별근로감독', text: '고용노동부가 장시간 근로 의혹으로 특별근로감독을 시작했다.', effects: { morale: -3, reputation: -3, legal: 6 } },
];
// 억까·억빠: 실적과 상관없이 주가만 크게 움직인다 (capJump: 즉시 주가 변화율)
FLASH.push(
  { id: 'K1', tone: 'bad', title: '동명 회사 악재에 동반 폭락', text: '이름이 비슷한 코스닥 회사의 상장폐지 소식에 우리 주가까지 덩달아 빠졌다. 해명 공시를 냈지만 늦었다.', effects: { capJump: -0.08, sentiment: -1 } },
  { id: 'K2', tone: 'bad', title: '해외 공매도 리포트', text: '해외 공매도 펀드가 "회계가 수상하다"는 보고서를 냈다. 근거는 약하지만 주가는 먼저 반응했다.', effects: { capJump: -0.12, shareholder: -3 } },
  { id: 'K3', tone: 'bad', title: '지수 편출', text: '글로벌 지수 정기 변경에서 우리 회사가 빠졌다. 지수를 따라가는 자금이 기계적으로 팔고 나간다.', effects: { capJump: -0.07 } },
  { id: 'K4', tone: 'bad', title: '대주주 블록딜', text: '대주주 측이 장 마감 뒤 지분 일부를 대량으로 팔았다. 물량 부담에 주가가 밀렸다.', effects: { capJump: -0.06, board: -2 } },
  { id: 'K5', tone: 'bad', title: '증권사 리포트 오류', text: '대형 증권사가 실적 숫자를 잘못 적은 리포트를 냈다. 정정됐지만 이미 주가는 빠진 뒤였다.', effects: { capJump: -0.05 } },
  { id: 'K6', tone: 'good', title: '개미들의 밈 주식 열풍', text: '온라인 커뮤니티에서 우리 회사가 "저평가 우량주"로 입소문이 났다. 개인 매수세가 몰린다.', effects: { capJump: 0.12, sentiment: 2 } },
  { id: 'K7', tone: 'good', title: 'AI 수혜주로 오인', text: '사업 연관성이 적은데도 "AI 수혜주"로 묶이며 주가가 급등했다. 회사는 조용히 지켜보는 중이다.', effects: { capJump: 0.1 } },
  { id: 'K8', tone: 'good', title: '해외 유명 투자자 지분 매입', text: '해외 유명 투자자가 우리 지분 5%를 샀다고 공시했다. 시장이 열광했다.', effects: { capJump: 0.09, shareholder: 4 } },
  { id: 'K9', tone: 'good', title: '글로벌 지수 편입', text: '글로벌 지수에 새로 편입됐다. 지수를 따라가는 자금이 들어온다.', effects: { capJump: 0.07, shareholder: 2 } },
);
export const FLASH_CHANCE = 0.4;

// ---------- 증시 활황 (1년 반에 한 번꼴) ----------
export const RALLIES = [
  { id: 'R1', title: '증시 활황', text: '외국인과 개인 자금이 몰리며 코스피가 연일 신고가를 쓰고 있다.', rise: 15, months: 3, econ: 0.3 },
  { id: 'R2', title: '외국인 순매수 랠리', text: '외국인이 한국 대형주를 대거 사들이고 있다.', rise: 10, months: 2 },
  { id: 'R3', title: '금리 인하 기대', text: '중앙은행이 금리 인하를 시사했다. 주식시장에 돈이 들어온다.', rise: 9, months: 2, baseRate: -0.25 },
  { id: 'R4', title: '밸류업 정책 훈풍', text: '정부의 주주가치 제고 정책에 저평가 대형주가 재평가받고 있다.', rise: 12, months: 3 },
];

// ---------- 경영 성과 (한 번씩) ----------
export const MILESTONES = [
  { id: 'share20', title: '시장점유율 20% 돌파', text: '점유율이 처음으로 20%를 넘었다. 업계가 우리를 다시 보기 시작했다.' },
  { id: 'lead', title: '업계 1위 등극!', text: '점유율 25%를 넘어 업계 1위에 올랐다. 전 직원에게 축하 메시지가 돌았다.' },
  { id: 'top10', title: '코스피 시총 10위권 진입', text: '시가총액 순위가 10위 안으로 들어왔다.' },
  { id: 'top5', title: '코스피 시총 5위권 진입', text: '국내 증시를 대표하는 다섯 회사 중 하나가 됐다.' },
  { id: 'top1', title: '코스피 시가총액 1위!', text: '대한민국에서 가장 비싼 회사가 됐다.' },
  { id: 'double', title: '시가총액 2배 달성', text: '취임 때보다 회사 가치가 두 배가 됐다.' },
  { id: 'record', title: '사상 최대 실적', text: '연간 영업이익이 회사 역사상 최고를 기록했다.' },
];

// ---------- 경영권 분쟁 (공시 → 의결권 확보전 → 임시주총 표대결) ----------
// our/their: 의결권 지분 %p 변화, end: 분쟁을 그 자리에서 끝냄
export const CONTESTS = {
  hostile: {
    title: '적대적 M&A', icon: '🦈', their: 24,
    notice: '사모펀드가 우리 지분을 몰래 사 모아 20%를 넘겼다고 공시했습니다. 경영권을 가져가겠다고 선언했습니다.',
    open: [
      { label: '백기사(우호 기업)에게 지분 매입을 요청한다', our: 9, effects: { board: -2 }, result: '오랜 거래처가 백기사로 나서 지분을 사들였다.' },
      { label: '주가를 끌어올려 인수 비용을 높인다 (자사주 매입)', their: -4, effects: { buyback: 1.2, sentiment: 3 }, result: '주가가 오르자 상대의 추가 매집이 버거워졌다.' },
      { label: '지분을 웃돈 주고 되사 준다 (그린메일)', end: 'paid', effects: { cash: -1.5, reputation: -10, shareholder: -10 }, result: '돈으로 상대를 돌려보냈다. "회삿돈으로 경영권을 샀다"는 비판이 쏟아졌다.' },
    ],
  },
  minority: {
    title: '소액주주 연대', icon: '✊', their: 14,
    notice: '배당도 소각도 없이 주가만 빠지자 소액주주들이 지분을 모아 대표이사 해임안을 임시주총에 올리겠다고 합니다.',
    open: [
      { label: '배당 확대와 자사주 소각을 약속한다', our: 8, effects: { buyback: 0.8, shareholder: 10, sentiment: 3 }, result: '주주환원 약속에 연대의 기세가 한풀 꺾였다.' },
      { label: '연대 대표를 직접 만난다', our: 4, effects: { shareholder: 4 }, result: '대화 창구가 열렸다. 다만 요구는 여전하다.' },
      { label: '무시한다', their: 6, effects: { shareholder: -6 }, result: '연대 지분이 빠르게 불어나고 있다.' },
    ],
  },
  family: {
    title: '형제의 난', icon: '⚔️', their: 18,
    notice: '동생이 우호 주주들을 모아 "형은 경영에서 물러나라"며 임시주총 소집을 청구했습니다.',
    open: [
      { label: '계열사 하나를 넘기고 화해한다', end: 'deal', effects: { cash: -0.4, board: -6 }, result: '피를 나눈 사이의 싸움은 계열사 하나로 일단락됐다.' },
      { label: '어머니와 친척들의 지지를 모은다', our: 7, effects: { reputation: -2 }, result: '집안 어른들이 형 편에 섰다.' },
      { label: '정면 대결을 선언한다', our: 2, their: 2, effects: { reputation: -5, sentiment: -2 }, result: '"재벌가 진흙탕 싸움" 기사가 쏟아졌다.' },
    ],
  },
};
export const CONTEST_FIGHT = [
  { label: '기관투자자들을 찾아가 설득한다', our: 6, effects: { cash: -0.02 }, result: '연기금과 운용사들을 돌며 경영 계획을 설명했다.' },
  { label: '의결권 위임장 대결에 돈을 쓴다', our: 5, effects: { cash: -0.08 }, result: '전문 대행사를 써서 소액주주 위임장을 모았다.' },
  { label: '여론전에 나선다', ourByRep: true, effects: { reputation: 2 }, result: '언론 인터뷰로 "회사를 지키겠다"는 메시지를 냈다.' },
];

// ---------- 3단계: 혐의와 청문회 질의응답 ----------
// 어떤 선택이 어떤 혐의가 되나 (사건 id 또는 선택지 문구로 판별)
export const CHARGES = [
  { test: (ev, c) => ev.id === 'C5' || ev.id === 'D3' || /몰아/.test(c.label), name: '업무상 배임', law: '형법 · 특정경제범죄법' },
  { test: (ev, c) => (c.effects?.inflate || 0) > 0, name: '분식회계', law: '외부감사법 위반' },
  { test: (ev, c) => ['E10', 'B11', 'I6'].includes(ev.id), name: '하도급 갑질', law: '공정거래법 위반' },
  { test: (ev, c) => ev.id === 'I7' && /조용히/.test(c.label), name: '뇌물 공여 의혹', law: '형법' },
  { test: (ev, c) => /덮|조용히 처리|정리하라고/.test(c.label), name: '증거인멸·은폐', law: '형법' },
  { test: (ev, c) => ev.id === 'D4' && /따른다/.test(c.label), name: '대주주 지시에 따른 배임', law: '상법 · 형법' },
];
export const HEARING_Q = {
  default: ['"회사 돈이 엉뚱한 곳으로 흘러갔다는 제보가 있습니다. 알고 계셨습니까?"', '"결재 서류에 대표님 서명이 있습니다. 직접 지시하셨죠?"', '"이번 일에 책임지실 생각이 있습니까?"'],
  '업무상 배임': ['"대주주 계열사에 일감을 몰아준 것, 회사에 손해인 거 모르셨습니까?"', '"이사회 회의록에 대표님 발언이 그대로 남아 있습니다. 직접 지시하셨죠?"', '"소액주주들이 입은 손해는 어떻게 책임지실 겁니까?"'],
  '분식회계': ['"매출을 부풀렸다는 내부 이메일이 공개됐습니다. 보고받으셨습니까?"', '"감사인에게 자료를 숨기라고 지시하셨습니까?"', '"투자자들을 속인 겁니다. 사과하실 생각 없습니까?"'],
  '하도급 갑질': ['"협력업체 단가를 일방적으로 깎으셨죠?"', '"판촉비를 떠넘긴 증거가 공정위에 넘어갔습니다. 인정하십니까?"', '"협력업체 사장님들 앞에서 사과하실 수 있습니까?"'],
  '중대재해처벌법 위반': ['"안전 예산을 줄이라고 지시하셨다는 증언이 있습니다."', '"사고 전 위험 보고를 받고도 묵살하셨습니까?"', '"유가족께 뭐라고 하시겠습니까?"'],
  '개인정보보호법 위반': ['"보안 투자를 계속 미뤘다는 내부 문건이 있습니다."', '"유출 사실을 알고도 신고를 늦추셨습니까?"', '"피해 고객 보상은 어떻게 하실 겁니까?"'],
};
export const HEARING_A = [
  { k: 'admit', label: '인정한다', hint: '혐의가 무거워지지만 평판은 지킵니다' },
  { k: 'deny', label: '부인한다', hint: '증거가 있으면 위증 고발로 번질 수 있습니다' },
  { k: 'dunno', label: '"기억나지 않습니다"', hint: '반복하면 동행명령·국정조사로 커집니다' },
  { k: 'attack', label: '역공한다', hint: '통하면 여론이 뒤집히고, 아니면 역풍' },
];
// 회장(대주주)이 대표 해임을 시도 (영입·사원 출신, 회장 신임이 바닥일 때)
CONTESTS.chair = {
  title: '회장의 해임 시도', icon: '🏛️', their: 30,
  notice: '회장이 이사회 소집을 요구했습니다. "대표를 교체하겠다"며 대주주 지분 30%를 앞세워 임시주총 표대결을 예고했습니다.',
  open: [
    { label: '회장을 찾아가 무릎을 꿇는다', end: 'deal', effects: { chair: 25, reputation: -6, shareholder: -3 }, result: '자존심을 접었다. 회장은 "이번만"이라며 물러섰다.' },
    { label: '소액주주와 기관에 직접 호소한다', our: 8, effects: { shareholder: 4 }, result: '"대주주의 사유화를 막아 달라"는 호소가 기관들의 마음을 움직이기 시작했다.' },
    { label: '회장의 부당 지시를 폭로한다', our: 5, their: -3, effects: { reputation: 4, legal: 4 }, result: '언론이 회장의 지시 내용을 보도했다. 판이 흔들렸다.' },
  ],
};
