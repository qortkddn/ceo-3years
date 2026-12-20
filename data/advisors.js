// 비서실장 후보 — 성향 3종은 고정, 이름·나이·이력·말버릇은 판마다 무작위
// 수치(가중치·작은 효과)는 전부 TEMP

export const SURNAMES = ['김', '이', '박', '최', '정', '강', '조', '윤', '장', '임', '한', '오', '서', '신', '권', '황', '안', '송', '류', '전', '홍', '고', '문', '양', '손', '배', '백', '허', '유', '남', '심', '노', '하', '곽', '성', '차', '주', '우', '구', '민'];
export const GIVEN = ['도현', '서준', '하준', '지호', '예준', '시우', '민재', '건우', '현우', '준혁', '승민', '재원', '태윤', '은호', '정민', '상훈', '동욱', '성진', '영수', '경호',
  '서연', '지우', '하윤', '민서', '수아', '지민', '채원', '유진', '은서', '다인', '혜진', '소연', '미경', '정아', '수정', '윤희', '세영', '가은', '나연', '보람'];

export const ADVISOR_TYPES = {
  finance: {
    label: '재무통', icon: '📈',
    bios: ['전 대기업 CFO', '증권사 리서치센터장 출신', '사모펀드 파트너 출신', '투자은행 M&A 본부장 출신', '그룹 재무팀장 출신', '자산운용사 CIO 출신'],
    phrases: ['숫자로 말씀드리면,', '시장 관점에서 보면,', '주가만 보시죠.', '이번 분기가 중요합니다.', '투자자들은 이렇게 봅니다.'],
    strength: '조달 금리가 조금 낮아집니다',
    trap: '실적을 위해 회계 꼼수를 권할 때가 있습니다',
    // 추천 점수 가중치
    w: { cash: 2, share: 1.2, margin: 3, sentiment: 0.6, shareholder: 0.3, board: 0.2, morale: 0.05, reputation: 0.15, risk: -0.08, inflate: 3 },
    perk: { rateCut: 0.3 },
  },
  principle: {
    label: '원칙파', icon: '⚖️',
    bios: ['전 그룹 법무실장', '회계법인 감사 파트너 출신', '공정위 국장 출신', '전 준법감시인', '대형 로펌 기업법무 변호사 출신', '금융감독원 회계감독국 출신'],
    phrases: ['원칙대로 가시죠.', '법적으로 따져 보면,', '감사인 입장에서 보면,', '길게 보셔야 합니다.', '리스크부터 말씀드리겠습니다.'],
    strength: '감사에서 적발돼도 피해가 절반으로 줄어듭니다',
    trap: '너무 보수적이라 성장 기회를 놓칠 수 있습니다',
    w: { cash: 0.8, share: 0.5, margin: 1, sentiment: 0.1, shareholder: 0.2, board: 0.15, morale: 0.1, reputation: 0.35, risk: -0.4, inflate: -3 },
    perk: { auditShield: 0.5, growthDrag: 0.02 }, // growthDrag: 너무 신중해 매달 점유율이 조금씩 줄어듦 (TEMP)
  },
  field: {
    label: '현장통', icon: '🏭',
    bios: ['전 주력 공장장', '영업본부장 출신', '노조위원장 출신 임원', '생산기술연구소장 출신', '물류센터장 출신', '30년 차 현장 출신 부사장'],
    phrases: ['현장에서는요,', '직원들 얘기를 들어 보면,', '사람이 먼저입니다.', '제가 현장에 있을 때는,', '고객은 이렇게 봅니다.'],
    strength: '직원 사기가 잘 떨어지지 않습니다',
    trap: '비용을 아끼지 않아 현금과 이익이 깎일 수 있습니다',
    w: { cash: 0.9, share: 2.5, margin: 1.0, sentiment: 0.2, shareholder: 0.3, board: 0.3, morale: 0.4, reputation: 0.3, risk: -0.15, inflate: 0 },
    perk: { moraleGuard: 0.6 },
  },
};

// 정기 안건 추천
export const ROUTINE_PICKS = {
  finance: { return: 'buyback', funding: ['bond', 'cp', 'bank', 'sell'] },
  principle: { return: 'div', funding: ['bank', 'bond', 'cp', 'sell'] },
  field: { return: 'div', funding: ['bank', 'bond', 'sell', 'cp'] },
};
