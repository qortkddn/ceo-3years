// 2단계: 활동마다 다른 후속 결과 — 수치는 전부 TEMP(게임 설정값)
// w: 기본 가중치(상황에 따라 엔진에서 조정), good: 좋은 결과면 바로 반영, 나쁜 결과는 respond 중에서 대응을 고른다
export const OUTCOMES = {
  marketing: { from: '공격적 마케팅', list: [
    { tier: '대박', w: 0.15, good: true, text: '광고가 온라인 밈이 됐다. 패러디가 쏟아지고 매출이 폭발했다.', effects: { share: 1.8, reputation: 5, sentiment: 4 } },
    { tier: '성공', w: 0.4, good: true, text: '브랜드 인지도가 확실히 올랐다. 신규 고객이 꾸준히 늘고 있다.', effects: { share: 0.8, reputation: 2 } },
    { tier: '실패', w: 0.3, text: '광고비만 쓰고 효과는 금방 사라졌다. "돈 낭비"라는 내부 비판이 나온다.', effects: { sentiment: -2, morale: -3 },
      respond: [
        { label: '마케팅 임원을 교체한다', effects: { morale: -2, board: 3 }, result: '책임을 물었다. 이사회는 단호한 대응을 반겼다.' },
        { label: '타깃을 좁혀 한 번 더 집행한다', effects: { cash: -0.2 }, gamble: { p: 0.45, win: { share: 0.8 }, winText: '두 번째 캠페인은 제대로 먹혔다.', loseText: '또 헛돈을 썼다.' }, result: '' },
        { label: '그대로 접는다', effects: {}, result: '조용히 캠페인을 접었다.' },
      ] },
    { tier: '역풍', w: 0.15, text: '광고 모델의 과거 논란이 터졌다. "그 모델 쓰는 회사 불매"가 확산된다.', effects: { share: -1.2, reputation: -10, sentiment: -3 },
      respond: [
        { label: '즉시 광고를 내리고 사과한다', effects: { cash: -0.1 }, scale: 0.5, extra: { reputation: 4 }, result: '빠른 사과에 불매 열기가 식었다.' },
        { label: '모델과의 계약을 해지하고 위약금 소송을 건다', effects: { cash: -0.05 }, scale: 0.7, result: '"회사도 피해자"라는 여론이 일부 생겼다.' },
        { label: '모델을 감싼다', effects: { reputation: -4 }, scale: 1, result: '"회사도 한통속"이라는 비판이 쏟아졌다.' },
      ] },
  ] },
  rnd: { from: 'R&D 대폭 확대', list: [
    { tier: '대박', w: 0.2, good: true, text: '핵심 특허를 따냈다. 경쟁사들이 로열티를 내고 기술을 쓰겠다고 줄을 섰다.', effects: { share: 1.5, margin: { pp: 1.2, months: 36 }, cash: 0.2, sentiment: 5 } },
    { tier: '성공', w: 0.4, good: true, text: '확대한 R&D가 신제품 파이프라인으로 이어졌다.', effects: { share: 1, margin: { pp: 0.6, months: 36 } } },
    { tier: '지연', w: 0.25, text: '개발 일정이 계속 밀리고 있다. 연구소는 "1년만 더"를 외친다.', effects: { sentiment: -2 },
      respond: [
        { label: '1년 더 믿고 기다린다', effects: { cash: -0.3 }, gamble: { p: 0.55, win: { share: 1, margin: { pp: 0.6, months: 24 } }, winText: '기다린 보람이 있었다. 결과물이 나왔다.', loseText: '1년을 더 줬지만 끝내 결과가 없었다.' }, result: '' },
        { label: '프로젝트를 접고 인력을 재배치한다', effects: { morale: -4, sentiment: 1 }, result: '미련 없이 정리했다. 연구원들은 실망했다.' },
        { label: '외부 스타트업 기술을 사 온다', effects: { cash: -0.5, share: 0.6 }, result: '시간을 돈으로 샀다.' },
      ] },
    { tier: '역풍', w: 0.15, text: '핵심 연구원들이 경쟁사로 옮기면서 개발 자료까지 빠져나간 정황이 나왔다.', effects: { share: -1, morale: -6, sentiment: -3 },
      respond: [
        { label: '기술 유출로 형사 고소한다', effects: { cash: -0.05, reputation: 2 }, scale: 0.6, result: '수사가 시작되자 경쟁사가 해당 기술 사용을 멈췄다.' },
        { label: '남은 연구원 처우를 대폭 올린다', effects: { margin: { pp: -0.4, months: 24 }, morale: 8 }, scale: 0.8, result: '추가 이탈은 막았다.' },
        { label: '조용히 넘어간다', effects: {}, scale: 1, result: '경쟁사가 비슷한 제품을 먼저 냈다.' },
      ] },
  ] },
  launch: { from: '신제품 출시', list: [
    { tier: '대박', w: 0.2, good: true, text: '품절 대란이다. 중고 거래 가격이 정가를 넘었다.', effects: { share: 2, sentiment: 6, reputation: 4 } },
    { tier: '성공', w: 0.4, good: true, text: '무난하게 팔리고 있다. 기존 고객의 재구매가 많다.', effects: { share: 0.8, sentiment: 2 } },
    { tier: '실패', w: 0.25, text: '반응이 미지근하다. 창고에 재고가 쌓이고 있다.', effects: { margin: { pp: -0.5, months: 6 }, sentiment: -2 },
      respond: [
        { label: '할인 판매로 재고를 턴다', effects: { margin: { pp: -0.6, months: 3 } }, result: '손해를 보고 재고를 정리했다.' },
        { label: '개선판을 빠르게 낸다', effects: { cash: -0.3 }, gamble: { p: 0.45, win: { share: 1 }, winText: '개선판이 입소문을 탔다.', loseText: '개선판도 시장을 돌리지 못했다.' }, result: '' },
        { label: '재고 평가손실 인식을 미룬다', effects: { inflate: 0.3, risk: 12 }, result: '숫자는 지켰다. 감사인이 재고를 볼 것이다.' },
      ] },
    { tier: '역풍', w: 0.15, text: '신제품에서 안전 결함이 발견됐다. 리콜 요구가 빗발친다.', effects: { share: -1.2, reputation: -10, sentiment: -4, legal: 8 },
      respond: [
        { label: '전량 자발적 리콜', effects: { cash: -0.6, reputation: 5 }, scale: 0.4, result: '비용은 컸지만 "책임지는 회사"라는 평가를 받았다.' },
        { label: '문제 로트만 회수', effects: { cash: -0.2 }, scale: 0.8, result: '"찔끔 리콜"이라는 비판이 나왔다.' },
        { label: '결함을 부인한다', effects: { legal: 10 }, scale: 1, result: '정부가 강제 리콜 조사에 들어갔다.' },
      ] },
  ] },
  newbiz: { from: '신사업 투자', list: [
    { tier: '대성공', w: 0.2, good: true, text: '신사업이 제2의 주력이 됐다. 시장이 회사를 다시 평가하기 시작했다.', effects: { share: 2.5, margin: { pp: 1.2, months: 36 }, sentiment: 10 } },
    { tier: '안착', w: 0.35, good: true, text: '신사업이 궤도에 올랐다. 새 매출원이 생겼다.', effects: { share: 1.2, margin: { pp: 0.5, months: 36 }, sentiment: 3 } },
    { tier: '지지부진', w: 0.3, text: '신사업이 2년째 적자다. 이사회에서 "언제까지 돈을 넣을 거냐"는 말이 나왔다.', effects: { board: -5, sentiment: -3 },
      respond: [
        { label: '추가 투자로 끝까지 간다', effects: { cash: -1, board: -3 }, gamble: { p: 0.4, win: { share: 1.5, margin: { pp: 0.6, months: 36 }, sentiment: 6 }, winText: '뚝심이 통했다. 마침내 흑자로 돌아섰다.', loseText: '끝내 흑자를 내지 못하고 손상차손을 인식했다.' }, result: '' },
        { label: '전략적 파트너에 지분을 판다', effects: { cash: 1, share: 0.4 }, result: '부담을 나누고 일부를 회수했다.' },
        { label: '철수하고 손상을 인식한다', effects: { cash: -0.4, sentiment: 2, board: 4 }, result: '빠른 철수 결정에 시장은 안도했다.' },
      ] },
    { tier: '실패', w: 0.15, text: '신사업이 실패로 끝났다. 투자금 상당 부분을 손상 처리해야 한다.', effects: { cash: -1.2, sentiment: -6, board: -6 },
      respond: [
        { label: '책임을 지고 성과급을 반납한다', effects: { reputation: 4, board: 4 }, scale: 0.9, result: '대표가 먼저 책임지는 모습에 여론이 누그러졌다.' },
        { label: '담당 사업부장을 경질한다', effects: { morale: -4, board: 2 }, scale: 0.9, result: '책임을 아래로 돌렸다는 말도 나왔다.' },
        { label: '"실패에서 배웠다"며 정면 돌파', effects: {}, scale: 1, result: '' , gamble: { p: 0.5, win: { reputation: 5 }, winText: '솔직한 설명이 오히려 신뢰를 얻었다.', loseText: '"반성이 없다"는 비판을 받았다.' } },
      ] },
  ] },
  mna: { from: '경쟁사 인수', list: [
    { tier: '시너지', w: 0.25, good: true, text: '인수 시너지가 예상보다 크다. 원가가 줄고 영업망이 합쳐졌다.', effects: { share: 1.5, margin: { pp: 1, months: 36 }, sentiment: 6 } },
    { tier: '순항', w: 0.35, good: true, text: '통합이 순조롭게 진행되고 있다.', effects: { margin: { pp: 0.4, months: 24 } } },
    { tier: '문화 충돌', w: 0.25, text: '인수한 회사 직원들이 "점령군"에 반발하며 핵심 인력이 줄줄이 떠난다.', effects: { share: -1, morale: -8 },
      respond: [
        { label: '인수 회사에 독립 경영을 보장한다', effects: { margin: { pp: -0.3, months: 24 } }, scale: 0.5, result: '이탈은 멈췄지만 통합 효과는 줄었다.' },
        { label: '잔류 보너스를 준다', effects: { cash: -0.2 }, scale: 0.5, result: '돈으로 시간을 벌었다.' },
        { label: '밀어붙인다', effects: {}, scale: 1, result: '통합은 빨랐지만 사람을 잃었다.' },
      ] },
    { tier: '분식 발견', w: 0.15, text: '인수한 회사의 장부에서 숨겨진 부채가 나왔다. 실사에서 놓친 것이다.', effects: { cash: -1, sentiment: -6, reputation: -4 },
      respond: [
        { label: '매도인에게 손해배상을 청구한다', effects: { cash: -0.05 }, gamble: { p: 0.6, win: { cash: 0.7 }, winText: '소송에서 이겨 상당액을 돌려받았다.', loseText: '계약서 문구 때문에 돌려받지 못했다.' }, scale: 1, result: '' },
        { label: '즉시 공시하고 손상을 반영한다', effects: { sentiment: 2 }, scale: 1, result: '투명한 처리에 시장은 오히려 안도했다.' },
        { label: '조용히 정리한다', effects: { inflate: 0.5, risk: 18 }, scale: 0.6, result: '숫자는 숨겼다. 감사인이 볼 것이다.' },
      ] },
  ] },
  restructure: { from: '구조조정', list: [
    { tier: '체질 개선', w: 0.35, good: true, text: '구조조정 1년, 비용 구조가 확 달라졌다. 퇴직금 지출을 이미 회수했다.', effects: { margin: { pp: 0.5, months: 24 }, sentiment: 3 } },
    { tier: '예정대로', w: 0.4, good: true, text: '구조조정이 계획대로 마무리됐다.', effects: { sentiment: 1 } },
    { tier: '부당해고 소송', w: 0.15, text: '퇴직자들이 부당해고 집단소송을 냈다. 노동위원회도 들여다본다.', effects: { reputation: -6, legal: 6 },
      respond: [
        { label: '합의금을 주고 끝낸다', effects: { cash: -0.15 }, scale: 0.4, result: '조용히 정리했다.' },
        { label: '끝까지 다툰다', effects: {}, gamble: { p: 0.5, win: { reputation: 2 }, winText: '법원이 회사 손을 들어줬다.', loseText: '패소해 복직과 임금 지급 판결을 받았다.' }, scale: 1, result: '' },
      ] },
    { tier: '인재 이탈', w: 0.1, text: '남아 있던 핵심 인재들마저 "다음은 나"라며 이직하고 있다.', effects: { morale: -10, share: -0.6 },
      respond: [
        { label: '추가 감원은 없다고 공개 약속한다', effects: { morale: 6, board: -2 }, scale: 0.6, result: '불안이 조금 가라앉았다.' },
        { label: '그대로 간다', effects: {}, scale: 1, result: '이탈이 이어졌다.' },
      ] },
  ] },
  offshore: { from: '해외 생산기지 이전', list: [
    { tier: '원가 절감', w: 0.5, good: true, text: '해외 생산기지가 가동돼 원가가 확실히 내려갔다.', effects: { margin: { pp: 1, months: 48 } } },
    { tier: '현지 노사분규', w: 0.2, text: '현지 공장에서 임금 인상을 요구하는 파업이 터졌다.', effects: { share: -0.6, margin: { pp: -0.4, months: 6 } },
      respond: [
        { label: '요구를 들어준다', effects: { margin: { pp: -0.3, months: 24 } }, scale: 0.3, result: '공장이 다시 돌기 시작했다.' },
        { label: '국내 라인으로 물량을 돌린다', effects: { cash: -0.2 }, scale: 0.5, result: '급한 물량은 막았다.' },
      ] },
    { tier: '품질 문제', w: 0.15, text: '해외 공장 제품에서 불량이 잇따른다. "싸구려가 됐다"는 소리가 나온다.', effects: { reputation: -6, share: -0.6 },
      respond: [
        { label: '본사 품질팀을 파견한다', effects: { cash: -0.1 }, scale: 0.4, result: '불량률이 잡혔다.' },
        { label: '그대로 간다', effects: {}, scale: 1, result: '평판이 계속 깎였다.' },
      ] },
    { tier: '정치 리스크', w: 0.15, text: '현지 정부가 외국 기업 규제를 강화했다. 세금과 인허가가 까다로워졌다.', effects: { margin: { pp: -0.5, months: 24 } },
      respond: [
        { label: '현지 정부와 협상한다', effects: { cash: -0.05 }, gamble: { p: 0.5, win: { margin: { pp: 0.4, months: 24 } }, winText: '협상이 잘 풀려 부담이 줄었다.', loseText: '협상은 소득 없이 끝났다.' }, scale: 1, result: '' },
        { label: '제3국으로 다시 옮긴다', effects: { cash: -0.5 }, scale: 0.3, result: '돈은 들었지만 리스크를 피했다.' },
      ] },
  ] },
};
// 결과가 몇 달 뒤 나오나
export const OUTCOME_AFTER = { marketing: 6, rnd: 12, launch: 4, newbiz: 24, mna: 15, restructure: 12, offshore: 12 };
