// 사건 데이터 2차 (docs/사건문안.md 나머지) — 효과 수치는 전부 TEMP
// 추가 키
//   cond   : 사건이 뽑히는 조건 (engine.js eventCond 참고)
//   origin : 해당 출신일 때만 나오는 사건
//   term2  : 연임(2기) 이후에만
//   seatF / seatH : 중립 이사 n명을 우호 / 비우호로 바꿈

export const EVENTS2 = [
  // ---------- A. 굵직한 결정 ----------
  { id: 'A3', kind: 'big', title: '알짜 사업부 물적분할', who: '재무실',
    text: '성장 사업부를 떼어 내 따로 상장시키면 조 단위 자금이 들어옵니다.',
    choices: [
      { label: '분할 후 상장을 추진한다', result: '자금은 들어왔지만 소액주주들이 분노했다.',
        effects: { issueEquity: 3, sentiment: -8, shareholder: -14, later: [{ after: 6, chance: 0.4, text: '소액주주들이 이사의 충실의무 위반으로 집단소송을 냈다.', effects: { cash: -0.4, reputation: -6, shareholder: -4 } }] } },
      { label: '기존 주주에게 신주를 우선 배정한다', result: '주주들은 반겼지만 대주주 측은 아쉬워했다.', effects: { issueEquity: 1.5, shareholder: 6, board: -5 } },
      { label: '하지 않는다', result: '자금 계획을 다시 짜야 한다.', effects: { board: -4 } },
    ] },
  { id: 'A4', kind: 'big', title: '신사업 진출', who: '미래전략팀',
    text: '기존 사업만으론 10년 뒤가 없습니다. 2차전지·AI·바이오 중 하나는 해야 합니다.',
    choices: [
      { label: '대규모 설비투자로 직접 진출한다', result: '시장은 성장 스토리에 열광했다. 성패는 2년 뒤에 갈린다.',
        effects: { asset: 3, cash: -3, sentiment: 5, later: [{ after: 24, chance: 0.5, text: '신사업이 본궤도에 올랐다. 새 매출원이 생겼다.', fail: '신사업이 시장 경쟁에서 밀렸다. 설비 손상을 인식했다.', effects: { share: 2, margin: { pp: 0.8, months: 24 }, sentiment: 6 } }] } },
      { label: '스타트업 지분을 사서 간접 진출한다', result: '부담은 적지만 시장 반응도 조용했다.', effects: { asset: 0.8, cash: -0.8, later: [{ after: 18, chance: 0.4, text: '투자한 스타트업의 기업가치가 크게 뛰었다.', effects: { cash: 0.6, sentiment: 2 } }] } },
      { label: '본업에 집중한다고 발표한다', result: '성장 기대가 꺾여 주가가 빠졌다.', effects: { sentiment: -4, shareholder: -4, margin: { pp: 0.3, months: 12 } } },
    ] },
  { id: 'A5', kind: 'big', title: '대규모 유상증자', who: 'CFO', cond: 'highDebt',
    text: '부채비율이 위험 수위입니다. 증자로 자본을 확충해야 신용등급을 지킬 수 있습니다.',
    choices: [
      { label: '일반 공모 증자를 한다', result: '빚 부담은 확 줄었지만 지분 희석에 주가가 급락했다.', effects: { issueEquity: 4, sentiment: -9, shareholder: -6 } },
      { label: '주주 배정 증자를 한다', result: '기존 주주들이 참여했다. 충격은 덜했다.', effects: { issueEquity: 2.5, sentiment: -4 } },
      { label: '자산을 팔아 버틴다', result: '알짜 자산을 팔아 현금을 마련했다.', effects: { cash: 2.5, share: -1.5 } },
    ] },
  { id: 'A6', kind: 'big', title: '노조 총파업 예고', who: '노조위원장', cond: 'lowMorale',
    text: '임금 동결 3년째입니다. 다음 달 1일부터 전면 파업에 들어갑니다.',
    choices: [
      { label: '요구안을 수용한다', result: '파업은 막았지만 인건비가 크게 늘었다.', effects: { morale: 20, margin: { pp: -1.0, months: 24 }, sentiment: -3 } },
      { label: '성과급과 고용보장으로 절충한다', result: '극적으로 합의했다.', effects: { cash: -0.5, morale: 10 } },
      { label: '원칙 대응한다', result: '파업이 시작됐다.', effects: { share: -2, morale: -15, board: 5, margin: { pp: -1.5, months: 2 } } },
      { label: '노조 사무실을 직접 찾아간다', only: 'insider', result: '"선배가 왔다"며 협상 분위기가 풀렸다.', effects: { morale: 18, margin: { pp: -0.3, months: 12 } } },
    ] },
  { id: 'A7', kind: 'big', title: '해외 공장 이전', who: '생산본부',
    text: '국내 인건비로는 경쟁이 안 됩니다. 베트남으로 옮기면 원가가 크게 줄어듭니다.',
    choices: [
      { label: '이전한다', result: '"일자리를 버렸다"는 비판이 나왔다. 원가 절감은 1년 뒤부터다.',
        effects: { cash: -1.0, reputation: -10, morale: -10, later: [{ after: 12, text: '해외 공장이 가동되며 원가가 줄었다.', effects: { margin: { pp: 1.2, months: 36 } } }] } },
      { label: '국내에 자동화 설비를 들인다', result: '돈은 더 들지만 여론은 호의적이다.',
        effects: { asset: 2, cash: -2, reputation: 6, later: [{ after: 18, text: '자동화 라인이 자리를 잡았다.', effects: { margin: { pp: 0.9, months: 36 } } }] } },
      { label: '현상 유지', result: '당장은 아무 일도 없다.', effects: { later: [{ after: 24, text: '원가 경쟁력이 떨어져 이익률이 깎이기 시작했다.', effects: { margin: { pp: -0.6, months: 24 } } }] } },
    ] },
  { id: 'A8', kind: 'big', title: '지주사 전환 제안', who: '법무팀',
    text: '지주사 체제로 바꾸면 지배구조가 투명해지고 시장 평가가 오를 수 있습니다.',
    choices: [
      { label: '전환을 추진한다', result: '지배구조 개선 기대감에 주가가 올랐다.', effects: { cash: -0.2, sentiment: 5, reputation: 5, board: -4 } },
      { label: '보류한다', result: '현 체제를 유지했다.', effects: {} },
    ] },

  // ---------- B. 사소한 일 ----------
  { id: 'B4', kind: 'small', title: '영업직원 갑질 영상 확산', who: '홍보팀',
    text: '대리점주에게 막말하는 우리 직원 영상이 SNS에서 퍼지고 있습니다.',
    choices: [
      { label: '대표 명의로 사과하고 상생안을 발표한다', result: '진정성 있다는 반응이 나왔다.', effects: { cash: -0.2, reputation: 6 } },
      { label: '개인 일탈로 선을 긋는다', result: '"꼬리 자르기"라는 비판이 쏟아졌다.', effects: { reputation: -8, later: [{ after: 3, chance: 0.4, text: '불매 운동 해시태그가 퍼졌다.', effects: { share: -1, reputation: -5 } }] } },
      { label: '해당 직원 징계만 한다', result: '논란이 서서히 가라앉았다.', effects: { reputation: -3 } },
    ] },
  { id: 'B5', kind: 'small', title: '자금 담당 직원 횡령', who: '재무팀',
    text: '자금 담당 과장이 회삿돈을 빼돌린 정황이 나왔습니다. 금액이 작지 않습니다.',
    choices: [
      { label: '즉시 공시하고 고발한다', result: '주가는 빠졌지만 내부통제를 정비했다.', effects: { cash: -0.1, sentiment: -4, reputation: -3, risk: -15 } },
      { label: '내부 조사 후 회수부터 한다', result: '공시를 미뤘다. 감사인이 알게 되면 문제가 된다.', effects: { cash: -0.1, risk: 20 } },
    ] },
  { id: 'B7', kind: 'small', title: '핵심 인재 스카우트 제안', who: '인사팀',
    text: '수석 엔지니어가 경쟁사로 간다고 합니다. 연봉을 두 배 준다더군요.',
    choices: [
      { label: '스톡옵션으로 붙잡는다', result: '남기로 했다. 연구소 분위기도 살아났다.', effects: { sentiment: -0.5, morale: 5 } },
      { label: '보내 준다', result: '아쉽게 떠나보냈다.', effects: { later: [{ after: 9, text: '그 엔지니어가 경쟁사에서 신제품을 내놨다.', effects: { share: -1 } }] } },
      { label: '전직 금지 소송을 건다', result: '직원들 사이에 "나가지도 못하는 회사"라는 말이 돈다.', effects: { reputation: -4, morale: -6 } },
    ] },
  { id: 'B8', kind: 'small', title: '거래처 부도', who: '영업본부',
    text: '큰 거래처가 부도났습니다. 받을 돈이 꽤 남아 있습니다.',
    choices: [
      { label: '대손으로 바로 처리한다', result: '이번 분기 이익이 깎였다.', effects: { cash: -0.3 } },
      { label: '회수 가능하다고 보고 미룬다', result: '숫자는 지켰다. 감사인이 대손충당금을 볼 것이다.', effects: { inflate: 0.3, risk: 15 } },
    ] },
  { id: 'B10', kind: 'small', title: '소송 패소 가능성', who: '법무팀',
    text: '특허 소송에서 질 가능성이 높아졌습니다. 배상액이 클 수 있습니다.',
    choices: [
      { label: '충당부채로 미리 반영한다', result: '이익이 줄었지만 깔끔하게 처리했다.', effects: { cash: -0.4 } },
      { label: '주석에만 적는다', result: '이익은 그대로다. 판결이 나면 그때 반영된다.', effects: { risk: 12, later: [{ after: 10, chance: 0.6, text: '특허 소송에서 졌다. 배상금이 나갔다.', fail: '특허 소송에서 이겼다.', effects: { cash: -0.6, sentiment: -3 } }] } },
      { label: '합의금을 주고 끝낸다', result: '불확실성을 없앴다.', effects: { cash: -0.3, sentiment: 1 } },
    ] },
  { id: 'B11', kind: 'small', title: '정부의 상생 요청', who: '정부 관계자',
    text: '협력업체 납품단가 인상에 대기업이 앞장서 주셨으면 합니다.',
    choices: [
      { label: '동참한다', result: '"모범 사례"로 소개됐다.', effects: { margin: { pp: -0.3, months: 12 }, reputation: 10 } },
      { label: '형식적으로 발표만 한다', result: '일단 박수는 받았다.', effects: { reputation: 3, later: [{ after: 8, chance: 0.4, text: '상생안이 말뿐이었다는 보도가 나왔다.', effects: { reputation: -8 } }] } },
      { label: '거절한다', result: '정부와의 관계가 서먹해졌다.', effects: { reputation: -5 } },
    ] },
  { id: 'B12', kind: 'small', title: '국정감사 증인 출석', who: '비서실', cond: 'lowRep',
    text: '국회에서 대표님을 증인으로 불렀습니다.',
    choices: [
      { label: '직접 출석한다', result: '준비한 답변으로 정면 돌파했다.', effects: { later: [{ after: 1, chance: 0.6, text: '국감 답변이 "솔직했다"는 평가를 받았다.', fail: '국감에서 진땀을 뺀 장면이 뉴스에 나왔다.', effects: { reputation: 8 } }] } },
      { label: '해외 출장으로 불출석한다', result: '"국회 무시" 기사가 쏟아졌다.', effects: { reputation: -12 } },
      { label: '부사장을 대신 보낸다', result: '"대표는 어디 갔나" 질타가 나왔다.', effects: { reputation: -5 } },
    ] },
  { id: 'B13', kind: 'small', title: 'ESG 평가 등급 하락', who: '지속가능경영팀',
    text: '평가기관이 우리 등급을 두 단계 내렸습니다. 연기금들이 주목하고 있습니다.',
    choices: [
      { label: '탄소 감축 투자를 발표한다', result: '연기금들이 긍정적으로 봤다.', effects: { asset: 0.5, cash: -0.5, reputation: 5, shareholder: 5 } },
      { label: '평가 방식에 이의를 제기한다', result: '평가기관은 답이 없다.', effects: {} },
      { label: '무시한다', result: '일부 기관이 지분을 줄였다.', effects: { shareholder: -6, sentiment: -1.5 } },
    ] },

  // ---------- C. 주주·이사회 정치 ----------
  { id: 'C1', kind: 'politics', title: '독립이사 교체기', who: '비서실',
    text: '독립이사 두 명의 임기가 끝납니다. 후보 추천이 이사회 판도를 바꿉니다.',
    choices: [
      { label: '내 사람을 추천한다', result: '이사회는 편해졌지만 "거수기 이사회"라는 말이 나온다.', effects: { seatF: 2, reputation: -5, shareholder: -5 } },
      { label: '외부 전문가를 추천한다', result: '시장이 반겼다.', effects: { reputation: 5, shareholder: 5 } },
      { label: '대주주 측 인사를 앉힌다', only: 'owner', result: '이사회를 장악했다. 소액주주들의 반발이 거세다.', effects: { seatF: 2, board: 8, shareholder: -12 } },
    ] },
  { id: 'C2', kind: 'politics', title: '행동주의 펀드의 주주제안', who: '펀드 대표', cond: 'priceDownOrRich',
    text: '배당 확대와 감사위원 후보 1명을 주총 안건으로 올리겠습니다.',
    choices: [
      { label: '배당 확대를 수용한다', result: '펀드가 일단 물러섰다.', effects: { buyback: 0.6, sentiment: 4, shareholder: 6 } },
      { label: '감사위원 후보를 받아들인다', result: '펀드 측 감사위원이 이사회에 들어온다.', effects: { seatH: 1, shareholder: 6, risk: -5 } },
      { label: '정면 대결한다', result: '주총 표 대결이 벌어졌다. 감사위원 선임은 대주주 의결권이 3%로 묶여 불리하다.',
        effects: { later: [{ after: 2, chance: 0.45, text: '표 대결에서 이겼다. 펀드가 지분을 팔고 나갔다.', fail: '표 대결에서 졌다. 펀드 측 감사위원이 선임됐다.', effects: { board: 6, sentiment: 2 } }] } },
    ] },
  { id: 'C3', kind: 'politics', title: '펀드 측 이사 진입', who: '비서실', cond: 'hostileSeat',
    text: '집중투표로 펀드가 추천한 이사가 이사회에 들어왔습니다.',
    choices: [
      { label: '협조 관계를 만든다', result: '펀드 측 이사와 정기적으로 만나기로 했다.', effects: { shareholder: 5 } },
      { label: '견제한다', result: '이사회마다 긴장감이 흐른다.', effects: { seatH: 1, board: -5 } },
    ] },
  { id: 'C4', kind: 'politics', title: '이사회 의장 분리 요구', who: '기관투자자',
    text: '대표이사가 이사회 의장까지 맡는 건 견제가 안 됩니다.',
    choices: [
      { label: '의장직을 내려놓는다', result: '지배구조 개선으로 평가받았다.', effects: { shareholder: 6, reputation: 5, board: -4 } },
      { label: '겸직을 유지한다', result: '기관들이 불만을 표했다.', effects: { shareholder: -6 } },
    ] },
  { id: 'C6', kind: 'politics', title: '소액주주 연대 결성', who: '주주 커뮤니티', cond: 'priceDown',
    text: '주가가 반토막인데 회사는 뭘 합니까. 지분을 모으겠습니다.',
    choices: [
      { label: '주주 간담회를 연다', result: '대표가 직접 나서자 분위기가 조금 누그러졌다.', effects: { shareholder: 6 } },
      { label: '자사주 매입·소각을 발표한다', result: '주가가 반등했다.', effects: { buyback: 0.8, sentiment: 5, shareholder: 8 } },
      { label: '무시한다', result: '연대 지분이 빠르게 늘고 있다.', effects: { shareholder: -10, seatH: 1 } },
    ] },
  { id: 'C8', kind: 'politics', title: '이사회의 신임 논의', who: '이사회 의장', cond: 'lowBoard',
    text: '최근 실적과 관련해 대표이사 신임 여부를 논의하겠습니다.',
    choices: [
      { label: '사업 계획을 다시 보고한다', result: '이사들이 계획을 꼼꼼히 들었다.', effects: { later: [{ after: 1, chance: 0.6, text: '이사회가 신임을 확인했다.', fail: '이사회 분위기가 더 싸늘해졌다.', effects: { board: 12 } }] } },
      { label: '대주주 지분으로 이사회를 재편하겠다고 압박한다', only: 'owner', result: '이사들은 입을 닫았다. 밖에서는 "황제 경영" 소리가 나온다.', effects: { seatF: 1, board: 10, reputation: -12 } },
    ] },

  // ---------- D. 출신 전용 ----------
  { id: 'D1', kind: 'origin', origin: 'owner', title: '상속세 재원', who: '가족 자산관리인',
    text: '회장님 지분 상속이 다가옵니다. 상속세 재원을 어떻게 마련하시겠습니까?',
    choices: [
      { label: '고배당으로 마련한다', result: '주주들도 배당을 받았지만 "상속세용 배당"이라는 비판도 나왔다.', effects: { buyback: 1.0, sentiment: 3, reputation: -6 } },
      { label: '주식담보대출로 버틴다', result: '주가가 떨어지면 반대매매 위험이 있다.', effects: { later: [{ after: 6, chance: 0.35, text: '주가 하락으로 담보 부족이 생겨 대주주 지분 일부가 반대매매됐다.', effects: { sentiment: -6, board: -8 } }] } },
    ] },
  { id: 'D2', kind: 'origin', origin: 'owner', title: '형제의 난', who: '비서실',
    text: '동생이 다른 주주들과 손잡고 경영권을 노리고 있습니다.',
    choices: [
      { label: '화해하고 계열사 하나를 넘긴다', result: '분쟁은 끝났지만 이사회 내 내 편이 줄었다.', effects: { board: -8, cash: -0.3 } },
      { label: '정면으로 맞선다', result: '주총 표 대결이 벌어진다.', effects: { sentiment: 3, later: [{ after: 3, chance: 0.6, text: '표 대결에서 이겼다. 경영권을 지켰다.', fail: '표 대결에서 밀려 동생 측 이사가 들어왔다.', effects: { board: 10, seatF: 1 } }] } },
    ] },
  { id: 'D3', kind: 'origin', origin: 'owner', title: '일감 몰아주기', who: '가족 회사',
    text: '가족 회사에 물류를 통째로 맡기자는 제안이 왔습니다.',
    choices: [
      { label: '수락한다', result: '가족은 만족했다. 공정위가 지켜보고 있다.', effects: { board: 6, reputation: -6, risk: 10, later: [{ after: 10, chance: 0.4, text: '공정위가 부당 내부거래로 과징금을 부과했다.', effects: { cash: -0.3, reputation: -8 } }] } },
      { label: '경쟁입찰로 돌린다', result: '가족들 사이에서 서운하다는 말이 나왔다.', effects: { board: -4, reputation: 4 } },
    ] },
  { id: 'D4', kind: 'origin', origin: 'hired', title: '대주주의 무리한 지시', who: '대주주 측',
    text: '근거가 약한 신사업에 투자하라는 지시가 내려왔습니다.',
    choices: [
      { label: '따른다', result: '대주주는 흡족했다. 투자 성과는 회의적이다.', effects: { asset: 1.0, cash: -1.5, board: 10, shareholder: -4 } },
      { label: '근거를 들어 거절한다', result: '대주주 측 이사들이 등을 돌렸다.', effects: { board: -12, seatH: 1, reputation: 4 } },
    ] },
  { id: 'D5', kind: 'origin', origin: 'hired', title: '헤드헌터의 제안', who: '헤드헌터', cond: 'goodPerf',
    text: '더 큰 회사에서 대표님을 모시고 싶어 합니다. 조건이 아주 좋습니다.',
    choices: [
      { label: '정중히 거절한다', result: '소식이 퍼지자 직원들이 반겼다.', effects: { morale: 8, board: 4 } },
      { label: '이사회에 알리고 보상을 재협상한다', result: '이사회가 붙잡았다. 다만 일부 이사는 불쾌해했다.', effects: { board: -3, shareholder: -2, cash: -0.02 } },
    ] },
  { id: 'D6', kind: 'origin', origin: 'hired', title: '성과급 재협상', who: '보상위원회',
    text: '대표님 보상을 주가와 연동할지 정해 주십시오.',
    choices: [
      { label: '주가 연동 보상을 받는다', result: '주주와 이해관계를 맞췄다는 평가를 받았다.', effects: { shareholder: 6 } },
      { label: '고정급을 유지한다', result: '조용히 넘어갔다.', effects: {} },
    ] },
  { id: 'D7', kind: 'origin', origin: 'insider', title: '입사 동기 임원', who: '인사팀',
    text: '구조조정 명단에 대표님 입사 동기가 있습니다.',
    choices: [
      { label: '명단에서 빼 준다', result: '"특혜"라는 말이 퍼졌다.', effects: { morale: 3, reputation: -6 } },
      { label: '그대로 둔다', result: '동기가 말없이 짐을 쌌다. 현장도 대표의 결단을 지켜봤다.', effects: { morale: -6, board: 4 } },
    ] },
  { id: 'D8', kind: 'origin', origin: 'insider', title: '옛 상사의 비리 제보', who: '감사팀',
    text: '대표님을 키워 준 전 부사장의 비리 제보가 들어왔습니다.',
    choices: [
      { label: '덮는다', result: '일단 조용해졌다.', effects: { risk: 15, later: [{ after: 9, chance: 0.4, text: '덮었던 비리가 언론에 보도됐다.', effects: { reputation: -12, sentiment: -3 } }] } },
      { label: '밝힌다', result: '원칙을 지켰다. 옛 라인 임원들은 등을 돌렸다.', effects: { reputation: 8, board: -6 } },
    ] },
  { id: 'D9', kind: 'origin', origin: 'insider', title: '첫 임금협상', who: '노조',
    text: '"우리 편 대표"에게 거는 기대가 큽니다. 첫 임금협상입니다.',
    choices: [
      { label: '기대에 부응한다', result: '현장이 환호했다.', effects: { morale: 15, margin: { pp: -0.5, months: 12 } } },
      { label: '회사 사정을 설명하고 동결한다', result: '"결국 저쪽 사람이 됐다"는 실망이 컸다.', effects: { morale: -18, board: 5 } },
    ] },

  // ---------- E. 업종 전용 ----------
  { id: 'E2', kind: 'industry', industries: ['semi'], title: '대규모 증설 결정', who: '제조부문장',
    text: '호황 끝물일 수도 있습니다. 그래도 수조 원 증설이 필요합니다.',
    choices: [
      { label: '증설한다', borrow: 4, result: '빚을 내 증설에 들어갔다. 2년 뒤가 승부다.',
        effects: { asset: 4, cash: -4, sentiment: 2, later: [{ after: 24, chance: 0.55, text: '업황이 받쳐 줬다. 새 라인이 풀가동 중이다.', fail: '업황이 꺾였다. 새 라인은 감가상각만 남겼다.', effects: { share: 3, sentiment: 6 } }] } },
      { label: '시기를 늦춘다', result: '보수적으로 판단했다.', effects: { later: [{ after: 12, chance: 0.5, text: '경쟁사가 먼저 증설해 점유율을 빼앗겼다.', effects: { share: -2 } }] } },
    ] },
  { id: 'E3', kind: 'industry', industries: ['semi'], title: '큰손 고객사 수주전', who: '영업부문장',
    text: '글로벌 빅테크 물량을 두고 경쟁사와 맞붙었습니다.',
    choices: [
      { label: '가격을 깎아 따낸다', result: '물량은 따냈지만 마진이 얇다.', effects: { share: 2, margin: { pp: -0.8, months: 12 } } },
      { label: '기술로 승부한다', result: '추가 개발비를 쏟았다.', effects: { cash: -0.5, later: [{ after: 6, chance: 0.5, text: '기술 평가에서 이겨 물량을 따냈다.', fail: '경쟁사에 물량을 내줬다.', effects: { share: 2.5, sentiment: 4 } }] } },
    ] },
  { id: 'E4', kind: 'industry', industries: ['semi'], title: '기술 유출', who: '보안팀',
    text: '핵심 공정 기술이 해외로 빠져나간 정황이 나왔습니다.',
    choices: [
      { label: '즉시 수사를 의뢰한다', result: '보도가 나가 주가가 빠졌지만 대응은 단호했다.', effects: { sentiment: -3, reputation: 5 } },
      { label: '조용히 처리한다', result: '일단 덮었다.', effects: { risk: 8, later: [{ after: 6, chance: 0.5, text: '기술 유출을 숨겼다는 보도가 나왔다.', effects: { reputation: -12, sentiment: -5 } }] } },
    ] },
  { id: 'E5', kind: 'industry', industries: ['auto'], title: '전기차 전환 속도', who: '전략기획실',
    text: '내연기관 라인을 언제 줄일지 정해야 합니다.',
    choices: [
      { label: '빠르게 전환한다', result: '노조가 반발했지만 시장은 미래를 봤다.', effects: { asset: 2.5, cash: -2.5, morale: -10, sentiment: 5 } },
      { label: '천천히 간다', result: '당장 이익은 지켰다.', effects: { later: [{ after: 18, chance: 0.5, text: '전기차 전환에 뒤처졌다는 평가가 나왔다.', effects: { share: -2.5, sentiment: -5 } }] } },
    ] },
  { id: 'E7', kind: 'industry', industries: ['auto'], title: '부품 협력사 부도', who: '구매본부',
    text: '핵심 부품을 대는 협력사가 쓰러졌습니다.',
    choices: [
      { label: '긴급 자금을 지원한다', result: '생산 라인을 지켰다.', effects: { cash: -0.3, reputation: 4 } },
      { label: '다른 공급처로 바꾼다', result: '몇 달간 생산 차질이 생겼다.', effects: { share: -1.5 } },
    ] },
  { id: 'E8', kind: 'industry', industries: ['auto'], title: '강성 노조 파업', who: '노무팀', cond: 'lowMorale',
    text: '완성차 라인 전체가 멈출 수 있습니다.',
    choices: [
      { label: '요구를 들어준다', result: '라인은 멈추지 않았다.', effects: { morale: 15, margin: { pp: -1.2, months: 24 } } },
      { label: '버틴다', result: '라인이 3주간 멈췄다.', effects: { share: -3, morale: -12, cash: -0.5 } },
    ] },
  { id: 'E10', kind: 'industry', industries: ['retail'], title: '납품업체 갑질 논란', who: '법무팀',
    text: '판촉비 떠넘기기 의혹으로 공정위 조사가 시작됐습니다.',
    choices: [
      { label: '자진 시정한다', result: '과징금은 피했다.', effects: { margin: { pp: -0.2, months: 12 }, reputation: 6 } },
      { label: '다툰다', result: '조사가 길어지고 있다.', effects: { later: [{ after: 8, chance: 0.6, text: '공정위가 과징금을 부과했다.', fail: '무혐의 처분을 받았다.', effects: { cash: -0.3, reputation: -8 } }] } },
    ] },
  { id: 'E11', kind: 'industry', industries: ['retail'], title: '재고 대량 누적', who: 'MD본부',
    text: '시즌 상품이 팔리지 않았습니다. 창고가 꽉 찼습니다.',
    choices: [
      { label: '할인 처분한다', result: '손해를 보고 털어 냈다.', effects: { margin: { pp: -1.5, months: 3 } } },
      { label: '평가손실 인식을 미룬다', result: '이익은 지켰다. 감사인이 재고를 볼 것이다.', effects: { inflate: 0.4, risk: 15 } },
    ] },
  { id: 'E12', kind: 'industry', industries: ['retail'], title: '상품권 매출 인식', who: '회계팀', months: [11, 12],
    text: '연말에 판 상품권을 매출로 바로 잡으면 올해 실적이 좋아 보입니다.',
    choices: [
      { label: '바로 매출로 잡는다', result: '실적이 좋아 보이게 됐다.', effects: { inflate: 0.5, sentiment: 2, risk: 22 } },
      { label: '사용 시점에 잡는다', result: '원칙대로 처리했다.', effects: {} },
    ] },
  { id: 'E14', kind: 'industry', industries: ['it'], title: '수수료 갑질 논란', who: '대외협력실',
    text: '입점업체들이 수수료 인하를 요구하며 집단행동에 나섰습니다.',
    choices: [
      { label: '수수료를 내린다', result: '여론은 돌아섰지만 이익이 줄었다.', effects: { margin: { pp: -1.0, months: 24 }, reputation: 10 } },
      { label: '버틴다', result: '국회가 규제 법안을 만지작거린다.', effects: { reputation: -8, later: [{ after: 10, chance: 0.5, text: '플랫폼 규제법이 통과됐다.', effects: { margin: { pp: -1.5, months: 36 }, sentiment: -5 } }] } },
    ] },
  { id: 'E15', kind: 'industry', industries: ['it'], title: '개발자 스카우트 전쟁', who: 'CTO',
    text: '빅테크가 우리 개발자들을 빼 가고 있습니다.',
    choices: [
      { label: '전사 연봉을 인상한다', result: '인재 유출이 멈췄다.', effects: { margin: { pp: -1.2, months: 24 }, morale: 18 } },
      { label: '핵심 인력만 붙잡는다', result: '일부는 떠났다.', effects: { cash: -0.2, morale: -4 } },
    ] },
  { id: 'E16', kind: 'industry', industries: ['it'], title: '이용자 수 부풀리기 유혹', who: '데이터팀',
    text: '중복 계정을 빼지 않으면 MAU가 훨씬 좋아 보입니다.',
    choices: [
      { label: '빼지 않는다', result: '지표가 좋아 보인다.', effects: { sentiment: 4, risk: 18, later: [{ after: 9, chance: 0.4, text: '이용자 수 부풀리기 의혹 보도가 나왔다.', effects: { sentiment: -8, reputation: -10 } }] } },
      { label: '빼고 발표한다', result: '숫자는 줄었지만 신뢰는 지켰다.', effects: { sentiment: -3, shareholder: 3 } },
    ] },
  { id: 'E17', kind: 'industry', industries: ['consumer'], title: '제품 안전 논란', who: '품질안전팀',
    text: '판매 중인 제품에서 유해 성분이 나왔다는 의혹이 제기됐습니다.',
    choices: [
      { label: '전량 회수한다', result: '비용은 컸지만 신뢰를 지켰다.', effects: { cash: -0.8, reputation: 8 } },
      { label: '문제 로트만 회수한다', result: '"찔끔 회수"라는 비판이 나왔다.', effects: { cash: -0.2, reputation: -10, share: -1 } },
    ] },
  { id: 'E19', kind: 'industry', industries: ['consumer'], title: '해외 K-브랜드 열풍', who: '해외사업부',
    text: '해외에서 주문이 폭주하고 있습니다.',
    choices: [
      { label: '생산을 늘린다', result: '공장을 풀가동했다.', effects: { asset: 1, cash: -1, share: 2, sentiment: 5, later: [{ after: 12, chance: 0.35, text: '유행이 꺼지면서 재고가 쌓였다.', effects: { margin: { pp: -1.0, months: 6 } } }] } },
      { label: '가격을 올린다', result: '물량은 그대로지만 마진이 좋아졌다.', effects: { margin: { pp: 0.8, months: 12 } } },
    ] },
  { id: 'E20', kind: 'industry', industries: ['consumer'], title: '원재료 가격 급등', who: '구매팀',
    text: '곡물·원료 가격이 뛰었습니다.',
    choices: [
      { label: '가격을 올린다', result: '소비자 반발이 나왔다.', effects: { share: -1, reputation: -4 } },
      { label: '용량을 슬쩍 줄인다', result: '당장은 티가 안 난다.', effects: { later: [{ after: 5, chance: 0.5, text: '"슈링크플레이션" 보도가 나왔다.', effects: { reputation: -14, share: -1 } }] } },
      { label: '원가를 떠안는다', result: '이익이 크게 줄었다.', effects: { margin: { pp: -1.5, months: 9 } } },
    ] },

  // ---------- G. 2기 전용 ----------
  { id: 'G1', kind: 'big', term2: true, title: '해외 대형 M&A', who: '투자은행',
    text: '글로벌 기업을 인수할 기회입니다. 성공하면 단숨에 세계 무대입니다.',
    choices: [
      { label: '인수한다', borrow: 8, sets: 'acquired', result: '국내 최대 규모 해외 인수를 발표했다.',
        effects: { asset: 8, cash: -8, share: 4, sentiment: 6, later: [{ after: 18, chance: 0.5, text: '인수 시너지가 나기 시작했다.', fail: '인수한 회사가 부진하다. 영업권 손상을 검토해야 한다.', effects: { margin: { pp: 1.0, months: 24 }, sentiment: 5 } }] } },
      { label: '포기한다', result: '신중한 선택이었다.', effects: {} },
    ] },
  { id: 'G2', kind: 'big', term2: true, title: '영업권 손상', who: '회계법인', cond: 'acquired',
    text: '예전에 인수한 회사의 실적이 기대에 못 미칩니다. 영업권 손상 검사 결과가 나왔습니다.',
    choices: [
      { label: '손상을 인식한다', result: '대규모 손실을 반영했다.', effects: { cash: -1.5, sentiment: -4 } },
      { label: '인식을 미룬다', result: '숫자는 지켰다. 감사인은 다르게 볼 수 있다.', effects: { inflate: 1.5, risk: 25 } },
    ] },
  { id: 'G3', kind: 'politics', term2: true, title: '후계자 지명', who: '이사회',
    text: '차기 대표 후보를 추천해 주십시오.',
    choices: [
      { label: '자녀에게 승계를 준비한다', only: 'owner', result: '"세습 경영" 비판이 나왔다.', effects: { board: 6, reputation: -8, shareholder: -6 } },
      { label: '전문경영인 후보군을 만든다', result: '지배구조가 탄탄해졌다는 평가를 받았다.', effects: { shareholder: 6, reputation: 5 } },
      { label: '아직 이르다고 미룬다', result: '이사회가 아쉬워했다.', effects: { board: -5 } },
    ] },
  { id: 'G4', kind: 'politics', term2: true, title: '경영권 매각 제안', who: '대주주 측',
    text: '대주주가 지분을 팔려고 합니다. 사모펀드가 프리미엄을 얹어 사겠다고 하네요. 대표님 입장이 필요합니다.',
    choices: [
      { label: '매각에 협조하고 새 주인 아래 남는다', result: '프리미엄을 챙긴 대주주는 만족했고 주가도 뛰었다. 다만 직원들은 사모펀드식 구조조정을 걱정한다.', effects: { sentiment: 8, board: 8, morale: -8 } },
      { label: '매각에 반대한다', result: '직원들은 반겼지만, 지분을 비싸게 팔고 싶던 대주주는 불쾌해했다.', effects: { morale: 8, board: -8 } },
    ] },
  { id: 'G5', kind: 'big', term2: true, title: 'AI 전환 대개편', who: '디지털혁신실',
    text: '전사 업무를 AI로 바꾸면 인력 재배치가 필요합니다.',
    choices: [
      { label: '전면 도입한다', result: '원가가 크게 줄 것이다. 현장은 불안해한다.', effects: { cash: -0.5, morale: -15, margin: { pp: 1.5, months: 36 }, sentiment: 4 } },
      { label: '재교육과 함께 단계적으로 간다', result: '천천히 가기로 했다.', effects: { cash: -0.5, margin: { pp: 0.6, months: 36 }, morale: 3 } },
    ] },
  { id: 'G6', kind: 'small', term2: true, title: '마지막 해 보고서', who: 'IR팀',
    text: '임기 마지막 해입니다. 업적을 조금 포장해 볼까요?',
    choices: [
      { label: '포장한다', result: '숫자가 화려해졌다.', effects: { inflate: 0.6, sentiment: 3, risk: 20 } },
      { label: '정직하게 쓴다', result: '담백한 보고서가 나갔다.', effects: { reputation: 4 } },
    ] },

  // ---------- I. 외부 환경 변화 ----------
  { id: 'I1', kind: 'env', title: '기술 대체', who: '전략기획실',
    textBy: { semi: '경쟁사가 차세대 공정을 먼저 양산했습니다. 우리 주력 제품이 한 세대 뒤처졌습니다.', auto: '전기차 전환이 예상보다 3년 빨라졌습니다. 내연기관 수요가 사라집니다.', retail: '초저가 해외 직구 앱이 국내 시장을 잠식하고 있습니다.', it: '생성형 AI가 우리 서비스의 핵심 기능을 공짜로 대체하기 시작했습니다.', consumer: '건강·친환경 트렌드로 주력 제품군이 외면받기 시작했습니다.' },
    onShow: { sentiment: -3 },
    choices: [
      { label: '사업 전환에 투자한다', result: '대규모 전환 투자를 시작했다.', effects: { asset: 2.5, cash: -2.5, later: [{ after: 24, text: '전환 투자가 결실을 맺었다.', effects: { share: 2.5, sentiment: 4 } }] } },
      { label: '효율화로 버틴다', result: '이익은 지켰지만 점유율이 계속 깎인다.', effects: { margin: { pp: 0.4, months: 12 }, later: [{ after: 6, text: '점유율이 계속 줄고 있다.', effects: { share: -1.5 } }, { after: 12, text: '점유율 하락이 이어졌다.', effects: { share: -1.5 } }] } },
      { label: '해당 사업을 매각하고 빠진다', result: '현금은 들어왔지만 회사가 작아졌다.', effects: { cash: 2, share: -3 } },
    ] },
  { id: 'I2', kind: 'env', title: '소비 트렌드 급변', who: '마케팅본부', industries: ['retail', 'consumer', 'it'],
    text: '주력 브랜드가 "한물간 브랜드"라는 소리를 듣기 시작했습니다.',
    choices: [
      { label: '리브랜딩한다', result: '새 이미지에 반응이 좋다.', effects: { cash: -0.4, reputation: 6, share: 0.5 } },
      { label: '할인 판매로 버틴다', result: '물량은 지켰지만 마진이 깎였다.', effects: { margin: { pp: -0.8, months: 12 } } },
    ] },
  { id: 'I3', kind: 'env', title: '업계 재편', who: '전략기획실',
    text: '경쟁사 둘이 합병해 업계 1위가 바뀌었습니다.',
    choices: [
      { label: '맞불 M&A를 검토한다', result: '인수 후보를 물색했다. 비싼 값을 치렀다.', borrow: 3, effects: { asset: 3, cash: -3, share: 2, sentiment: 2 }, sets: 'acquired' },
      { label: '틈새시장에 집중한다', result: '규모 대신 수익성을 택했다.', effects: { share: -1, margin: { pp: 0.5, months: 24 } } },
      { label: '지켜본다', result: '합병사가 가격 공세를 시작했다.', effects: { share: -1.5 } },
    ] },
  { id: 'I4', kind: 'env', title: '규제 강화 예고', who: '대관팀',
    text: '새 정부가 업계 규제 강화를 예고했습니다.',
    choices: [
      { label: '선제적으로 자율규제한다', result: '"모범 기업"으로 소개됐다.', effects: { margin: { pp: -0.3, months: 24 }, reputation: 8 } },
      { label: '대관 조직을 강화한다', result: '효과는 운에 달렸다.', effects: { cash: -0.1, later: [{ after: 9, chance: 0.5, text: '규제안이 완화된 채 통과됐다.', fail: '규제안이 원안대로 통과됐다.', effects: { sentiment: 2 } }] } },
      { label: '대응하지 않는다', result: '법안 처리를 지켜보기로 했다.', effects: { later: [{ after: 10, chance: 0.6, text: '규제가 원안대로 시행됐다.', effects: { margin: { pp: -1.2, months: 24 }, sentiment: -3 } }] } },
    ] },
  { id: 'I5', kind: 'env', title: '국내 투자 발표 동참 압박', who: '정부 관계자',
    text: '"국내 투자 ○조 원" 발표에 함께해 주시죠.',
    choices: [
      { label: '동참한다', result: '정부와 관계가 돈독해졌다.', effects: { asset: 2, cash: -2, reputation: 8 } },
      { label: '숫자만 크게 발표한다', result: '박수는 받았다.', effects: { reputation: 4, later: [{ after: 12, chance: 0.5, text: '투자 이행 점검에서 실적이 미미하다는 지적을 받았다.', effects: { reputation: -10 } }] } },
      { label: '거절한다', result: '정부 기류가 싸늘해졌다.', effects: { reputation: -4, later: [{ after: 6, chance: 0.4, text: '국세청이 특별 세무조사에 들어왔다.', effects: { cash: -0.3, sentiment: -2 } }] } },
    ] },
  { id: 'I6', kind: 'env', title: '가격 인상 자제 요구', who: '정부 관계자', industries: ['retail', 'consumer', 'auto'],
    text: '원가가 올랐지만 정부가 가격 동결을 요구합니다.',
    choices: [
      { label: '따른다', result: '정부와 소비자 모두 반겼다.', effects: { margin: { pp: -0.8, months: 9 }, reputation: 6 } },
      { label: '올린다', result: '"물가 주범" 기사가 났다.', effects: { reputation: -8, later: [{ after: 4, chance: 0.4, text: '공정위가 가격 담합 조사에 착수했다.', effects: { cash: -0.2, reputation: -5 } }] } },
    ] },
  { id: 'I7', kind: 'env', title: '표적 규제 법안', who: '대관팀',
    text: '우리 회사를 겨냥한 듯한 법안이 발의됐습니다.',
    choices: [
      { label: '공개적으로 반박한다', result: '여론전에 나섰다.', effects: { later: [{ after: 2, chance: 0.5, text: '반박이 설득력을 얻었다.', fail: '"반성 없는 기업"이라는 역풍이 불었다.', effects: { reputation: 6 } }] } },
      { label: '조용히 협상한다', result: '물밑 협상에 들어갔다.', effects: { later: [{ after: 6, chance: 0.3, text: '로비 의혹 보도가 나왔다.', effects: { reputation: -12 } }] } },
      { label: '수용한다', result: '법안이 그대로 통과됐다.', effects: { margin: { pp: -0.6, months: 24 } } },
    ] },
  { id: 'I8', kind: 'env', title: '주요 수출국 관세 부과', who: '해외영업본부', industries: ['semi', 'auto', 'consumer'],
    text: '주요 수출국이 우리 제품에 고율 관세를 매기기로 했습니다.',
    onShow: { sentiment: -4 },
    choices: [
      { label: '현지에 공장을 짓는다', result: '큰돈이 들지만 관세를 피할 수 있다.', effects: { asset: 3, cash: -3, later: [{ after: 18, text: '현지 공장이 가동돼 수출 물량을 되찾았다.', effects: { share: 1.5 } }] } },
      { label: '가격을 내려 버틴다', result: '물량은 지켰지만 이익이 크게 줄었다.', effects: { margin: { pp: -1.5, months: 12 } } },
      { label: '다른 시장을 개척한다', result: '시간이 걸린다.', effects: { share: -1.5, later: [{ after: 12, text: '새 시장에서 수요가 붙기 시작했다.', effects: { share: 1 } }] } },
    ] },
  { id: 'I9', kind: 'env', title: '핵심 소재 수출 통제', who: '구매본부', industries: ['semi', 'auto'],
    text: '해외에서 핵심 소재 수출을 막았습니다. 재고는 석 달 치입니다.',
    choices: [
      { label: '재고를 비싸게라도 확보한다', result: '생산은 지켰다.', effects: { cash: -0.6 } },
      { label: '국산화에 투자한다', result: '2년짜리 프로젝트가 시작됐다.', effects: { asset: 1.5, cash: -1.5, reputation: 5, later: [{ after: 24, text: '소재 국산화에 성공해 원가가 내려갔다.', effects: { margin: { pp: 0.7, months: 36 } } }] } },
      { label: '대체 공급처를 쓴다', result: '원가가 올랐다.', effects: { margin: { pp: -0.6, months: 12 } } },
    ] },
  { id: 'I10', kind: 'env', title: '반덤핑 조사', who: '통상팀', industries: ['semi', 'auto', 'consumer'],
    text: '해외 당국이 우리 제품에 반덤핑 조사를 시작했습니다.',
    choices: [
      { label: '적극 대응한다', result: '로펌을 선임했다.', effects: { cash: -0.1, later: [{ after: 6, chance: 0.6, text: '반덤핑 조사에서 무혐의 판정을 받았다.', fail: '반덤핑 관세가 부과됐다.', effects: { sentiment: 2 } }] } },
      { label: '수출 물량을 자율 감축한다', result: '분쟁은 피했다.', effects: { share: -1 } },
    ] },
  { id: 'I11', kind: 'env', title: '점유율 하락 경고', who: '전략기획실', cond: 'shareDown',
    text: '"점유율 하락"이 보고서에 찍혔습니다. 원인을 진단해야 합니다.',
    choices: [
      { label: '기술 격차라고 본다 — R&D 확대', result: '연구소에 예산을 더 줬다.', effects: { cash: -0.6, later: [{ after: 9, chance: 0.5, text: '진단이 맞았다. 점유율이 돌아왔다.', fail: '원인은 다른 데 있었다. 비용만 썼다.', effects: { share: 2 } }] } },
      { label: '가격이라고 본다 — 가격 인하', result: '가격을 내렸다.', effects: { margin: { pp: -0.6, months: 12 }, later: [{ after: 6, chance: 0.5, text: '가격 인하가 먹혔다.', fail: '가격을 내렸는데도 손님이 돌아오지 않았다.', effects: { share: 2 } }] } },
      { label: '영업력이라고 본다 — 영업 조직 개편', result: '영업 조직을 흔들었다.', effects: { morale: -4, later: [{ after: 6, chance: 0.5, text: '새 영업 조직이 성과를 냈다.', fail: '조직 개편이 혼란만 낳았다.', effects: { share: 1.5 } }] } },
    ] },
  { id: 'I12', kind: 'env', title: '신제품 실패', who: '사업부장',
    text: '야심작이 시장에서 외면받았습니다. 재고와 개발비가 남았습니다.',
    choices: [
      { label: '평가손실·손상을 바로 인식한다', result: '한 분기에 털어 냈다.', effects: { cash: -0.5, sentiment: -2 } },
      { label: '다음 해로 미룬다', result: '숫자는 지켰다.', effects: { inflate: 0.5, risk: 18 } },
    ] },
];

