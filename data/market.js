// 게임 기준 데이터
// SRC = 출처가 있는 숫자 (docs/기준통계.md)
// TEMP = 게임 설정값. 근거 통계가 없으며, 밸런스 시뮬레이션으로 조정할 값

// SRC: 코스피 시가총액 순위, 2026-12-18 장 마감 (factstock.net, 한국거래소 데이터)
// 우선주(삼성전자우) 제외 → 상위 29개사. 회사 이름은 전부 가상.
export const MARKET_SNAPSHOT_DATE = '2026-12-18';
export const RIVALS = [
  // 1·2위는 실제(약 1,041조·895조)가 3위의 10배라 도달이 사실상 불가능 → 게임 밸런스용으로 축소 (TEMP)
  { name: '한결전자', cap: 160 },
  { name: '미르반도체', cap: 125 },
  { name: '누리홀딩스', cap: 93.9 },
  { name: '빛솔배터리', cap: 82.5 },
  { name: '가람전기', cap: 73.0 },
  { name: '온새바이오', cap: 63.7 },
  { name: '다온모터스', cap: 55.4 },
  { name: '한울생명', cap: 52.9 },
  { name: '세움바이오', cap: 49.1 },
  { name: '나래금융', cap: 48.8 },
  { name: '한결물산', cap: 47.9 },
  { name: '새벽금융', cap: 38.8 },
  { name: '누리지주', cap: 38.5 },
  { name: '빛솔에너지', cap: 37.9 },
  { name: '다온기아', cap: 37.6 },
  { name: '다온부품', cap: 37.0 },
  { name: '하늘에어로', cap: 32.3 },
  { name: '두리에너지', cap: 32.3 },
  { name: '하나로금융', cap: 29.7 },
  { name: '바다중공업', cap: 28.9 },
  { name: '가람전자', cap: 26.3 },
  { name: '한울화재', cap: 25.4 },
  { name: '새벽일렉트릭', cap: 23.2 },
  { name: '초록포털', cap: 23.0 },
  { name: '한결SDS', cap: 22.0 },
  { name: '쇠빛홀딩스', cap: 21.7 },
  { name: '푸른해운', cap: 21.5 },
  { name: '우리미래금융', cap: 21.3 },
  { name: '든든금융', cap: 21.2 },
];
export const RANK_LIMIT = RIVALS.length + 1; // 순위표 밖이면 'n위 밖'으로 표시

// SRC: 한국은행 「2025년 연간 기업경영분석」 업종별 표
// margin3y = 매출액영업이익률 2023·2024·2025, pretax = 매출액세전순이익률 2025
// growth = 매출액증가율 2023·2024·2025 평균 (한 해만 쓰면 반도체 호황 해 14.2%가 매년 반복됨)
export const INDUSTRIES = {
  semi: { name: '반도체', margin3y: [-3.0, 8.3, 14.0], pretax: 17.3, debtRatio: 50.0, borrowDep: 14.3, growth: (-14.5 + 19.6 + 14.2) / 3 },
  auto: { name: '자동차', margin3y: [5.5, 5.9, 4.3], pretax: 5.0, debtRatio: 69.6, borrowDep: 14.8, growth: (15.3 + 2.0 + 1.7) / 3 },
  retail: { name: '유통', margin3y: [2.8, 2.8, 2.9], pretax: 3.0, debtRatio: 114.1, borrowDep: 25.5, growth: (-2.1 + 2.9 + 5.4) / 3 },
  it: { name: 'IT 플랫폼', margin3y: [4.8, 5.0, 5.3], pretax: 6.5, debtRatio: 86.6, borrowDep: 20.2, growth: (4.5 + 4.6 + 5.6) / 3 },
  consumer: { name: '소비재', margin3y: [3.8, 3.8, 4.0], pretax: 2.5, debtRatio: 103.5, borrowDep: 32.8, growth: (1.6 + 2.3 + 4.0) / 3 },
};

// SRC: 전산업 분위수 (2025) — 게이지 눈금
export const QUARTILES = {
  opMargin: { q1: -8.0, median: 2.4, q3: 9.1 },
  debtRatio: { q1: 27.4, median: 116.1, q3: 713.3 },
};

// SRC: 코스피 12개월 선행 PER — 반도체 약 4~6배, 반도체 제외 약 8~13배, 10년 평균 약 10배
// (미래에셋증권·현대차증권·신한투자증권 리포트, 2026). PBR 반도체 제외 약 1.0~1.2배
// 게임에서는 중간값을 쓴다
export const VALUATION = {
  per: { semi: 6, default: 10 },
  pbr: 1.1,
};