export const SHOCKS2 = [
  { id: 'F2a', title: '원·달러 환율 급등', text: '환율이 크게 올랐다. 수출 대금이 불어난다.', industries: ['semi', 'auto'], effects: { margin: { pp: 0.6, months: 6 }, sentiment: 2 } },
  { id: 'F2b', title: '원·달러 환율 급등', text: '환율이 크게 올랐다. 수입 원가가 뛴다.', industries: ['retail', 'consumer', 'it'], effects: { margin: { pp: -0.5, months: 6 }, sentiment: -2 } },
  { id: 'F7', title: '감염병 확산', text: '감염병이 퍼지며 소비가 급격히 얼어붙었다.', industries: ['retail', 'consumer'], effects: { cycle: 1, share: -0.5, sentiment: -5 } },
  { id: 'F8', title: '신용등급 하향 검토', text: '신용평가사가 우리 회사를 "하향 검토" 대상에 올렸다.', cond: 'highDebt', effects: { sentiment: -4, shareholder: -3 } },
  { id: 'F9', title: '회장 급서', text: '그룹 회장이 갑자기 세상을 떠났다. 지배구조가 흔들린다.', rare: true, effects: { sentiment: -5, board: -8 } },
  { id: 'F10', title: '국세청 세무조사', text: '국세청이 정기 세무조사에 들어왔다. 추징금이 나왔다.', effects: { cash: -0.2, reputation: -2 } },
];