// SRC: 무보증 회사채 3년물 금리 (뉴스토마토·머니투데이·딜사이트, 2026)
// 게임 금리 = 기준금리 + 가산금리. 기준금리 3.0% (딜사이트 2026.10 기사 기준)
export const BASE_RATE = 3.0;
export const RATINGS = [
  { grade: 'AA', spread: 1.4, bond: true },   // AA- 약 4.4%
  { grade: 'A', spread: 2.2, bond: true },    // A0 약 5.0%
  { grade: 'BBB', spread: 5.8, bond: true },  // BBB+ 7.8% ~ BBB- 10.1%
  { grade: 'BB', spread: 9.0, bond: false },  // TEMP: 금리 자료 없음, 회사채 발행 불가
  { grade: 'B', spread: null, bond: false },  // 신규 조달 불가
];

// SRC: 업종별 시작 시총(조원) — 그 업종 대표 상장사의 실제 규모
//   자동차 37.6 : 코스피 16위 자동차 기업 (2026-12-18)
//   IT 플랫폼 23.0 : 코스피 25위 포털 기업 (2026-12-18)
//   소비재 20.2 : 코스피 30위 소비재 기업 (2026-11-05, jusiknara)
//   유통 2.4 : 유통 상장사 시총 1위 편의점 기업 (2026-12-16, 한스경제)
//   반도체 29.0 : 게임 설정 — 순위표 20위권 (실제 반도체 대표주는 1·2위라 그대로 쓸 수 없음) [TEMP]
export const START_CAP = { semi: 29.0, auto: 37.6, it: 23.0, consumer: 20.2, retail: 2.4 };

// SRC: 법인세 최고세율 25% (2025년 개정, 2026년 시행) — 게임에서는 단순화해 일괄 적용
export const TAX_RATE = 0.25;

// TEMP: 게임 설정값
export const TEMP = {
  startShare: 15,         // 시작 시장점유율(%)
  cashToAssets: 0.10,     // 시작 현금 / 총자산
  sharesOut: 2.9e8,       // 발행주식수 — 시작 주가가 업종과 관계없이 10만원이 되도록 보정
  startCapForPrice: 29.0,
  minCashToAssets: 0.04,  // 현금이 총자산의 이 비율 아래로 떨어지면 자금 조달 안건
  retireAge: 70,
  startAge: { owner: 45, hired: 55, insider: 57 },
};

export const ORIGINS = {
  owner: {
    name: '오너 일가', desc: '3세 경영인. 이사회는 내 편이지만 소액주주의 시선이 차갑다.',
    // TEMP: 시작 게이지(0~100)와 우호 지분(%)
    gauges: { shareholder: 45, board: 75, morale: 50, reputation: 40 }, friendlyStake: 20,
  },
  hired: {
    name: '외부 영입', desc: '시장이 기대하는 전문경영인. 지분이 없어 대주주 눈 밖에 나면 끝.',
    gauges: { shareholder: 65, board: 50, morale: 45, reputation: 60 }, friendlyStake: 0,
  },
  insider: {
    name: '사원 출신', desc: '평사원에서 대표까지. 직원들은 믿지만, 시장은 아직 모른다.',
    gauges: { shareholder: 45, board: 55, morale: 75, reputation: 55 }, friendlyStake: 0,
  },
};

// ---------- 국가 경제 민감도 (TEMP: 방향은 업종 특성에서, 크기는 게임 설정값) ----------
// econ: 국가 경기, fx: 원화 약세(+) / 강세(-), cons: 소비심리
export const MACRO = {
  semi: { econ: 0.4, fx: 1.0, cons: 0.2, note: '수출 비중이 커서 원화 약세일 때 유리합니다. 국내 소비심리 영향은 작습니다.' },
  auto: { econ: 0.6, fx: 0.8, cons: 0.5, note: '수출이 많아 원화 약세가 유리하고, 내수 판매는 소비심리를 탑니다.' },
  retail: { econ: 0.5, fx: -0.5, cons: 1.0, note: '내수 장사라 소비심리가 가장 중요합니다. 수입 상품이 많아 원화 강세가 유리합니다.' },
  it: { econ: 0.4, fx: 0.0, cons: 0.5, note: '환율 영향은 거의 없습니다. 경기가 나빠지면 광고·결제 매출이 줄어듭니다.' },
  consumer: { econ: 0.4, fx: -0.6, cons: 1.0, note: '소비심리가 좋을 때 잘 팔리고, 원재료를 수입하니 원화 강세일 때 유리합니다.' },
};
export const STANCES = [
  { v: -2, label: '매우 보수적', short: '매우 보수' },
  { v: -1, label: '보수적', short: '보수' },
  { v: 0, label: '균형', short: '균형' },
  { v: 1, label: '공격적', short: '공격' },
  { v: 2, label: '매우 공격적', short: '매우 공격' },
];
export const STANCE_COOLDOWN = 3;
