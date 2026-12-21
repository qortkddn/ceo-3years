// 계산 엔진 — 화면과 분리된 순수 로직 (Node 테스트에서도 그대로 실행)
// 단위: 금액은 조원
import {
  RIVALS, INDUSTRIES, VALUATION, BASE_RATE, RATINGS, TAX_RATE, TEMP, ORIGINS, START_CAP, RANK_LIMIT,
  MACRO, STANCES, STANCE_COOLDOWN } from '../data/market.js?v=20261221z';
import { EVENTS as EV1, SHOCKS as SH1 } from '../data/events.js?v=20261221z';
import { EVENTS2, SHOCKS2 } from '../data/events2.js?v=20261221z';
const EVENTS = [...EV1, ...EVENTS2];
const SHOCKS = [...SH1, ...SHOCKS2];
import { CRASHES, RALLIES, MILESTONES, CONTESTS, CONTEST_FIGHT, CHARGES, HEARING_Q, HEARING_A, LEGAL, POLICIES, POLICY_PER_YEAR, FLASH, FLASH_CHANCE } from '../data/crisis.js?v=20261221z';
export { POLICY_PER_YEAR } from '../data/crisis.js?v=20261221z';
import { OUTCOMES, OUTCOME_AFTER } from '../data/outcomes.js?v=20261221z';
import { CHAIR_EVENTS, CAST_EVENTS, CHAPTERS } from '../data/story.js?v=20261221z';
import { ADVISOR_TYPES, SURNAMES, GIVEN, ROUTINE_PICKS } from '../data/advisors.js?v=20261221z';

// ---------- 난수 (시드 고정) ----------
export function hashSeed(str) {
  let h = 1779033703 ^ str.length;
  for (let i = 0; i < str.length; i++) {
    h = Math.imul(h ^ str.charCodeAt(i), 3432918353);
    h = (h << 13) | (h >>> 19);
  }
  return h >>> 0;
}
export function rand(s) {
  // mulberry32 — 상태를 s.rng 에 저장해 저장/불러오기 후에도 같은 흐름
  let t = (s.rng = (s.rng + 0x6d2b79f5) >>> 0);
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
const gauss = (s) => {
  const u = Math.max(rand(s), 1e-9), v = rand(s);
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
};
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const pick = (s, arr) => arr[Math.floor(rand(s) * arr.length)];

export function randomSeed() {
  const c = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let out = '';
  for (let i = 0; i < 8; i++) out += c[Math.floor(Math.random() * c.length)];
  return out.slice(0, 4) + '-' + out.slice(4);
}

// ---------- 새 게임 ----------
export function newGame({ name, origin, seed, industry: chosen = 'random', advisor = null }) {
  const s = { v: 2, seed, rng: hashSeed(seed) };
  const keys = Object.keys(INDUSTRIES);
  const rolled = pick(s, keys); // 항상 한 번 굴려서, 업종을 골라도 이후 난수 흐름이 같게
  const industry = chosen in INDUSTRIES ? chosen : rolled;
  const ind = INDUSTRIES[industry];
  const per = VALUATION.per[industry] ?? VALUATION.per.default;

  // 재무상태표 (업종 부채비율·차입금의존도) — 시총과 PBR로 자본을 정한다
  // 같은 업종이라도 판마다 회사가 다르다: 규모 ±15%, 부채 0.8~1.25배, 점유율 0.75~1.35배 (TEMP)
  const company = pick(s, COMPANY_NAMES[industry]);
  const capMul = 0.85 + rand(s) * 0.3, debtMul = 0.8 + rand(s) * 0.45, shareMul = 0.75 + rand(s) * 0.6;
  const cap = START_CAP[industry] * capMul;
  const equity = cap / VALUATION.pbr;
  const liab = equity * ind.debtRatio * debtMul / 100;
  const assets = equity + liab;
  const borrowings = assets * ind.borrowDep / 100;
  const cash = assets * TEMP.cashToAssets;
  // 손익: 시총 ÷ PER = 순이익 → 세전이익 → (+이자) → 영업이익 ÷ 업종 영업이익률 = 매출
  const net = cap / per;
  const pretax = net / (1 - TAX_RATE);
  const interest = borrowings * (BASE_RATE + RATINGS[0].spread) / 100;
  const m = ind.margin3y;
  const base = (m[0] + m[1] + m[2]) / 3;
  const amp = (Math.max(...m) - Math.min(...m)) / 2;
  // 시작 업황: 판마다 다르게 (호황 끝물에서 시작할 수도, 바닥에서 시작할 수도) — TEMP
  const cycle0 = clamp((m[2] - base) * 0.3 + gauss(s) * amp * 0.45, -amp, amp);
  const startMargin = Math.max(base * 0.5, base + cycle0);
  const revenue = (pretax + interest) / (startMargin / 100);

  Object.assign(s, {
    name, origin, industry, company, advisor,
    age: TEMP.startAge[origin], year: 2027, mon: 4, // 3월 주총에서 선임 → 4월부터 경영
    month: 0, term: 1, termMonth: 0,
    fin: { cash, otherAssets: assets - cash, borrowings, otherLiab: liab - borrowings, equity, inflated: 0 },
    marketSize: revenue / (TEMP.startShare * shareMul / 100), share: TEMP.startShare * shareMul, startShare: TEMP.startShare * shareMul,
    marginBase: base, cycle: startMargin - base, amp, mods: [],
    baseRate: BASE_RATE, rating: 0, stance: 0, stanceSince: -99,
    g: { ...ORIGINS[origin].gauges }, risk: 0,
    sentiment: 0, cap, startCap: cap, termStartCap: cap, termStartIdx: 1, bestRank: 99, legal: 0, case: null, policyLog: [],
    q: { rev: 0, op: 0, net: 0 }, lastQ: null, y: blankYear(), lastY: null,
    nets: [], caps: [cap],
    flags: {}, later: [], used: [], log: [],
    phase: 'play', pending: [], ended: null,
  });
  s.bestRank = rankOf(s);
  initBoard(s);
  initMacro(s);
  initCast(s);
  s.openFS = snapshotFS(s); s.openFS.opening = true; // 취임 시점 재무상태표 (첫해 비교용)
  s.advisorSince = 0;
  addLog(s, `${ind.name} 기업의 대표이사로 선임됐다.`, true);
  return s;
}
export const COMPANY_NAMES = {
  semi: ['새빛반도체', '한결실리콘', '누리칩스', '다온세미콘', '빛가람전자', '아라반도체'],
  auto: ['한누리모터스', '바람길자동차', '새솔모빌리티', '온길모터스', '가람오토', '하늘차'],
  retail: ['모두리테일', '한아름유통', '늘봄마트', '다모아쇼핑', '이로운리테일', '고운상사'],
  it: ['이음플랫폼', '다리소프트', '누리넷', '한빛테크', '모아톡', '새길데이터'],
  consumer: ['바른생활', '맑은식품', '하루화장품', '다정생활건강', '온새미식품', '푸른잎'],
};
const blankYear = () => ({ rev: 0, op: 0, interest: 0, pretax: 0, tax: 0, net: 0, months: 0 });

// ---------- 파생 값 ----------
export const ind = (s) => INDUSTRIES[s.industry];
export const rateOf = (s) => {
  const r = RATINGS[s.rating];
  const cut = perk(s).rateCut || 0;
  return r.spread == null ? null : s.baseRate + r.spread - cut;
};
export const perk = (s) => (s.advisor ? ADVISOR_TYPES[s.advisor.type].perk : {});
export const assetsOf = (s) => s.fin.cash + s.fin.otherAssets;
export const liabOf = (s) => s.fin.borrowings + s.fin.otherLiab;
export const debtRatio = (s) => (s.fin.equity > 0 ? liabOf(s) / s.fin.equity * 100 : Infinity);
export const priceOf = (s) => Math.round(s.cap * 1e12 / TEMP.sharesOut * (TEMP.startCapForPrice / s.startCap));
export const margin = (s) => s.marginBase + s.cycle + s.mods.reduce((a, x) => a + x.pp, 0) + (s.g.morale - 50) / 40 + macroPP(s) + stancePP(s);
export const annualRevenue = (s) => s.marketSize * s.share / 100;
export function rankOf(s) {
  return RIVALS.filter((r) => r.cap > s.cap).length + 1;
}
// 순위표(상위 29개사) 밖이면 null
export function rankLabel(s) {
  const r = rankOf(s);
  return r >= RANK_LIMIT && s.cap < RIVALS[RIVALS.length - 1].cap ? `${RANK_LIMIT}위 밖` : `${r}위`;
}
export function rankTable(s) {
  const all = RIVALS.map((r) => ({ ...r, me: false })).concat([{ name: s.company, cap: s.cap, me: true }]);
  return all.sort((a, b) => b.cap - a.cap);
}
export function calendar(s) { return { year: s.year, mon: s.mon }; }

function addLog(s, text, notable = false) {
  s.log.push({ y: s.year, m: s.mon, text, notable });
}

// ---------- 한 달 진행 ----------
export function stepMonth(s) {
  if (s.ended) return;
  s.month++; s.termMonth++;
  s.slots = SLOTS; // 대표이사 일정: 매달 2칸
  s.invite = s.g && s.g.reputation >= 45 && rand(s) < 0.07; // 대통령 순방 동행 초청 (TEMP)
  s.mon++; if (s.mon > 12) { s.mon = 1; s.year++; }
  if (s.month % 12 === 0) s.age++;

  // 시장 컨센서스: 이번 달 업황 충격이 오기 전의 추세로 예상치를 쌓는다
  s.q.exp = (s.q.exp || 0) + annualRevenue(s) * (1 + ind(s).growth / 100 / 12) / 12 * margin(s) / 100;

  // 업황: 평균으로 돌아가려는 힘 + 무작위 충격
  const vol = Math.max(0.05, s.amp / 6);
  s.prevCycle = s.cycle;
  // 업황은 '국면'으로 움직인다: 6~18개월마다 다음 국면(목표)이 정해지고, 그쪽으로 천천히 이동 (TEMP)
  if (s.cycT == null || s.month >= s.cycUntil) {
    const opts = [-0.8, -0.35, 0.35, 0.8].map((k) => k * s.amp);
    s.cycT = opts[Math.floor(rand(s) * opts.length)];
    s.cycUntil = s.month + 6 + Math.floor(rand(s) * 13);
  }
  s.cycle = clamp(s.cycle + (s.cycT - s.cycle) * 0.12 + gauss(s) * vol * 0.2, -s.amp * 1.2, s.amp * 1.2);
  stepMacro(s);
  stepMarket(s);
  stepStance(s);
  s.marketSize *= 1 + ind(s).growth / 100 / 12;
  s.mods = s.mods.filter((x) => x.until >= s.month);

  // 손익
  // 수요 변동 + 영업레버리지: 고정비가 있어 매출이 예상에서 벗어난 만큼 이익은 더 크게 움직인다
  // TEMP: 월 수요 변동 ±1.2%, 변동분의 공헌이익률 25%
  const base = annualRevenue(s) / 12, noise = gauss(s) * 0.012;
  const rev = base * (1 + noise);
  const op = base * margin(s) / 100 + base * noise * 0.25;
  const rate = rateOf(s) ?? (s.baseRate + 12);
  const interest = s.fin.borrowings * rate / 100 / 12;
  const pretax = op - interest;
  const tax = Math.max(0, pretax) * TAX_RATE;
  const net = pretax - tax;
  s.fin.cash += net;
  s.fin.equity += net;
  for (const [k, v] of Object.entries({ rev, op, interest, pretax, tax, net })) s.y[k] += v;
  s.y.months++;
  s.q.rev += rev; s.q.op += op; s.q.net += net;
  s.nets.push(net); if (s.nets.length > 12) s.nets.shift();

  // 게이지는 천천히 50으로 돌아간다
  for (const k of Object.keys(s.g)) s.g[k] = clamp(s.g[k] + (50 - s.g[k]) * GAUGE_REVERT, 0, 100);
  s.sentiment *= 0.85;
  s.risk *= 0.995;

  // 예약된 효과
  const due = s.later.filter((x) => x.at <= s.month);
  s.later = s.later.filter((x) => x.at > s.month);
  for (const d of due) {
    const ok = d.chance == null || rand(s) < d.chance;
    if (d.outcome) { resolveOutcome(s, d); continue; }
    if (ok && effectScore(d.effects) < -0.6) { s.pending.push({ type: 'followup', mode: 'bad', from: d.from, after: d.after, text: d.text, effects: d.effects }); addLog(s, d.text, true); }
    else if (ok) { const b = snap(s); applyEffects(s, d.effects); s.pending.push({ type: 'outcome', from: d.from, after: d.after, text: d.text, deltas: diff(b, snap(s)) }); addLog(s, d.text, true); }
    else if (d.fail) { s.pending.push({ type: 'followup', mode: 'fail', from: d.from, after: d.after, text: d.fail, effects: d.effects }); addLog(s, d.fail); }
  }

  updateCap(s);

  // 정기주총 (3월)
  if (s.mon === 3) agm(s);
  // 분기 보고 (3·6·9·12월)
  if (s.mon % 3 === 0) quarterReport(s);
  // 신용등급 (6·12월)
  if (s.mon === 6 || s.mon === 12) ratingReview(s);
  // 결산·감사 (12월)
  if (s.mon === 12) yearEnd(s);

  if (s.termMonth === 12 || s.termMonth === 24 || (s.termMonth === 1 && s.term >= 2)) s.pending.push({ type: 'chapter', idx: Math.min(2, Math.floor(s.termMonth / 12)), term: s.term });
  // 회장 신임이 바닥이면 회장이 해임을 시도한다 (영입·사원 출신)
  if (s.origin !== 'owner' && (s.g.chair ?? 50) < 15 && !s.contest && s.month - (s.lastContest ?? -99) >= 12) { s.contest = { kind: 'chair', stage: 'notice', our: 0, their: 30, next: s.month }; s.lastContest = s.month; }
  // 경영 성과 → 수시 뉴스 (호재·악재·사법) → 법률 리스크 → 수사
  stepMilestones(s);
  stepFlash(s);
  stepLegal(s);
  stepContest(s);

  // 재무 위기 → 워크아웃(부도) 경로
  if (stepDistress(s)) return;

  // 자금 부족
  const minCash = assetsOf(s) * TEMP.minCashToAssets;
  if (s.fin.cash < minCash && !s.pending.some((p) => p.type === 'funding')) {
    if (s.fin.cash < 0 && fundingOptions(s).length === 0) return endGame(s, 'bankrupt');
    s.pending.push({ type: 'funding' });
  }
  if (s.fin.cash < -annualRevenue(s) / 12 * 3) return endGame(s, 'bankrupt');

  // 나이
  if (s.age >= TEMP.retireAge) { s.pending.push({ type: 'news', title: '은퇴', text: `${s.age}세. 이제 물러날 때가 됐다.` }); return endGame(s, 'age'); }
  // 임기 만료
  if (s.termMonth >= 36) s.pending.push({ type: 'vote' });
}

function updateCap(s) {
  const per = VALUATION.per[s.industry] ?? VALUATION.per.default;
  const ttm = s.nets.reduce((a, b) => a + b, 0) * (12 / Math.max(1, s.nets.length));
  // 시장은 업황 사이클을 어느 정도 걸러서 본다: 최근 1년 이익과 '평년 이익'을 섞어 평가 (TEMP: 반반)
  const normal = annualRevenue(s) * s.marginBase / 100 * (1 - TAX_RATE);
  const earn = ttm * 0.5 + normal * 0.5;
  const fair = earn > 0 ? earn * per : Math.max(0.5, s.fin.equity * VALUATION.pbr * 0.6);
  const mood = 1 + (s.g.shareholder - 50) / 250 + (s.g.reputation - 50) / 500 + s.sentiment / 100 + (s.stance || 0) * 0.02; // 공격적이면 성장 프리미엄
  const target = Math.max(0.3, fair * mood * (s.mkt?.idx ?? 1)); // 시장 전체 분위기(지수)를 함께 탄다
  // 시장이 빠지면 그달 바로 같이 빠지고, 오르면 같이 오른다 (베타 1)
  if (s.mkt?.prev) s.cap *= s.mkt.idx / s.mkt.prev;
  // 이유 없는 등락도 있다 (TEMP: 월 3.5%), 공격적일수록 크게 출렁인다
  s.cap = Math.max(0.3, s.cap + (target - s.cap) * 0.25 + s.cap * gauss(s) * 0.035 * (1 + 0.25 * (s.stance || 0)));
  // 과열 후 조정: 석 달 새 25% 넘게 오르면 차익 실현 매물이 나올 수 있다 (TEMP)
  const c3 = s.caps.length >= 3 ? s.cap / s.caps[s.caps.length - 3] - 1 : 0;
  if (c3 > 0.25 && rand(s) < 0.35) { s.cap *= 1 - (0.06 + rand(s) * 0.08); s.pending.push({ type: 'flash', tone: 'bad', title: '차익 실현 매물', text: '단기간에 너무 올랐다는 경계감에 차익 실현 매물이 쏟아졌다.', deltas: [] }); }
  s.caps.push(s.cap); if (s.caps.length > 60) s.caps.shift();
  s.termPeak = Math.max(s.termPeak || s.cap, s.cap);
  s.bestRank = Math.min(s.bestRank, rankOf(s));
}

// ---------- 정기 이벤트 ----------
function quarterReport(s) {
  const q = { ...s.q, quarter: s.mon / 3, year: s.year };
  const expect = s.q.exp || q.op;
  q.oneOff = s.q.oneOff || 0;
  const adj = q.op - q.oneOff;                       // 일회성 비용 제외 영업이익
  const surprise = expect !== 0 ? (adj - expect) / Math.abs(expect) * 100 : 0;
  q.expect = expect; q.surprise = surprise;
  const priceBefore = priceOf(s);
  const jump = clamp(surprise * 0.3, -12, 12);
  s.cap = Math.max(0.3, s.cap * (1 + jump / 100));
  s.sentiment += clamp(surprise * 0.1, -3, 3);
  q.jump = jump; q.priceBefore = priceBefore; q.priceAfter = priceOf(s);
  s.g.shareholder = clamp(s.g.shareholder + clamp(surprise * 0.25, -6, 6), 0, 100);
  s.pending.push({ type: 'quarter', q, review: s.mon !== 12 && s.risk > 70 });
  s.lastQ = q;
  s.q = { rev: 0, op: 0, net: 0, exp: 0, oneOff: 0 };
  s.pending.push({ type: 'return' });
}

function ratingReview(s) {
  const coverage = s.y.interest > 0 ? s.y.op / s.y.interest : 99;
  const dr = debtRatio(s);
  const base = ind(s).debtRatio;
  let score = 0;
  if (dr > base * 2) score--; if (dr > base * 3) score--;
  if (dr < base) score++;
  if (coverage < 1) score -= 2; else if (coverage < 3) score--; else if (coverage > 8) score++;
  if (s.fin.cash < 0) score--;
  const before = s.rating;
  if (s.ratingBonus) { score += 1; s.ratingBonus = 0; }
  if ((s.stance || 0) <= -1) score += 1; else if ((s.stance || 0) >= 2) score -= 1; // 보수적 재무 운용은 등급에 유리 // 신용평가사 미팅 효과 (한 번)
  if (score <= -2) s.rating = Math.min(RATINGS.length - 1, s.rating + 1);
  else if (score >= 2) s.rating = Math.max(0, s.rating - 1);
  if (s.rating !== before) {
    const up = s.rating < before;
    const pb = priceOf(s);
    s.cap = Math.max(0.3, s.cap * (up ? 1.03 : 0.94));
    const dp = (priceOf(s) / pb - 1) * 100;
    const text = `신용평가사가 등급을 ${RATINGS[before].grade} → ${RATINGS[s.rating].grade}로 ${up ? '올렸다' : '내렸다'}. 주가 ${dp > 0 ? '+' : ''}${dp.toFixed(1)}%.`;
    s.pending.push({ type: 'news', title: '신용등급 ' + (up ? '상향' : '하향'), text });
    addLog(s, text, !up);
  }
}

function yearEnd(s) {
  const fsBefore = snapshotFS(s);
  let opinion = '적정', restated = 0;
  const p = clamp(s.risk / 100, 0, 0.9);
  if (s.fin.inflated > 0 && rand(s) < p) {
    restated = s.fin.inflated; s.flags.restated = (s.flags.restated || 0) + 1;
    s.fin.otherAssets -= restated; s.fin.equity -= restated; s.y.op -= restated; s.y.net -= restated;
    opinion = s.risk >= 80 ? '부적정' : s.risk >= 40 ? '한정' : '적정';
    s.fin.inflated = 0;
    const hit = 1 - (perk(s).auditShield || 0);
    s.g.shareholder = clamp(s.g.shareholder - 22 * hit, 0, 100);
    s.g.reputation = clamp(s.g.reputation - 18 * hit, 0, 100);
    s.g.board = clamp(s.g.board - 10 * hit, 0, 100);
    s.flags.auditPriceBefore = priceOf(s);
    s.cap = Math.max(0.3, s.cap * (1 - (opinion === '적정' ? 12 : opinion === '한정' ? 22 : 32) * hit / 100));
    addLog(s, `외부감사에서 회계 처리가 적발돼 이익을 ${fmt(restated)} 깎는 수정을 했다. 감사의견: ${opinion}.`, true);
    s.risk = 0;
  }
  s.flags.lastOpinion = opinion;
  if (opinion !== '적정') s.flags.badOpinion = opinion;
  s.pending.push({ type: 'yearEnd', year: s.year, fs: snapshotFS(s), fsBefore: restated ? fsBefore : null, restated, opinion, prev: s.lastY || s.openFS,
    priceBefore: restated ? s.flags.auditPriceBefore : null, priceAfter: restated ? priceOf(s) : null });
  s.lastY = snapshotFS(s);
  s.y = blankYear();
}

export function snapshotFS(s) {
  return {
    year: s.year, months: s.y.months,
    bs: { cash: s.fin.cash, otherAssets: s.fin.otherAssets, assets: assetsOf(s), borrowings: s.fin.borrowings, otherLiab: s.fin.otherLiab, liab: liabOf(s), equity: s.fin.equity },
    is: { rev: s.y.rev, op: s.y.op, interest: s.y.interest, pretax: s.y.pretax, tax: s.y.tax, net: s.y.net },
  };
}

// ---------- 효과 적용 ----------
export function applyEffects(s, e = {}, from = null) {
  const R = annualRevenue(s);
  if (e.cash) {
    const x = R * e.cash / 100;
    s.fin.cash += x;
    const a = e.asset && x < 0 ? Math.min(-x, R * e.asset / 100) : 0;
    if (a) s.fin.otherAssets += a;                        // 현금 → 설비·지분 (자본 변화 없음)
    const exp = x < 0 ? x + a : 0;                        // 자산으로 남지 않는 부분은 비용
    if (exp < 0) {                                        // 비용 지출 → 그 분기 손익에 비용으로 반영 → 이익잉여금(자본) 감소
      s.fin.equity += exp;
      s.y.op += exp; s.y.pretax += exp; s.y.net += exp; s.q.op += exp; s.q.net += exp;
      s.q.oneOff = (s.q.oneOff || 0) + exp; // 시장은 일회성 비용을 걸러서 본다 (기대치 비교·기업가치 평가에서 제외)
    }
    if (x > 0) s.fin.otherAssets -= x;                    // 자산 매각 → 장부가로 처분
  }
  if (e.issueEquity) { s.fin.otherAssets += R * e.issueEquity / 100; s.fin.equity += R * e.issueEquity / 100; }
  if (e.buyback) { const x = R * e.buyback / 100; s.fin.cash -= x; s.fin.equity -= x; }
  // 점유율이 높을수록 더 늘리기 어렵다 (선두 업체는 경쟁사가 집중 견제) — TEMP
  if (e.share) s.share = clamp(s.share + (e.share > 0 ? e.share * clamp(1 - (s.share - 10) / 40, 0.3, 1) : e.share), 1, 60);
  if (e.margin) s.mods.push({ pp: e.margin.pp, until: s.month + e.margin.months });
  if (e.sentiment) { s.cap = Math.max(0.3, s.cap * (1 + e.sentiment / 100)); s.sentiment += e.sentiment * 0.3; }
  if (e.cycle) s.cycle -= s.amp * Math.abs(e.cycle);
  if (e.baseRate) s.baseRate += e.baseRate;
  for (const k of ['shareholder', 'board', 'morale', 'reputation', 'chair']) {
    if (!e[k]) continue;
    if (s.g[k] == null) continue;
    let v = k === 'morale' && e[k] < 0 && perk(s).moraleGuard ? e[k] * perk(s).moraleGuard : e[k];
    if (v > 0) v *= clamp((100 - s.g[k]) / 50, 0.15, 1); // 이미 높으면 더 올리기 어렵다 (TEMP)
    s.g[k] = clamp(s.g[k] + v, 0, 100);
  }
  if (e.risk) s.risk = clamp(s.risk + e.risk, 0, 100);
  // 숨은 법률 리스크: 꼼수·덮기·이해충돌이 쌓이면 수사로 이어질 수 있다 (TEMP)
  const lg = (e.risk > 0 ? e.risk * 0.5 : 0) + (e.inflate > 0 ? e.inflate * 12 : 0) + (e.legal || 0);
  if (lg) s.legal = clamp((s.legal || 0) + lg, 0, 100);
  if (e.capJump) s.cap = Math.max(0.3, s.cap * (1 + e.capJump)); // 실적과 무관한 주가 급등락 (억까·억빠)
  if (e.repay) { const room = Math.max(0, s.fin.cash - assetsOf(s) * TEMP.minCashToAssets * 1.5); const x = Math.min(room, s.fin.borrowings, annualRevenue(s) * e.repay / 100); s.fin.cash -= x; s.fin.borrowings -= x; }
  if (e.seatF) flipSeats(s, 'F', e.seatF);
  if (e.seatH) flipSeats(s, 'H', e.seatH);
  if (e.inflate) {
    const x = R * e.inflate / 100;
    s.fin.inflated += x; s.fin.otherAssets += x; s.fin.equity += x; s.y.op += x; s.y.net += x; s.q.op += x;
  }
  if (e.later) for (const l of e.later) s.later.push({ ...l, at: s.month + l.after, from: from || l.from || null });
}

// ---------- 사건 ----------
export function drawEvent(s) {
  initCast(s);
  { const se = drawStoryEvent(s); if (se) return se; }
  if (s.deferred && s.month >= s.deferred.at) {
    const id = s.deferred.id; s.deferred = null;
    const ev = id.startsWith('P-') ? policyEvent(s, id.slice(2)) : EVENTS.find((e) => e.id === id);
    if (ev) return { ...ev, deferred: true };
  }
  if (rand(s) < 0.12) {
    const pool = SHOCKS.filter((x) => (!x.industries || x.industries.includes(s.industry)) && (!x.cond || eventCond(s, x.cond)) && (!x.rare || rand(s) < 0.3));
    const sh = pick(s, pool);
    const b = snap(s);
    let fx = sh.effects;
    if (s.govShield && (fx.sentiment < 0 || fx.reputation < 0 || fx.share < 0 || fx.cash < 0)) {
      fx = Object.fromEntries(Object.entries(fx).map(([k, v]) => [k, typeof v === 'number' && v < 0 && k !== 'baseRate' ? v / 2 : v]));
      s.govShield = 0;
      addLog(s, '정부와 미리 소통해 둔 덕에 충격이 줄었다.');
    }
    applyEffects(s, fx);
    addLog(s, sh.text);
    return { shock: true, ...sh, deltas: diff(b, snap(s)) };
  }
  const pool = EVENTS.filter((e) =>
    !s.used.includes(e.id) &&
    (!e.industries || e.industries.includes(s.industry)) &&
    (!e.requires || s.flags[e.requires]) &&
    (!e.months || e.months.includes(s.mon)) &&
    (!e.origin || e.origin === s.origin) &&
    (!e.term2 || s.term >= 2) &&
    (!e.cond || eventCond(s, e.cond)));
  if (!pool.length) return null;
  // 업종 전용 사건은 조금 더 자주
  const weighted = pool.flatMap((e) => (e.industries || e.origin || e.term2 || e.cond || (e.kind === 'big' && (s.stance || 0) >= 1) ? [e, e] : [e]));
  let ev = pick(s, weighted);
  s.used.push(ev.id);
  if (ev.onShow) applyEffects(s, ev.onShow);
  if (ev.textBy) ev = { ...ev, text: ev.textBy[s.industry] };
  return ev;
}
export function visibleChoices(s, ev) {
  return ev.choices.filter((c) => !c.only || c.only === s.origin);
}
export function choose(s, ev, choice) {
  const b = snap(s);
  if (choice.borrow) borrowRaw(s, annualRevenue(s) * choice.borrow / 100);
  applyEffects(s, choice.effects, ev.title);
  if (choice.sets) s.flags[choice.sets] = true;
  if (choice.policy) s.policyLog.push({ id: choice.policy, year: s.year, month: s.month });
  trackChoice(s, choice);
  recordSin(s, ev, choice);
  addLog(s, `「${ev.title}」 — ${choice.label}.`, ev.kind === 'big' || ev.kind === 'politics');
  const pending = (choice.effects.later || []).map((l) => ({ after: l.after, chance: l.chance }));
  return { deltas: diff(b, snap(s)), pending };
}

// ---------- 즉시 결과 표시용: 전후 비교 ----------
export function snap(s) {
  return { price: priceOf(s), cap: s.cap, cash: s.fin.cash, rev: annualRevenue(s), share: s.share, margin: margin(s),
    debt: debtRatio(s), shareholder: s.g.shareholder, board: s.g.board, morale: s.g.morale, reputation: s.g.reputation, chair: s.g.chair ?? 50, seatF: boardCount(s).F, seatH: boardCount(s).H };
}
export function diff(a, b) {
  const out = [];
  const pc = (x, y) => (x ? (y / x - 1) * 100 : 0);
  const dp = pc(a.price, b.price);
  if (Math.abs(dp) >= 0.05) out.push({ k: 'price', label: '주가', v: `${dp > 0 ? '+' : ''}${dp.toFixed(1)}%`, up: dp > 0, note: dp >= 3 ? '시장이 호재로 받아들입니다' : dp <= -3 ? '시장이 악재로 받아들입니다' : '' });
  const dc = b.cash - a.cash;
  if (Math.abs(dc) >= 0.005) out.push({ k: 'cash', label: '현금', v: `${dc > 0 ? '+' : ''}${fmt(dc)}`, up: dc > 0 });
  const dr = b.rev - a.rev;
  if (Math.abs(dr) >= 0.005) out.push({ k: 'rev', label: '연 매출', v: `${dr > 0 ? '+' : ''}${fmt(dr)}`, up: dr > 0, note: `점유율 ${b.share.toFixed(1)}%` });
  const dm = b.margin - a.margin;
  if (Math.abs(dm) >= 0.05) out.push({ k: 'margin', label: '영업이익률', v: `${dm > 0 ? '+' : ''}${dm.toFixed(1)}%p`, up: dm > 0 });
  const dd = b.debt - a.debt;
  if (Math.abs(dd) >= 1) out.push({ k: 'debt', label: '부채비율', v: `${dd > 0 ? '+' : ''}${dd.toFixed(0)}%p`, up: dd < 0 });
  for (const [k, label] of [['shareholder', '주주 신뢰'], ['board', '이사회'], ['morale', '직원 사기'], ['reputation', '평판'], ['chair', '회장 신임']]) {
    const d = b[k] - a[k];
    if (Math.abs(d) >= 1) out.push({ k, label, v: d > 0 ? (d >= 8 ? '크게 오름' : '오름') : (d <= -8 ? '크게 떨어짐' : '떨어짐'), up: d > 0 });
  }
  if (b.seatF > a.seatF) out.push({ k: 'seat', label: '우호 이사', v: `+${b.seatF - a.seatF}석`, up: true });
  if (b.seatH > a.seatH) out.push({ k: 'seat', label: '비우호 이사', v: `+${b.seatH - a.seatH}석`, up: false });
  return out;
}

// ---------- 자금 조달 ----------
export function fundingOptions(s) {
  const r = RATINGS[s.rating];
  // 목표 현금(총자산의 일정 비율)까지 채우는 금액
  const amt = Math.max(assetsOf(s) * TEMP.cashToAssets - s.fin.cash, assetsOf(s) * 0.02);
  const out = [];
  if (r.spread != null) {
    out.push({ id: 'bank', label: '은행 대출', amt, rate: rateOf(s) + 0.3 });
    if (r.bond) out.push({ id: 'bond', label: '회사채 발행', amt: amt * 1.5, rate: rateOf(s) });
    out.push({ id: 'cp', label: '기업어음(CP)', amt: amt * 0.6, rate: rateOf(s) - 0.2 });
  }
  if (s.fin.otherAssets > amt) out.push({ id: 'sell', label: '자산 매각', amt: amt * 0.8, rate: null });
  // 재무 위기가 깊어지면 돈 빌릴 곳이 사라진다
  const d = s.distress || 0;
  if (d >= DISTRESS.noBond) return out.filter((o) => o.id !== 'bond' && (d < DISTRESS.noLoan || o.id === 'sell'));
  return out;
}
function borrowRaw(s, x) { s.fin.cash += x; s.fin.borrowings += x; }
export function fund(s, id) {
  const o = fundingOptions(s).find((x) => x.id === id);
  if (!o) return;
  if (id === 'sell') { s.fin.otherAssets -= o.amt / 0.8; s.fin.cash += o.amt; s.fin.equity -= o.amt / 0.8 - o.amt; s.share = clamp(s.share - 1, 1, 60); }
  else borrowRaw(s, o.amt);
  addLog(s, `${o.label}로 ${fmt(o.amt)}을 조달했다.`, id === 'sell');
}

// ---------- 주주환원 ----------
// 분기 주주환원: 최근 1년 순이익의 몇 %를 (연 기준) 돌려주나 (TEMP)
export const RETURN_RATE = { div: 0.25, divUp: 0.45, buyback: 0.3, none: 0 };
export const sharesOf = (s) => TEMP.sharesOut * s.startCap / TEMP.startCapForPrice; // 주가 10만 원 출발 기준 주식 수
export function returnOptions(s) {
  const ttm = Math.max(0, s.nets.reduce((a, b) => a + b, 0) * 12 / Math.max(1, s.nets.length)); // 연 환산 순이익
  const shares = sharesOf(s);
  return [['div', '배당 유지'], ['divUp', '배당 확대'], ['buyback', '자사주 매입 후 소각'], ['none', '환원 없이 투자 재원으로']].map(([k, label]) => {
    const amt = ttm * RETURN_RATE[k] / 4;
    const per = Math.round(amt * 1e12 / shares / 10) * 10;
    const note = k === 'none' ? '돌려주지 않고 투자에 씁니다 (1년간 이익률 +0.15%p, 주주 신뢰 소폭 하락)'
      : !amt ? '최근 1년 적자라 재원이 없습니다'
      : k === 'buyback' ? `${fmt(amt)} 규모 자사주를 사서 소각합니다 (주당 ${per.toLocaleString()}원어치, 연 순이익의 ${RETURN_RATE[k] * 100}%)`
      : `분기 배당 ${fmt(amt)} · 주당 ${per.toLocaleString()}원 (연 배당성향 ${RETURN_RATE[k] * 100}%)`;
    return { k, label, amt, per, note };
  });
}
export function shareholderReturn(s, kind) {
  s.noneStreak = kind === 'none' ? (s.noneStreak || 0) + 1 : 0;
  const P = prof(s); P.returns++; if (kind === 'divUp' || kind === 'buyback') P.holder += 1; else if (kind === 'none') P.holder -= 1;
  const ttm = Math.max(0, s.nets.reduce((a, b) => a + b, 0) * 12 / Math.max(1, s.nets.length)); // 연 환산 순이익
  const x = ttm * (RETURN_RATE[kind] || 0) / 4;
  if (x) { s.fin.cash -= x; s.fin.equity -= x; }
  if (kind === 'div') s.g.shareholder = clamp(s.g.shareholder + 2, 0, 100);
  if (kind === 'divUp') { s.g.shareholder = clamp(s.g.shareholder + 5, 0, 100); s.sentiment += 2; }
  if (kind === 'buyback') { s.sentiment += 4; s.g.shareholder = clamp(s.g.shareholder + 3, 0, 100); }
  if (kind === 'none') { s.g.shareholder = clamp(s.g.shareholder - 1.5, 0, 100); s.mods.push({ pp: 0.15, until: s.month + 12 }); } // 남긴 돈을 투자 → 1년간 이익률 소폭 개선
}

// ---------- 연임 주총 ----------
export function vote(s) {
  const o = ORIGINS[s.origin];
  const friendly = o.friendlyStake * (s.origin === 'owner' ? clamp(0.5 + (s.g.chair ?? 60) / 100, 0.6, 1.2) : 1); // 오너는 아버지 신임에 따라 가족 표가 갈린다
  const bigHolder = s.origin === 'owner' ? 0 : 30;                 // TEMP: 대주주 지분
  const bigShare = s.origin === 'owner' ? 1 : clamp(((s.g.chair ?? s.g.board) - 20) / 40, 0, 1); // 대주주(회장)는 신임만큼 찬성 (TEMP)
  const bigYes = bigShare >= 0.5;
  const rest = 100 - friendly - bigHolder;
  const absChg = s.cap / s.termStartCap - 1;
  const relChg = (s.cap / s.termStartCap) / ((s.mkt?.idx ?? 1) / (s.termStartIdx || 1)) - 1; // 시장 대비 성과
  const drawdown = Math.max(0, (s.termPeak || s.cap) / s.cap - 1);                          // 임기 중 고점 대비 얼마나 빠졌나
  // 주주는 절대 주가 + 시장보다 잘했는지 + '한때 더 좋았는데'라는 실망을 함께 본다 (TEMP)
  const priceChg = absChg * 0.45 + relChg * 0.55 - Math.min(0.3, drawdown) * 0.35;
  // 주가가 핵심: 그대로면 아슬아슬, +20% 이상이면 무난, -20%면 어려움 (TEMP)
  // 연임을 거듭할수록 주주 눈높이가 올라간다: 3기 도전부터 매번 기준 상향 (TEMP)
  let rate = VOTE_BASE - Math.max(0, s.term - 1) * TERM_HARDER + clamp(priceChg, -0.5, 0.6) * 0.8 + (s.g.shareholder - 50) / 100 * 0.4 + (s.g.reputation - 50) / 100 * 0.15;
  if (s.flags.lastOpinion && s.flags.lastOpinion !== '적정') rate -= 0.2;
  rate = clamp(rate, 0.05, 0.95);
  const yes = friendly + bigHolder * bigShare + rest * rate;
  const pass = yes > 50;
  return { yes, pass, bigYes, priceChg, absChg, relChg, drawdown, friendly, bigHolder, rate };
}
export function resolveVote(s, result) {
  s.pending = s.pending.filter((p) => p.type !== 'vote');
  if (!result.pass) {
    addLog(s, `연임 주총에서 찬성 ${result.yes.toFixed(1)}%로 연임안이 부결됐다.`, true);
    return endGame(s, 'voted');
  }
  s.term++; s.termMonth = 0; s.termStartCap = s.cap; s.termPeak = s.cap; s.termStartIdx = s.mkt?.idx ?? 1;
  addLog(s, `찬성 ${result.yes.toFixed(1)}%로 ${s.term}기 연임에 성공했다.`, true);
}

// ---------- 은퇴·종료 ----------
export function retire(s) { addLog(s, '스스로 물러나기로 했다.', true); endGame(s, 'retire'); }

export function endGame(s, how) {
  if (s.ended) return;
  s.ended = { how, title: titleOf(s, how), story: storyOf(s, how), rank: rankOf(s), bestRank: s.bestRank };
  s.phase = 'ended';
}
function titleOf(s, how) {
  if (how === 'bankrupt') return '부도를 낸 CEO';
  if (how === 'jailed') return '수감된 CEO';
  if (how === 'ousted') return '경영권을 빼앗긴 CEO';
  if (how === 'fired') return '이사회에서 해임된 CEO';
  const bad = s.flags.badOpinion;
  if (how === 'voted') return bad ? '분식의 끝은 주총장' : (s.term === 1 ? '단임으로 끝난 CEO' : `${s.term}기에서 멈춘 CEO`);
  const r = s.bestRank;
  if (r === 1) return '시총 1위, 전설의 CEO';
  if (r <= 3) return '재계의 거인';
  if (r <= 10) return '10대 기업을 만든 CEO';
  if (s.industry === 'retail' && r < RANK_LIMIT) return '유통 공룡의 탄생';
  if (s.origin === 'insider' && s.term >= 2) return '샐러리맨 신화';
  if (how === 'retire') {
    const perf = s.cap / s.termStartCap - 1; // 마지막 임기 동안의 주가
    if (perf < -0.15) return '등 떠밀리듯 물러난 CEO';
    if (perf < 0.05) return '조용히 물러난 CEO';
  }
  return how === 'age' ? '끝까지 자리를 지킨 CEO' : '박수 받으며 떠난 CEO';
}
function storyOf(s, how) {
  const o = ORIGINS[s.origin];
  const first = `${ind(s).name} 기업에 ${o.name} 대표로 취임했다.`;
  const notable = s.log.filter((x) => x.notable).slice(1);
  const pickN = notable.length <= 4 ? notable : [notable[0], notable[Math.floor(notable.length / 3)], notable[Math.floor(notable.length * 2 / 3)], notable[notable.length - 1]];
  const end = { bankrupt: '결국 회사는 부도를 맞았다.', jailed: '그는 대표이사 자리에서 구속돼 수감됐다.', ousted: '임시주총 표대결에서 져 대표이사 자리에서 물러났다.', voted: '주주들은 그를 다시 선택하지 않았다.', fired: '이사회는 그를 대표이사 자리에서 끌어내렸다.', retire: '그는 스스로 물러났다.', age: `${s.age}세, 은퇴했다.` }[how];
  return [first, ...pickN.map((x) => x.text), end];
}

// ---------- 표시용 ----------
export function fmt(x) {
  const neg = x < 0; const v = Math.abs(x);
  let t;
  if (v >= 1) t = (v >= 100 ? Math.round(v).toLocaleString('ko-KR') : v.toFixed(1)) + '조';
  else t = Math.round(v * 10000).toLocaleString('ko-KR') + '억';
  return (neg ? '-' : '') + t;
}
export function turnMonths(s) { return s.term === 1 ? 1 : 3; }

// ---------- 비서실장 ----------
export function makeCandidates(seed) {
  const r = { rng: hashSeed(seed + '#advisor') };
  const types = Object.keys(ADVISOR_TYPES);
  for (let i = types.length - 1; i > 0; i--) { const j = Math.floor(rand(r) * (i + 1)); [types[i], types[j]] = [types[j], types[i]]; }
  const used = new Set();
  return types.map((type) => {
    const T = ADVISOR_TYPES[type];
    let sur; do { sur = pick(r, SURNAMES); } while (used.has(sur)); used.add(sur);
    return { type, name: sur + pick(r, GIVEN), age: 48 + Math.floor(rand(r) * 16), bio: pick(r, T.bios), phrase: pick(r, T.phrases) };
  });
}

// 선택지 효과를 비교 가능한 숫자로 (나중 효과는 확률·지연을 감안해 절반)
function features(c) {
  const f = { cash: 0, share: 0, margin: 0, sentiment: 0, shareholder: 0, board: 0, morale: 0, reputation: 0, risk: 0, inflate: 0 };
  const add = (e, k = 1) => {
    if (!e) return;
    if (e.cash && !e.asset) f.cash += e.cash * k;
    if (e.buyback) { f.cash -= e.buyback * k; f.sentiment += 2 * k; }
    if (e.share) f.share += e.share * k;
    if (e.margin) f.margin += e.margin.pp * e.margin.months / 12 * k;
    if (e.issueEquity) f.sentiment -= 2 * k;
    for (const x of ['sentiment', 'shareholder', 'board', 'morale', 'reputation', 'risk', 'inflate']) if (e[x]) f[x] += e[x] * k;
    if (e.later) for (const l of e.later) add(l.effects, 0.5 * (l.chance ?? 1));
  };
  add(c.effects);
  if (c.borrow) f.cash -= c.borrow * 0.1; // 빚 부담
  return f;
}
const POS = { cash: '현금이 들어옵니다', share: '점유율을 지킬 수 있습니다', margin: '이익률이 좋아집니다', sentiment: '시장이 반길 겁니다', shareholder: '주주들이 반길 겁니다', board: '이사회가 좋아할 겁니다', morale: '직원들이 힘을 얻습니다', reputation: '회사 평판에 도움이 됩니다', inflate: '이번 실적이 좋아 보이게 됩니다' };
const NEG = { cash: '돈은 들지만', share: '점유율은 조금 내주지만', margin: '이익률은 잠시 떨어지지만', morale: '직원 반발은 감수하셔야 하지만', reputation: '여론은 나빠질 수 있지만', board: '이사회는 불편해하겠지만', shareholder: '주주 반응은 차갑겠지만', sentiment: '주가는 잠시 흔들리겠지만' };

export function recommend(s, ev, choices) {
  if (!s.advisor) return null;
  const T = ADVISOR_TYPES[s.advisor.type];
  const scored = choices.map((c, i) => {
    const f = features(c);
    let score = Object.entries(T.w).reduce((a, [k, w]) => a + w * f[k], 0);
    if (s.board && boardNeed(s, ev, c) && passChance(s, ev, c) < 0.5) score -= 50; // 이사회에서 막힐 안은 권하지 않는다
    return { i, f, score };
  });
  const best = scored.reduce((a, b) => (b.score > a.score ? b : a));
  const f = best.f;
  const contrib = Object.keys(POS).map((k) => ({ k, v: (T.w[k] || 0) * f[k] }));
  const pos = contrib.filter((x) => x.v > 0 && f[x.k] > 0).sort((a, b) => b.v - a.v).slice(0, 2).map((x) => POS[x.k]);
  const negKey = Object.keys(NEG).filter((k) => f[k] < 0).sort((a, b) => f[a] * (T.w[a] || 0) - f[b] * (T.w[b] || 0))[0];
  let text;
  if (s.advisor.type === 'principle' && choices.some((c) => features(c).inflate > 0) && f.inflate <= 0)
    text = '숫자를 꾸미는 건 결국 감사에서 문제가 됩니다. 보수적으로 처리하시죠.';
  else if (!pos.length) {
    const others = choices.filter((_, i) => i !== best.i).map(features);
    if (f.risk <= 0 && others.some((x) => x.risk > 0 || x.inflate > 0)) text = '괜히 숫자를 건드리지 않는 게 낫습니다.';
    else if (others.some((x) => x.morale < 0 || x.reputation < 0)) text = '다른 길은 뒷말이 나옵니다. 이쪽이 조용합니다.';
    else text = '어느 쪽도 아프지만, 이게 상처가 가장 작습니다.';
  }
  else text = (negKey ? NEG[negKey] + ' ' : '') + pos.join('. ') + '.';
  return { index: best.i, text: `${s.advisor.phrase} ${text}` };
}
export function routinePick(s, kind, ids) {
  if (!s.advisor) return null;
  const p = ROUTINE_PICKS[s.advisor.type][kind];
  if (kind === 'return') return p;
  return p.find((id) => ids.includes(id)) ?? null;
}

// ---------- 이사회 (9석: 독립이사 5 + 사내이사 4) ----------
// 상법 제393조: 중요한 자산의 처분·양도, 대규모 재산의 차입 등은 이사회 결의 (과반 출석, 출석 과반 찬성)
// 상법 제398조: 이사·주요주주 등과 회사의 거래는 이사 3분의 2 이상 승인
// 성향: F 우호 · N 중립 · H 비우호. 시작 구성·확률은 전부 TEMP
const START_BOARD = { owner: { F: 5, H: 1 }, hired: { F: 2, H: 1 }, insider: { F: 3, H: 1 } };
export function initBoard(s) {
  const base = START_BOARD[s.origin];
  let F = clamp(base.F + Math.floor(rand(s) * 3) - 1, 1, 7);
  let H = clamp(base.H + (rand(s) < 0.35 ? 1 : 0), 0, 3);
  const seats = [];
  for (let i = 0; i < 9; i++) {
    const stance = i < F ? 'F' : i < F + H ? 'H' : 'N';
    seats.push({ kind: i % 9 < 5 ? 'indep' : 'inside', stance, ends: s.year + 1 + (i % 3) });
  }
  // 섞기 (사내/독립 위치와 성향이 고정되지 않게)
  for (let i = seats.length - 1; i > 0; i--) { const j = Math.floor(rand(s) * (i + 1)); [seats[i].stance, seats[j].stance] = [seats[j].stance, seats[i].stance]; }
  s.board = seats;
}
export const boardCount = (s) => (s.board || []).reduce((a, x) => (a[x.stance]++, a), { F: 0, N: 0, H: 0 });

// 이 선택지가 이사회 결의를 거쳐야 하는가
export function boardNeed(s, ev, c) {
  const e = c.effects || {};
  if (c.board) return { quorum: 'majority', law: '상법 제393조 — 중요한 자산의 처분·대규모 차입 등은 이사회 결의' };
  if (ev.id === 'C5' && /몰아/.test(c.label)) return { quorum: 'twoThirds', law: '상법 제398조 — 주요주주 등과의 거래, 이사 3분의 2 이상 승인' };
  // 실제로 돈·자산이 크게 움직이는 실행 안건만 (아무것도 안 하는 선택은 표결 대상 아님)
  const big = c.borrow || e.issueEquity || (e.asset && e.asset >= 2) || (e.cash && Math.abs(e.cash) >= 1.5) || e.buyback || (e.share && Math.abs(e.share) >= 2 && (e.cash || e.asset));
  if (big) return { quorum: 'majority', law: '상법 제393조 — 중요한 자산의 처분·대규모 차입 등은 이사회 결의' };
  return null;
}
// 안건이 얼마나 무리한가 (0~1): 중립 이사의 판단 기준
function riskiness(s, ev, c) {
  const f = features(c);
  let r = 0.2; // 큰 안건은 기본적으로 검토 부담이 있다 (TEMP)
  if (s.strictUntil && s.month < s.strictUntil) r += 0.12; // 조건부 승인 뒤에는 이사회가 더 깐깐하다
  if (f.risk > 0 || f.inflate > 0) r += 0.35;
  if (c.borrow && debtRatio(s) > ind(s).debtRatio * 1.3) r += 0.25;
  if (c.effects?.issueEquity) r += 0.1;
  if (f.reputation < 0) r += Math.min(0.3, -f.reputation / 30);
  if (f.cash < -2) r += 0.1;
  if (ev.id === 'C5') r += 0.3;
  // 회사 상황이 나쁠 때의 무리수 (TEMP)
  if (c.borrow && s.rating >= 2) r += 0.2;                                        // BBB 이하에서 또 빚
  if (c.effects?.issueEquity && s.g.shareholder < 50) r += 0.25;                 // 신뢰 낮을 때 지분 희석
  if (f.cash < 0 && s.fin.cash < assetsOf(s) * TEMP.minCashToAssets * 1.5) r += 0.3; // 현금 바닥인데 큰 지출
  if (f.morale < -5 && s.g.morale < 35) r += 0.25;                               // 사기 바닥인데 또 깎기
  if (f.reputation < 0 && s.g.reputation < 35) r += 0.2;                          // 평판 바닥인데 또 깎기
  if (c.revised) r *= 0.5;                                                       // 규모를 줄여 재상정하면 부담이 줄어든다
  return clamp(r, 0, 1);
}
export function boardVote(s, ev, c) {
  const need = boardNeed(s, ev, c);
  if (!need) return { need: null, votes: [], yes: 9, no: 0, pass: true, risk: 0 }; // 결의 대상이 아니면 대표 전결
  const risk = riskiness(s, ev, c);
  const mood = (s.g.board - 50) / 150;
  const votes = s.board.map((d) => {
    const p = d.stance === 'F' ? 0.97 - risk * 0.25 : d.stance === 'N' ? 0.8 - risk * 1.0 + mood : 0.25 - risk * 0.3 + mood;
    let yes = rand(s) < clamp(p, 0.02, 0.99);
    if (c.force && d.stance !== 'H') yes = true;                 // 오너 권한으로 밀어붙이기
    if (c.insideYes && d.kind === 'inside' && rand(s) < 0.7) yes = true; // 대주주가 사내이사 표를 모아 줌 (다 따르지는 않음)
    return { ...d, yes };
  });
  // 설득·조건 수용: 반대표 일부를 돌린다 (중립 먼저)
  for (let k = 0; k < (c.sway || 0); k++) {
    const t = votes.filter((v) => !v.yes).sort((a, b) => (a.stance === 'N' ? 0 : 1) - (b.stance === 'N' ? 0 : 1))[0];
    if (t && rand(s) < 0.85) t.yes = true;
  }
  const yes = votes.filter((v) => v.yes).length;
  const pass = need.quorum === 'twoThirds' ? yes >= 6 : yes >= 5;
  return { need, votes, yes, no: 9 - yes, pass, risk };
}
export function boardReject(s, ev) {
  s.g.board = clamp(s.g.board - 5, 0, 100);
  s.cap = Math.max(0.3, s.cap * 0.98);
  addLog(s, `「${ev.title}」 안건이 이사회에서 부결됐다.`, true);
}
// 규모를 줄여 재상정: 숫자 효과를 절반으로, 무리한 요소(꼼수·자기거래)는 그대로라 다시 부결될 수 있다
export function scaledChoice(c) {
  const half = (e) => {
    if (!e) return e;
    const o = {};
    for (const [k, v] of Object.entries(e)) {
      if (typeof v === 'number' && ['cash', 'asset', 'share', 'issueEquity', 'buyback', 'sentiment'].includes(k)) o[k] = v / 2;
      else if (k === 'margin') o[k] = { ...v, pp: v.pp / 2 };
      else if (k === 'later') o[k] = v.map((l) => ({ ...l, effects: half(l.effects) }));
      else o[k] = v;
    }
    return o;
  };
  return { ...c, label: c.label + ' (규모 축소)', borrow: c.borrow ? c.borrow / 2 : c.borrow, effects: half(c.effects), revised: true };
}

// 정기주총(3월): 임기 만료 이사 교체. 주주 신뢰가 낮으면 집중투표로 비우호 이사가 들어온다
function agm(s) {
  if (!s.board) return;
  const out = s.board.filter((d) => d.ends <= s.year);
  if (!out.length) return;
  const friendly = ORIGINS[s.origin].friendlyStake / 100;
  const priceChg = s.cap / s.termStartCap - 1;
  const changes = [];
  for (const d of out) {
    const before = d.stance;
    // 감사위원 분리선출 자리(독립이사 일부)는 대주주 의결권 3% 제한 → 우호 지분 효과 없음
    const auditSeat = d.kind === 'indep' && rand(s) < 0.4;
    const pF = clamp(0.25 + (auditSeat ? 0 : friendly) + (s.g.shareholder - 50) / 200 + clamp(priceChg, -0.3, 0.3) * 0.5, 0.05, 0.85);
    // 비우호 이사는 집중투표·분리선출이 걸리는 독립이사 자리로만 들어온다 (사내이사는 경영진 몫)
    const pH = d.kind === 'inside' ? 0 : clamp(0.14 + (50 - s.g.shareholder) / 120 + (s.flags.badOpinion ? 0.15 : 0) + (priceChg < -0.2 ? 0.15 : 0), 0.02, 0.6);
    const r = rand(s);
    d.stance = r < pF ? 'F' : r < pF + pH ? 'H' : 'N';
    d.ends = s.year + 3;
    changes.push({ kind: d.kind, before, after: d.stance, auditSeat });
  }
  const c = boardCount(s);
  s.pending.push({ type: 'agm', year: s.year, changes, count: c });
  addLog(s, `정기주총에서 이사 ${changes.length}명을 새로 선임했다. 이사회는 우호 ${c.F} · 중립 ${c.N} · 비우호 ${c.H}.`, c.H >= 4);
  // 비우호가 과반이면 대표이사 해임 안건
  if (c.H >= 5) s.pending.push({ type: 'ouster' });
}
export function ousterVote(s) {
  const votes = s.board.map((d) => ({ ...d, yes: d.stance === 'H' ? true : d.stance === 'F' ? false : rand(s) < (s.g.board < 40 || s.g.shareholder < 30 ? 0.6 : 0.2) }));
  const yes = votes.filter((v) => v.yes).length;
  return { votes, yes, pass: yes >= 5 };
}

// 이사회 통과 가능성 (비서실장 판단용, 난수를 쓰지 않는 기대값)
export function passChance(s, ev, c) {
  const need = boardNeed(s, ev, c); if (!need) return 1;
  const risk = riskiness(s, ev, c), mood = (s.g.board - 50) / 150;
  const exp = s.board.reduce((a, d) => a + clamp(d.stance === 'F' ? 0.97 - risk * 0.25 : d.stance === 'N' ? 0.86 - risk * 1.0 + mood : 0.3 - risk * 0.3 + mood, 0.02, 0.99), 0);
  const req = need.quorum === 'twoThirds' ? 6 : 5;
  return clamp(0.5 + (exp - (req - 0.5)) / 2, 0, 1);
}

// ---------- 비서실장 교체 (TEMP: 비용·반발 수치) ----------
export const ADVISOR_COOLDOWN = 12;
export function canReplaceAdvisor(s) { return s.month - (s.advisorSince || 0) >= ADVISOR_COOLDOWN; }
export function replaceCandidates(s) {
  const cur = s.advisor?.name;
  return makeCandidates(s.seed + '#' + s.month).map((c) => (c.name === cur ? { ...c, name: c.name.slice(0, 1) + pick(s, GIVEN) } : c));
}
// 교체했을 때 예상되는 반발 (화면 안내용)
export function backlashPreview(s, mode) {
  const t = s.advisor?.type;
  const out = [];
  if (mode === 'honor') { out.push('고문 예우 비용이 듭니다'); out.push('직원들은 큰 동요가 없습니다'); return out; }
  out.push('직원과 이사회 분위기가 나빠집니다');
  if (t === 'finance' && s.risk > 25) out.push('⚠️ 그동안의 회계 처리를 아는 사람입니다. 내부 폭로 가능성');
  if (t === 'field') out.push('⚠️ 노조가 반발합니다');
  if (t === 'principle') out.push('⚠️ 시장이 "원칙주의자를 쫓아냈다"고 우려합니다');
  return out;
}
export function replaceAdvisor(s, cand, mode) {
  const old = s.advisor, t = old?.type;
  const b = snap(s);
  if (mode === 'honor') {
    applyEffects(s, { cash: -0.02, morale: -2 });
  } else {
    applyEffects(s, { morale: -6, board: -4 });
    if (t === 'field') applyEffects(s, { morale: -10 });
    if (t === 'principle') applyEffects(s, { reputation: -6, sentiment: -2 });
    if (t === 'finance' && s.risk > 25 && rand(s) < 0.45) {
      s.later.push({ at: s.month + 2 + Math.floor(rand(s) * 3), after: 3, from: '비서실장 경질', text: `경질된 전 비서실장 ${old.name}이 언론에 회사의 회계 처리 문제를 폭로했다.`,
        effects: { risk: 30, reputation: -15, sentiment: -8, shareholder: -8 } });
    }
  }
  if (mode !== 'honor' && old) s.flags.firedAdvisor = old.name;
  s.advisor = cand;
  s.advisorSince = s.month;
  addLog(s, `비서실장을 ${old ? old.name + '에서 ' : ''}${cand.name}(으)로 ${mode === 'honor' ? '교체했다' : '전격 경질하고 교체했다'}.`, true);
  return diff(b, snap(s));
}

// ---------- 대표이사 일정 (TEMP: 효과 크기·확률은 게임 설정값) ----------
export const GAUGE_REVERT = +(globalThis.process?.env?.GREV ?? 0.03); // 게이지가 매달 50으로 돌아가는 속도 (TEMP)
export const TERM_HARDER = 0.07;
export const VOTE_BASE = +(globalThis.process?.env?.VBASE ?? 0.2); // 연임 주총: 주가가 그대로일 때 소액주주 찬성률 (TEMP)
export const SLOTS = 2;
export const SCHED_POWER = +(globalThis.process?.env?.SCHP ?? 0.3);
export const SCHEDULE = [
  { key: 'field', icon: '🏭', title: '현장 방문', cost: 1, desc: '공장·매장을 돌며 직원들을 만납니다.' },
  { key: 'analyst', icon: '📊', title: '애널리스트 간담회', cost: 1, desc: '증권사 애널리스트들에게 회사 전망을 설명합니다.',
    ask: [{ k: 'low', label: '보수적으로 말한다', hint: '기대치를 낮춰 둡니다. 어닝 서프라이즈가 나기 쉬워집니다.' },
          { k: 'high', label: '자신 있게 말한다', hint: '주가는 바로 오르지만 기대치도 올라갑니다.' }] },
  { key: 'director', icon: '🤝', title: '이사 개별 면담', cost: 1, desc: '중립 성향 이사를 따로 만나 경영 방향을 설명합니다.' },
  { key: 'press', icon: '🎤', title: '언론 인터뷰', cost: 1, desc: '경제지 인터뷰로 회사를 알립니다. 말실수는 조심해야 합니다.' },
  { key: 'client', icon: '💼', title: '주요 고객사 미팅', cost: 1, desc: '큰 고객사 경영진을 만나 거래를 다집니다.' },
  { key: 'rating', icon: '🏦', title: '신용평가사 미팅', cost: 1, desc: '재무 계획을 설명해 다음 등급 심사에 대비합니다.' },
  { key: 'gov', icon: '🏛️', title: '정부부처 미팅', cost: 1, desc: '주무 부처와 정책 방향을 미리 맞춰 둡니다.' },
  { key: 'overseas', icon: '✈️', title: '해외 출장', cost: 2, desc: '해외 법인과 현지 거래처를 돌며 수주를 노립니다.' },
  { key: 'president', icon: '🇰🇷', title: '대통령 순방 경제사절단', cost: 2, desc: '대통령 해외 순방에 경제사절단으로 동행합니다.', invite: true },
];
const recentUses = (s, key) => (s.schedLog || []).filter((x) => x.k === key && s.month - x.m < 6).length;
export function scheduleOptions(s) {
  const left = s.slots ?? SLOTS;
  return SCHEDULE.filter((x) => !x.invite || s.invite).map((x) => {
    let off = null;
    if (x.cost > left) off = left ? '일정 2칸 필요' : '이번 달 일정 끝';
    else if ((x.key === 'overseas' || x.key === 'president') && s.case && s.case.stage !== 'allegation') off = '출국금지 중';
    else if (x.key === 'director' && !(s.board || []).some((d) => d.stance === 'N')) off = '중립 이사 없음';
    else if (x.key === 'rating' && s.ratingBonus) off = '이미 준비함';
    else if (x.key === 'gov' && s.govShield) off = '이미 소통함';
    return { ...x, off, tired: recentUses(s, x.key) >= 2 };
  });
}
export function doSchedule(s, key, choice) {
  const x = SCHEDULE.find((y) => y.key === key);
  if (!x || (s.slots ?? SLOTS) < x.cost) return null;
  const n = recentUses(s, key), k = SCHED_POWER / (1 + 0.6 * n); // 자주 하면 효과가 줄어든다 (SCHED_POWER: 일정 효과 전체 크기, TEMP)
  s.slots = (s.slots ?? SLOTS) - x.cost;
  (s.schedLog = s.schedLog || []).push({ k: key, m: s.month });
  s.schedLog = s.schedLog.filter((y) => s.month - y.m < 12);
  const b = snap(s), r = () => rand(s);
  let text, extra = [];
  switch (key) {
    case 'field':
      applyEffects(s, { morale: 5 * k });
      if (r() < 0.25 * k) { applyEffects(s, { margin: { pp: 0.15, months: 6 } }); text = '현장 직원이 낸 공정 개선 아이디어를 바로 채택했다. 원가가 조금 줄어든다.'; extra.push({ label: '영업이익률', up: true, v: '+0.15%p', note: '6개월간' }); }
      else text = '직원들과 점심을 함께하며 현장 이야기를 들었다.';
      break;
    case 'analyst':
      if (choice === 'low') { s.q.exp = (s.q.exp || 0) * (1 - 0.03 * k / SCHED_POWER); applyEffects(s, { shareholder: 1.5 * k }); text = '"올해는 쉽지 않습니다." 시장 기대치가 낮아졌다.'; extra.push({ label: '분기 기대치', up: false, v: '하향', note: '서프라이즈 확률 ↑' }); }
      else { s.q.exp = (s.q.exp || 0) * (1 + 0.03 * k / SCHED_POWER); applyEffects(s, { shareholder: 3 * k, sentiment: 1.5 * k }); text = '"실적은 계속 좋아질 겁니다." 목표주가 상향 리포트가 나왔다.'; extra.push({ label: '분기 기대치', up: true, v: '상향', note: '못 맞추면 쇼크' }); }
      break;
    case 'director': {
      const ns = s.board.map((d, i) => [d, i]).filter(([d]) => d.stance === 'N');
      const [d] = ns[Math.floor(r() * ns.length)];
      if (r() < (0.3 + s.g.board / 250) * k) { d.stance = 'F'; text = `${d.kind === 'indep' ? '독립' : '사내'}이사 한 명이 "대표님 방향에 공감합니다"라며 우호적으로 돌아섰다.`; extra.push({ label: '이사회', up: true, v: '중립 → 우호 1석' }); }
      else { applyEffects(s, { board: 2 * k }); text = '이사는 끝까지 신중했다. 그래도 분위기는 조금 나아졌다.'; }
      break; }
    case 'press':
      if (r() < 0.14) { applyEffects(s, { reputation: -6, sentiment: -2 }); text = '인터뷰 중 한 발언이 논란이 됐다. "대표 실언"이 검색어에 올랐다.'; }
      else { applyEffects(s, { reputation: 5 * k, shareholder: 1 * k }); text = '인터뷰 기사가 경제면 머리기사로 실렸다.'; }
      break;
    case 'client':
      if (r() < 0.35 * k) { applyEffects(s, { share: 0.4 }); text = '고객사가 내년 물량을 늘리기로 했다.'; }
      else { applyEffects(s, { reputation: 1 }); text = '관계를 다졌다. 당장 계약은 없지만 분위기는 좋았다.'; }
      break;
    case 'rating':
      s.ratingBonus = 1; text = '재무 개선 계획을 설명했다. 다음 신용등급 심사에서 한 단계만큼 유리하게 반영된다.'; extra.push({ label: '다음 등급 심사', up: true, v: '가산점' });
      break;
    case 'gov':
      s.govShield = 1; applyEffects(s, { reputation: 2 * k }); text = '주무 부처와 업계 현안을 미리 조율했다. 다음 정책·외부 악재의 충격이 절반으로 줄어든다.'; extra.push({ label: '다음 악재 충격', up: true, v: '절반으로' });
      break;
    case 'overseas': {
      applyEffects(s, { cash: -0.01 });
      const q = r();
      if (q < 0.4 * k) { applyEffects(s, { share: 0.7, sentiment: 1.5 }); text = '현지 대형 수주에 성공했다. 공시 직후 주가가 올랐다.'; }
      else if (q < 0.8) { applyEffects(s, { share: 0.2 }); text = '현지 거래처 몇 곳과 공급 계약을 맺었다.'; }
      else text = '빡빡한 일정이었지만 눈에 띄는 성과는 없었다.';
      break; }
    case 'president':
      s.invite = false;
      applyEffects(s, { share: 0.8, sentiment: 3, reputation: 4 });
      text = '순방 기간에 현지 정부와 대형 MOU를 맺었다.';
      if (r() < 0.2) { applyEffects(s, { shareholder: -4 }); text += ' 다만 "정권 줄서기"라는 비판 기사도 나왔다.'; }
      break;
  }
  if (n >= 2) text += ' (최근 자주 해서 효과가 줄었다)';
  addLog(s, `[일정] ${x.title}: ${text}`);
  return { title: x.title, icon: x.icon, text, deltas: [...extra, ...diff(b, snap(s))] };
}

// ---------- 사건 조건 ----------
export function eventCond(s, c) {
  const pc = s.cap / s.termStartCap - 1;
  switch (c) {
    case 'highDebt': return debtRatio(s) > ind(s).debtRatio * 1.5;
    case 'lowMorale': return s.g.morale < 40;
    case 'lowRep': return s.g.reputation < 45;
    case 'lowBoard': return s.g.board < 40;
    case 'priceDown': return pc < -0.15;
    case 'priceDownOrRich': return pc < -0.1 || s.fin.cash > (s.fin.cash + s.fin.otherAssets) * 0.12;
    case 'goodPerf': return pc > 0.1;
    case 'hostileSeat': return boardCount(s).H >= 1;
    case 'acquired': return !!s.flags.acquired;
    case 'shareDown': return s.lastShare != null && s.share < s.lastShare - 0.3;
    default: return true;
  }
}
// 중립 이사를 우호(F) 또는 비우호(H)로 — 비우호는 독립이사 자리만 (사내이사는 경영진 몫)
function flipSeats(s, to, n) {
  for (let k = 0; k < n; k++) {
    const c = (s.board || []).filter((d) => d.stance === 'N' && (to === 'F' || d.kind === 'indep'));
    if (!c.length) return;
    c[Math.floor(rand(s) * c.length)].stance = to;
  }
}

// ---------- 국가 경제 (TEMP: 변동 폭은 게임 설정값) ----------
function initMacro(s) { s.macro = { econ: gauss(s) * 0.35, fx: gauss(s) * 0.35, cons: gauss(s) * 0.35 }; }
function stepMacro(s) {
  if (!s.macro) initMacro(s);
  const m = s.macro;
  s.prevMacro = { ...m };
  // 국가 경제도 국면으로: 지표마다 6~18개월짜리 목표가 있고, 그쪽으로 천천히 움직인다 (TEMP)
  m.t = m.t || {};
  for (const k of ['econ', 'fx', 'cons']) {
    const t = m.t[k];
    if (!t || s.month >= t.until) m.t[k] = { v: [-0.8, -0.35, 0.05, 0.4, 0.8][Math.floor(rand(s) * 5)], until: s.month + 6 + Math.floor(rand(s) * 13) };
  }
  m.econ = clamp(m.econ + (m.t.econ.v - m.econ) * 0.12 + gauss(s) * 0.02, -1.2, 1.2);
  m.cons = clamp(m.cons + (m.t.cons.v * 0.7 + m.econ * 0.3 - m.cons) * 0.12 + gauss(s) * 0.02, -1.2, 1.2);
  m.fx = clamp(m.fx + (m.t.fx.v - m.fx) * 0.12 + gauss(s) * 0.02, -1.2, 1.2);
  // 기준금리: 경기가 뜨거우면 올리고, 식으면 내린다 (분기마다 0.25%p)
  if (s.mon % 3 === 0) {
    if (m.econ > 0.5 && rand(s) < 0.5) s.baseRate = Math.min(6, s.baseRate + 0.25);
    else if (m.econ < -0.5 && rand(s) < 0.5) s.baseRate = Math.max(0.5, s.baseRate - 0.25);
  }
}
// 국가 경제가 우리 업종 이익률에 주는 영향 (%p)
export function macroScore(s) {
  const m = s.macro, k = MACRO[s.industry];
  if (!m || !k) return 0;
  return m.econ * k.econ + m.fx * k.fx + m.cons * k.cons;
}
export const macroPP = (s) => macroScore(s) * 0.6;
// 경영 환경 종합 (-1 나쁨 ~ +1 좋음): 업황 60% + 국가 경제 40%
export function envScore(s) {
  return clamp((s.cycle / Math.max(0.1, s.amp)) * 0.6 + macroScore(s) * 0.4, -1.5, 1.5);
}
// ---------- 경영 기조 ----------
// 공격적: 점유율↑ 투자로 현금→설비, 이익률↓ / 보수적: 이익률↑ 등급 유리, 점유율 서서히↓
export function stancePP(s) {
  const st = s.stance || 0, env = s.macro ? envScore(s) : 0;
  let pp = -st * 0.35;
  if (st > 0 && env < 0) pp += st * env * 0.5;   // 불황에 공격적이면 손실이 커진다
  return pp;
}
function stepStance(s) {
  // 경쟁사 반격: 점유율은 시간이 지나면 조금씩 원래 자리로 돌아간다 (월 1.5%) — TEMP
  if (s.startShare) s.share = clamp(s.share + (s.startShare - s.share) * 0.015, 1, 60);
  prof(s).stance += s.stance || 0; prof(s).months++;
  if (perk(s).growthDrag) s.share = clamp(s.share - perk(s).growthDrag, 1, 60); // 원칙파의 함정: 성장 기회를 놓친다
  const st = s.stance || 0;
  if (!st) return;
  const env = envScore(s);
  let d = st * 0.035;
  if (st > 0) d += st * Math.max(0, env) * 0.04;  // 호황에 공격적이면 점유율을 더 가져온다
  if (st < 0) d += st * Math.max(0, env) * 0.04;  // 호황에 보수적이면 기회를 놓친다
  s.share = clamp(s.share + d, 1, 60);
  if (st > 0) { const x = annualRevenue(s) * 0.0008 * st; s.fin.cash -= x; s.fin.otherAssets += x; } // 설비 투자
}
export const canChangeStance = (s) => s.month - (s.stanceSince ?? -99) >= STANCE_COOLDOWN;
export function setStance(s, v) {
  if (!canChangeStance(s) || v === (s.stance || 0)) return null;
  const b = snap(s), jump = Math.abs(v - (s.stance || 0));
  if (jump >= 2) applyEffects(s, { shareholder: -3 * (jump - 1), sentiment: -1 * (jump - 1) }); // 급선회는 시장이 불안해한다
  s.stance = v; s.stanceSince = s.month;
  addLog(s, `경영 기조를 '${STANCES.find((x) => x.v === v).label}'(으)로 바꿨다.`, true);
  return diff(b, snap(s));
}
// 지금 국면에 맞는 기조 (비서실장 조언용)
export function suggestStance(s) {
  const bias = { finance: 0.4, principle: -0.4, field: 0 }[s.advisor?.type] || 0;
  return clamp(Math.round(envScore(s) * 1.8 + bias), -2, 2);
}
export function economyView(s) {
  const m = s.macro || { econ: 0, fx: 0, cons: 0 }, k = MACRO[s.industry];
  const c = s.cycle / Math.max(0.1, s.amp), up = (s.cycT ?? s.cycle) >= s.cycle;
  const market = c > 0.5 ? '호황' : c < -0.5 ? '불황' : up ? '회복' : '둔화';
  const econ = m.econ > 0.4 ? '확장' : m.econ < -0.4 ? '침체' : m.econ >= 0 ? '보통' : '둔화';
  const fx = m.fx > 0.25 ? '원화 약세' : m.fx < -0.25 ? '원화 강세' : '보합';
  const cons = m.cons > 0.25 ? '좋음' : m.cons < -0.25 ? '위축' : '보통';
  const good = (x) => (x > 0.1 ? 'good' : x < -0.1 ? 'bad' : 'flat');
  return {
    market, marketUp: up, marketFit: good(c),
    econ, econFit: econ === '보통' ? 'flat' : good(m.econ * k.econ), rate: s.baseRate,
    fx, fxFit: k.fx === 0 || fx === '보합' ? 'flat' : good(m.fx * k.fx),
    cons, consFit: cons === '보통' ? 'flat' : good(m.cons * k.cons),
    note: k.note, env: envScore(s),
  };
}

// ---------- 재무 위기 (TEMP: 기준은 게임 설정값) ----------
// 위험 신호: 부채비율이 업종 평균의 3배 이상이면서 200% 초과 / 최근 1년 적자이면서 이자도 못 버는 상태 / 현금이 마이너스
// 신호가 이어지면 위기 단계가 오르고, 끝까지 가면 채권단 공동관리(워크아웃) = 부도 엔딩
export const DISTRESS = { warn: 4, noBond: 4, noLoan: 8, workout: 12 };
export function distressSignals(s) {
  const out = [];
  const dr = debtRatio(s);
  if (dr > ind(s).debtRatio * 3 && dr > 200) out.push('부채비율 과다');
  const ttmNet = s.nets.reduce((a, b) => a + b, 0);
  const rate = rateOf(s) ?? (s.baseRate + 12);
  const ttmInt = s.fin.borrowings * rate / 100;
  const ttmOp = ttmNet / (1 - TAX_RATE) + ttmInt;
  if (s.nets.length >= 6 && ttmNet < 0 && ttmOp < ttmInt) out.push('이자도 못 버는 적자');
  if (s.fin.cash < 0) out.push('현금 고갈');
  return out;
}
function stepDistress(s) {
  const sig = distressSignals(s);
  const before = s.distress || 0;
  s.distress = sig.length ? before + sig.length : Math.max(0, before - 1);
  const d = s.distress;
  if (before < DISTRESS.warn && d >= DISTRESS.warn) {
    s.rating = Math.min(RATINGS.length - 1, s.rating + 1);
    applyEffects(s, { sentiment: -8, shareholder: -6 });
    const text = `채권단이 경고를 보냈다(${sig.join(' · ')}). 신용등급이 내려가고 회사채 발행이 막혔다.`;
    s.pending.push({ type: 'news', title: '유동성 위기', text }); addLog(s, text, true);
  }
  if (before < DISTRESS.noLoan && d >= DISTRESS.noLoan) {
    applyEffects(s, { sentiment: -10, board: -10 });
    const text = '은행들이 추가 대출을 거부했다. 자산을 팔아 버티는 수밖에 없다. 이대로면 워크아웃이다.';
    s.pending.push({ type: 'news', title: '워크아웃 임박', text }); addLog(s, text, true);
  }
  if (d >= DISTRESS.workout) {
    addLog(s, '채권단 공동관리(워크아웃)에 들어갔다. 대표이사는 물러났다.', true);
    endGame(s, 'bankrupt');
    return true;
  }
  return false;
}

// ---------- 증시 (억까 시장): 1년에 한 번꼴로 시장 전체가 빠진다 (TEMP) ----------
function stepMarket(s) {
  if (!s.mkt) s.mkt = { idx: 1, next: s.month + 4 + Math.floor(rand(s) * 9), crash: null, chg3: [] };
  const m = s.mkt, before = m.idx;
  m.prev = m.idx;
  if (m.nextRally == null) m.nextRally = s.month + 8 + Math.floor(rand(s) * 12);
  if (m.crash) {
    m.idx *= 1 + (m.crash.rise ? m.crash.rise : -m.crash.drop) / 100 / m.crash.months;
    if (--m.crash.left <= 0) m.crash = null;
  } else {
    const target = 1 + (s.macro?.econ ?? 0) * 0.08;
    m.idx = clamp(m.idx + (target - m.idx) * 0.06 + gauss(s) * 0.008, 0.4, 2);
  }
  if (!m.crash && s.month >= m.next) {
    const c = pick(s, CRASHES);
    m.crash = { ...c, left: c.months };
    m.next = s.month + 9 + Math.floor(rand(s) * 7); // 다음 급락까지 9~15개월
    if (c.econ && s.macro) s.macro.econ = clamp(s.macro.econ + c.econ, -1.2, 1.2);
    if (c.baseRate) s.baseRate += c.baseRate;
    if (c.own) applyEffects(s, { sentiment: -3 });
    s.pending.push({ type: 'news', title: c.title, text: `${c.text} 시장 전체가 ${c.months > 1 ? `${c.months}개월에 걸쳐 ` : ''}${c.drop}%가량 빠질 수 있다.`, crash: true });
    addLog(s, `[증시] ${c.title}`, true);
  }
  if (!m.crash && s.month >= m.nextRally && s.month < m.next - 2) {
    const c = pick(s, RALLIES);
    m.crash = { ...c, left: c.months };
    m.nextRally = s.month + 14 + Math.floor(rand(s) * 10); // 다음 활황까지 14~23개월
    if (c.econ && s.macro) s.macro.econ = clamp(s.macro.econ + c.econ, -1.2, 1.2);
    if (c.baseRate) s.baseRate = Math.max(0.5, s.baseRate + c.baseRate);
    s.pending.push({ type: 'news', title: c.title, text: `${c.text} 시장 전체가 ${c.months}개월에 걸쳐 ${c.rise}%가량 오를 수 있다.`, crash: true, up: true });
    addLog(s, `[증시] ${c.title}`, true);
  }
  m.chg3.push(m.idx / before); if (m.chg3.length > 3) m.chg3.shift();
}
export function marketView(s) {
  const m = s.mkt || { idx: 1, chg3: [], crash: null };
  const c3 = (m.chg3.reduce((a, b) => a * b, 1) - 1) * 100;
  const label = m.crash ? (m.crash.rise ? '활황장' : '급락장') : c3 < -4 ? '하락장' : c3 > 4 ? '상승장' : '보합';
  return { label, chg3: c3, crash: m.crash?.title || null, fromTerm: ((m.idx / (s.termStartIdx || 1)) - 1) * 100 };
}

// ---------- 법률 리스크 → 의혹 → 압수수색 → 청문회 → 영장심사 → 재판 (TEMP) ----------
const STAGE_NEXT = { allegation: 'raid', raid: 'hearing', police: 'hearing', hearing: 'warrant', warrant: 'trial' };
const STAGE_CLEAR = { allegation: 22, raid: 32, police: 30, hearing: 42 }; // 혐의 무게가 이보다 낮으면 그 단계에서 종결
function stepLegal(s) {
  s.legal = (s.legal || 0) * 0.99;
  if (!s.case) {
    const p = (s.legal || 0) / 100 * 0.05 + 0.008; // 0.8%는 근거 없는 표적 수사
    if (rand(s) < p) {
      const own = (s.legal || 0) >= 15;
      s.case = { stage: 'allegation', heat: own ? Math.max(25, s.legal) : 8 + rand(s) * 12, own, next: s.month };
      attachCharge(s, s.case);
    } else return;
  }
  if (s.month >= s.case.next && !s.pending.some((x) => x.type === 'legal')) s.pending.push({ type: 'legal', stage: s.case.stage });
}
export function legalCard(s, stage) {
  const L = LEGAL[stage];
  if (!L) return { stage, title: '1심 선고', who: '법원', text: '재판부가 판결을 선고합니다.', choices: [{ label: '선고를 듣는다' }] };
  const text = (s.case?.why && (stage === 'police' || stage === 'hearing') ? s.case.why + ' ' : '') + (L.textBy ? L.textBy[s.case?.own ? 'own' : 'target'] : L.text);
  const charge = s.case?.charge ? `혐의: ${s.case.charge}${s.case.sin ? ` — ${s.case.sin}` : ''}` : null;
  const scold = L.scolds ? L.scolds[Math.floor(rand(s) * L.scolds.length)] : null;
  if (stage === 'hearing') return { stage, title: L.title, who: L.who, text, scold, charge, hearing: hearingQuestions(s) };
  return { stage, title: L.title, who: L.who, text, scold, charge, choices: L.choices };
}
export function legalChoose(s, stage, idx) {
  const c = s.case; if (!c) return null;
  if (stage === 'allegation' || (stage !== 'raid' && stage !== 'warrant' && stage !== 'trial' && s.case.why && !s.case.counted)) { prof(s).cases++; s.case.counted = true; }
  const b = snap(s);
  const L = LEGAL[stage];
  let text = '', ended = null;
  if (L?.onShow) applyEffects(s, L.onShow);
  const twists = [];
  if (stage === 'raid' && (s.flags.firedAdvisor || s.policyLog.some((x) => x.id === 'restructure')) && rand(s) < 0.35) {
    c.heat += 10; twists.push(s.flags.firedAdvisor ? `경질된 전 비서실장 ${s.flags.firedAdvisor}이(가) 검찰에 참고인으로 나와 내부 사정을 털어놨다.` : '구조조정 때 회사를 떠난 임원이 검찰에 내부 자료를 넘겼다.');
  }
  if (stage === 'raid' && c.stmt?.includes('deny') && idx === 1) { c.heat += 6; twists.push('청문회에서 부인했던 내용을 검찰에서 인정하면서 진술 번복이 문제가 됐다.'); }
  if (stage === 'warrant' && rand(s) < 0.25) { c.heat += 8; twists.push('함께 결재했던 임원이 형량을 줄이려고 모두 대표 지시였다고 진술했다.'); }
  if (L) {
    const ch = L.choices[idx];
    applyEffects(s, ch.effects || {});
    c.heat += ch.heat || 0;
    text = ch.result;
    if (ch.risky && rand(s) < 0.35) { c.heat += 35; applyEffects(s, { reputation: -10 }); text = '자료를 없애려던 정황이 드러났다. 증거인멸 혐의까지 붙었다.'; }
    if (ch.gamble) {
      if (rand(s) < 0.5) { c.heat -= 6; applyEffects(s, { reputation: 8 }); text = '논리적인 반박이 화제가 됐다. "할 말은 하는 CEO"라는 평가.'; }
      else { c.heat += 6; applyEffects(s, { reputation: -10 }); text = '"반성 없는 태도"라는 질타가 쏟아졌다.'; }
    }
  }
  applyEffects(s, { sentiment: -2 });
  if (stage === 'warrant') {
    const pJail = clamp((c.heat - 50) / 70, 0.03, 0.7);
    if (rand(s) < pJail) { text = (text ? text + ' ' : '') + '영장이 발부됐다. 대표님은 그 자리에서 구속됐다.'; addLog(s, '구속영장이 발부돼 구속됐다.', true); s.case = null; endGame(s, 'jailed'); ended = 'jailed'; }
    else { text = '영장이 기각됐다. 다만 불구속 기소돼 재판을 받게 됐다.'; applyEffects(s, { reputation: -6, board: -6 }); c.stage = 'trial'; c.next = s.month + 6; }
  } else if (stage === 'trial') {
    const pFree = clamp((55 - c.heat) / 60, 0.1, 0.7), pPrison = clamp((c.heat - 70) / 80, 0, 0.4), r = rand(s);
    if (r < pFree) { text = '무죄가 선고됐다.'; applyEffects(s, { reputation: 8, sentiment: 4 }); if (!c.appealed && rand(s) < 0.35) { text += ' 그러나 검찰이 곧바로 항소했다. 2심이 남았다.'; c.appealed = true; c.heat = Math.max(20, c.heat - 10); c.next = s.month + 6; } else { text += ' 길었던 재판이 끝났다.'; s.case = null; s.legal *= 0.3; } }
    else if (r < pFree + pPrison) { text = '징역 실형이 선고됐다. 법정 구속됐다.'; addLog(s, '1심에서 실형을 선고받고 법정 구속됐다.', true); s.case = null; endGame(s, 'jailed'); ended = 'jailed'; }
    else { text = '징역형에 집행유예가 선고됐다. 자리는 지켰지만 상처가 깊다.'; applyEffects(s, { reputation: -15, board: -15, shareholder: -10, sentiment: -4 }); if (!c.appealed && rand(s) < 0.3) { text += ' 검찰이 형이 너무 가볍다며 항소했다.'; c.appealed = true; c.next = s.month + 6; } else { s.case = null; s.legal *= 0.3; } }
  } else if (c.heat < STAGE_CLEAR[stage]) {
    text += ` ${stage === 'allegation' ? '수사기관이 내사를 종결했다.' : stage === 'raid' ? '검찰이 무혐의 처분을 내렸다.' : stage === 'police' ? '경찰이 대표이사는 입건하지 않기로 했다.' : '청문회는 질타로 끝났고, 검찰은 불기소를 결정했다.'}`;
    applyEffects(s, { reputation: 3, sentiment: 2 }); s.case = null; s.legal *= 0.5;
  } else { c.stage = STAGE_NEXT[stage]; c.next = s.month + 2 + Math.floor(rand(s) * 2); c.why = null; }
  if (twists.length) text = twists.join(' ') + ' ' + text;
  if (s.case) c.heat = clamp(c.heat, 0, 100);
  addLog(s, `[수사] ${(LEGAL[stage] || { title: '1심 선고' }).title}: ${text}`, true);
  return { text, deltas: diff(b, snap(s)), ended, next: s.case ? s.case.stage : null };
}

// ---------- 경영활동 (대표이사 특별 정책, 1년에 2번) ----------
export const policiesLeft = (s) => POLICY_PER_YEAR - s.policyLog.filter((x) => x.year === s.year).length;
export function policyOptions(s) {
  return POLICIES.map((p) => {
    let off = null;
    if (policiesLeft(s) <= 0) off = '올해 경영활동을 다 썼습니다';
    else if (p.id === 'repay' && (s.fin.borrowings <= 0.01 || s.fin.cash < assetsOf(s) * TEMP.minCashToAssets * 2)) off = '갚을 여유 현금이 없습니다';
    else if (p.borrow && rateOf(s) == null) off = '신용등급이 낮아 차입 불가';
    else if (s.policyLog.some((x) => x.id === p.id && s.month - x.month < 12)) off = '1년 안에 이미 시행';
    return { ...p, off };
  });
}
export function policyEvent(s, id) {
  const p = POLICIES.find((x) => x.id === id);
  let effects = p.id === 'repay' ? { repay: 4, shareholder: 2, sentiment: 1 } : p.effects;
  if (OUTCOMES[p.id]) effects = { ...effects, later: [{ after: OUTCOME_AFTER[p.id], outcome: p.id, from: p.title }] };
  return { id: 'P-' + id, kind: 'policy', title: p.title, who: '대표이사', text: p.desc,
    choices: [
      { label: '시행한다', policy: id, board: p.big, borrow: p.borrow, sets: p.sets, effects, result: `${p.title}을(를) 시행했다.` },
      { label: '보류한다', effects: {}, result: '보류했다.', cancel: true },
    ] };
}

// ---------- 연임 가능성 (실시간 예측) ----------
// 지금 주총을 연다면 몇 % 찬성인지 계산하고, 남은 기간의 불확실성을 감안해 확률로 바꾼다
export function voteForecast(s) {
  const v = vote(s);
  const left = 36 - s.termMonth;
  const sigma = 4 + Math.max(0, left) * 0.7; // 주총이 멀수록 불확실
  const z = (v.yes - 50) / sigma;
  const p = 1 / (1 + Math.exp(-1.7 * z)); // 정규분포 근사
  return { p: clamp(p, 0.01, 0.99), yes: v.yes, priceChg: v.priceChg, relChg: v.relChg, drawdown: v.drawdown, left, next: s.term + 1, harder: s.term >= 2, audit: !!(s.flags.lastOpinion && s.flags.lastOpinion !== '적정') };
}

// ---------- 수시 뉴스 ----------
function stepFlash(s) {
  if (rand(s) >= FLASH_CHANCE) return;
  const recent = (s.flashLog || []).filter((x) => s.month - x.m < 12).map((x) => x.id);
  const pool = FLASH.filter((f) => !recent.includes(f.id) && (f.id !== 'N14' || s.origin === 'owner'));
  if (!pool.length) return;
  const f = pick(s, pool);
  (s.flashLog = s.flashLog || []).push({ id: f.id, m: s.month });
  const b = snap(s);
  applyEffects(s, f.effects);
  s.pending.push({ type: 'flash', tone: f.tone, title: f.title, text: f.text, deltas: diff(b, snap(s)) });
  addLog(s, `[${f.tone === 'good' ? '호재' : f.tone === 'bad' ? '악재' : '사법'}] ${f.title}`);
  // 큰 사고·논란은 곧바로 경찰 수사나 국회 청문회로 이어진다
  if (f.trigger) {
    if (s.case) s.case.heat = clamp(s.case.heat + 8, 0, 100);
    else { s.case = { stage: f.trigger, heat: 15 + (s.legal || 0) * 0.35 + rand(s) * 10, own: true, next: s.month + 1, why: f.why, charge: { N16: '중대재해처벌법 위반', N11: '개인정보보호법 위반', N12: '제조물 결함 은폐 의혹', N9: '업무상 과실(안전관리)', N14: '오너 일가 갑질', N19: '내부고발 사안' }[f.id] || null, evidence: 30 + rand(s) * 40 }; if (f.id === 'N19') attachCharge(s, s.case); }
  }
}

// ---------- 취임 브리핑 ----------
export function briefing(s) {
  const i = ind(s), v = economyView(s), bc = boardCount(s), dr = debtRatio(s);
  const lines = [];
  lines.push({ icon: '🏢', text: `${s.company}는 ${i.name} 업종, 시가총액 ${fmt(s.cap)}로 코스피 ${rankLabel(s)}입니다. 시장점유율은 ${s.share.toFixed(1)}%입니다.` });
  const dir = v.marketUp ? '좋아지는 쪽' : '나빠지는 쪽';
  lines.push({ icon: '📊', text: `업황은 '${v.market}' 국면이고 ${dir}으로 가고 있습니다. 국가 경제는 '${v.econ}', 환율은 '${v.fx}', 소비심리는 '${v.cons}'입니다.` });
  const debtNote = dr > i.debtRatio * 1.15 ? '업종 평균보다 높아 부담입니다' : dr < i.debtRatio * 0.9 ? '업종 평균보다 낮아 여유가 있습니다' : '업종 평균 수준입니다';
  lines.push({ icon: '💳', text: `부채비율 ${dr.toFixed(0)}%로 ${debtNote}. 신용등급은 ${RATINGS[s.rating].grade}입니다.` });
  const bnote = bc.F >= 5 ? '우호적인 편이라 큰 안건도 잘 통과됩니다' : bc.F <= 2 ? '우호 이사가 적어 큰 안건은 쉽지 않습니다' : '중립 이사들을 설득해야 합니다';
  lines.push({ icon: '🪑', text: `이사회 9석은 우호 ${bc.F} · 중립 ${bc.N} · 비우호 ${bc.H}입니다. ${bnote}.` });
  lines.push({ icon: '🎯', text: '3년 뒤 정기주총에서 연임 표결이 있습니다. 주가를 10~15% 이상 올려 두면 안정권입니다.' });
  // 비서실장 한마디: 가장 눈에 띄는 위험 하나
  let warn;
  if (!v.marketUp && v.market !== '불황') warn = '업황이 꺾이는 중입니다. 초반에는 무리한 투자보다 내실을 다지시죠.';
  else if (dr > i.debtRatio * 1.15) warn = '빚이 많습니다. 경영활동의 부채 상환을 먼저 검토하시죠.';
  else if (bc.F <= 2) warn = '이사회가 만만치 않습니다. 이사 개별 면담으로 표를 다져 두시죠.';
  else if (v.marketUp) warn = '업황이 좋아지는 중입니다. 지금이 점유율을 늘릴 기회입니다.';
  else warn = '바닥을 지나고 있습니다. 버티면 기회가 옵니다.';
  return { lines, warn };
}

// ---------- 경영 성과 (한 번씩) ----------
function stepMilestones(s) {
  const got = (s.miles = s.miles || []);
  const rk = rankOf(s);
  // 사상 최대 실적: 12개월을 다 채운 해의 영업이익이 이전 최고를 넘으면 (첫 완전한 해는 기준만 잡음)
  const ye = s.pending.find((p) => p.type === 'yearEnd' && p.fs?.months >= 12);
  let record = false;
  if (ye) { const op = ye.fs.is.op; record = s.bestOp != null && op > s.bestOp; s.bestOp = Math.max(s.bestOp ?? -Infinity, op); }
  const hit = {
    share20: s.share >= 20, lead: s.share >= 25, top10: rk <= 10, top5: rk <= 5, top1: rk === 1,
    double: s.cap >= s.startCap * 2, record,
  };
  if (record) got.splice(got.indexOf('record'), got.includes('record') ? 1 : 0); // 사상 최대 실적은 매번 축하
  for (const m of MILESTONES) {
    if (got.includes(m.id) || !hit[m.id]) continue;
    got.push(m.id);
    const b = snap(s);
    applyEffects(s, { reputation: 4, morale: 5, shareholder: 3 });
    s.pending.push({ type: 'flash', tone: 'milestone', title: m.title, text: m.text, deltas: diff(b, snap(s)) });
    addLog(s, `🏆 ${m.title}`, true);
  }
}

// ---------- 나는 어떤 CEO였나 ----------
function prof(s) { return (s.prof = s.prof || { n: 0, agg: 0, holder: 0, staff: 0, clean: 0, stance: 0, months: 0, returns: 0, cases: 0 }); }
function trackChoice(s, c) {
  if (c.cancel) return;
  const f = features(c), P = prof(s), e = c.effects || {};
  P.n++;
  if (f.share > 0.5 || c.borrow || (e.asset || 0) >= 2) P.agg += 1; else if (f.cash > 0 || f.margin > 0) P.agg -= 0.5;
  if (f.shareholder > 1 || e.buyback) P.holder += 1; else if (f.shareholder < -1) P.holder -= 1;
  if (f.morale > 1) P.staff += 1; else if (f.morale < -1) P.staff -= 1;
  if (f.risk > 0 || f.inflate > 0) P.clean -= 1.5; else if (f.risk < 0 || f.reputation > 2) P.clean += 0.5;
}
export function ceoProfile(s) {
  const P = prof(s);
  const n = Math.max(4, P.n);
  const to100 = (x) => Math.round(clamp(50 + x * 50, 0, 100));
  const stanceAvg = P.months ? P.stance / P.months : 0;
  const perf = s.cap / s.startCap - 1;
  const axes = {
    공격성: to100(P.agg / n * 2.2 + stanceAvg * 0.25),
    주주친화: to100(P.holder / Math.max(4, n * 0.6 + P.returns * 0.4)),
    직원친화: to100(P.staff / n * 2.5 + (s.g.morale - 50) / 100),
    준법성: to100(P.clean / n * 2.5 - P.cases * 0.15 - (s.flags.restated ? 0.3 : 0)),
    성과: to100(clamp(perf, -0.8, 1.5) / 1.2),
  };
  const T = [
    [axes.준법성 < 35, '회계 마술사', '숫자를 만드는 데 탁월했다. 다만 그 숫자들은 감사인과 검찰의 관심도 함께 끌었다.', '실적 관리', '투명성'],
    [axes.공격성 >= 60 && axes.성과 >= 58, '정복자형 CEO', '과감하게 베팅했고, 시장은 그 베팅에 보상했다. 회사를 한 체급 위로 올려놓았다.', '과감한 실행력', '리스크 관리'],
    [axes.공격성 >= 60, '도박사형 CEO', '크게 걸었지만 판이 늘 따라 주지는 않았다. 성장의 꿈은 컸고, 청구서도 컸다.', '도전 정신', '타이밍'],
    [axes.주주친화 >= 60, '주주가치 수호자', '배당과 소각으로 주주에게 돌려주는 데 진심이었다. 주주총회가 가장 편한 CEO.', '주주 소통', '장기 투자'],
    [axes.직원친화 >= 60, '사람 중심 리더', '현장과 직원을 먼저 챙겼다. 회사 안에서는 존경받았지만, 시장은 가끔 답답해했다.', '조직 장악력', '비용 통제'],
    [axes.공격성 < 44 && axes.성과 >= 55, '안정 운영의 달인', '무리하지 않고도 꾸준히 성과를 냈다. 화려하진 않아도 믿음직한 CEO.', '꾸준함', '성장 동력'],
    [axes.공격성 < 44, '현상 유지형 관리자', '큰 사고는 없었지만 큰 도약도 없었다. 회사는 그가 온 날과 크게 다르지 않았다.', '안정감', '변화 추진'],
    [true, '균형 잡힌 실용주의자', '공격과 수비, 주주와 직원 사이에서 그때그때 균형을 잡았다.', '상황 판단', '뚜렷한 색깔'],
  ].find((x) => x[0]);
  return {
    type: T[1], desc: T[2], strength: T[3], weakness: T[4], axes,
    facts: [
      ['결재한 안건', `${P.n}건`], ['주가 변화', `${perf >= 0 ? '+' : ''}${(perf * 100).toFixed(0)}%`],
      ['점유율', `${(s.share).toFixed(1)}%`], ['경영활동', `${s.policyLog.length}회`],
      ['수사 받은 횟수', `${P.cases}회`], ['경영 성과', `${(s.miles || []).length}개`],
    ],
  };
}

// ---------- 경영활동 추천 (비서실장) ----------
export function policyRecommend(s) {
  const opts = policyOptions(s).filter((o) => !o.off);
  if (!opts.length) return null;
  const i = ind(s), dr = debtRatio(s), env = envScore(s);
  const cashRich = s.fin.cash > assetsOf(s) * 0.12, cashLow = s.fin.cash < assetsOf(s) * TEMP.minCashToAssets * 2;
  const mOk = margin(s) >= i.margin3y[2];
  const sc = {
    repay: dr > i.debtRatio * 1.1 || s.rating >= 2 ? [5, `부채비율이 ${dr.toFixed(0)}%로 업종 평균(${i.debtRatio}%)보다 높습니다. 빚부터 줄이시죠.`] : [0],
    compliance: (s.legal || 0) > 25 || s.case ? [6, '사법 리스크가 쌓여 있습니다. 지금 준법경영을 강화해야 수사로 번지지 않습니다.'] : [0],
    sell: cashLow ? [5, '현금이 바닥입니다. 비핵심 자산을 팔아 숨통을 틔우시죠.'] : [0],
    payout: cashRich && s.g.shareholder < 60 ? [4, '현금이 넉넉한데 주주 신뢰가 아쉽습니다. 돌려드릴 때입니다.'] : [0],
    newbiz: env > 0.3 && cashRich && dr < i.debtRatio * 1.2 ? [4, '업황이 좋고 돈도 있습니다. 미래 먹거리에 걸어볼 만합니다.'] : [0],
    mna: env > 0.2 && dr < i.debtRatio * 0.9 && s.rating <= 1 ? [4, '빚이 적고 등급이 좋아 지금이 인수하기 좋은 때입니다.'] : [0],
    restructure: !mOk && env < 0 ? [4, '업황이 꺾이는데 이익률이 업종 평균보다 낮습니다. 비용을 줄여야 합니다.'] : [0],
    launch: env >= -0.2 && s.share < 18 ? [3, '점유율을 끌어올릴 한 방이 필요합니다. 신제품을 내시죠.'] : [0],
    marketing: s.share < (s.startShare ?? 15) ? [3, '취임 때보다 점유율이 줄었습니다. 마케팅으로 되찾으시죠.'] : [0],
    rnd: env < 0.3 ? [2, '당장보다 2~3년 뒤를 보고 기술에 투자할 때입니다.'] : [0],
    equity: dr > i.debtRatio * 1.6 && s.g.shareholder >= 55 ? [3, '빚이 너무 많습니다. 주주 신뢰가 남아 있을 때 증자로 자본을 늘리시죠.'] : [0],
    offshore: !mOk && env < 0.3 ? [1, '원가 경쟁력이 떨어집니다. 생산기지 이전도 방법입니다.'] : [0],
  };
  const bias = { finance: { payout: 1.5, repay: 1, equity: 1, mna: 1 }, principle: { compliance: 2, repay: 1.5 }, field: { rnd: 1.5, launch: 1.5, marketing: 1 } }[s.advisor?.type] || {};
  let best = null;
  for (const o of opts) {
    const [v, why] = sc[o.id] || [0];
    if (!v) continue;
    const score = v + (bias[o.id] || 0);
    if (!best || score > best.score) best = { id: o.id, score, why };
  }
  return best || { id: opts.find((o) => o.id === 'rnd')?.id || opts[0].id, why: '당장 급한 불은 없습니다. 장기 경쟁력에 투자하시죠.' };
}

// ---------- 경영활동 미리보기: 시행하면 현금·부채가 얼마나 움직이나 ----------
export function policyPreview(s, id) {
  const c = JSON.parse(JSON.stringify(s));
  const ev = policyEvent(c, id);
  const d0 = debtRatio(c), cash0 = c.fin.cash, b0 = c.fin.borrowings, e0 = c.fin.equity;
  choose(c, ev, ev.choices[0]);
  const out = { cash: c.fin.cash - cash0, borrow: c.fin.borrowings - b0, equity: c.fin.equity - e0, debtBefore: d0, debtAfter: debtRatio(c), cashNow: cash0 };
  const lines = [];
  if (Math.abs(out.borrow) > 0.005 && out.borrow > 0) lines.push(`차입 ${fmt(out.borrow)}`);
  if (Math.abs(out.cash) > 0.005) lines.push(`현금 ${out.cash > 0 ? '+' : '−'}${fmt(Math.abs(out.cash))}`);
  if (out.borrow < -0.005) lines.push(`차입금 −${fmt(-out.borrow)}`);
  if (out.equity > 0.005) lines.push(`자본 +${fmt(out.equity)}`);
  if (Math.abs(out.debtAfter - out.debtBefore) >= 1) lines.push(`부채비율 ${out.debtBefore.toFixed(0)}% → ${out.debtAfter.toFixed(0)}%`);
  out.lines = lines;
  out.text = lines.join(' · ') || '현금이 한꺼번에 나가지 않고, 비용은 이익률로 반영됩니다';
  out.short = c.fin.cash < 0;
  return out;
}

// ---------- 부결 뒤 협상 카드 (TEMP: 효과는 게임 설정값) ----------
export function negotiationCards(s, used = []) {
  const cards = [
    { id: 'persuade', icon: '🤝', label: '반대 이사 설득', desc: '이번 달 일정 1칸을 써서 반대 이사를 따로 만납니다. 1~2표를 돌릴 수 있습니다.', off: (s.slots ?? 2) < 1 ? '이번 달 일정을 다 썼습니다' : null },
    { id: 'conditions', icon: '📜', label: '조건부 승인 수용', desc: '분기별 보고·성과 미달 시 철회 조건을 받아들입니다. 통과 가능성이 크게 오르지만, 6개월간 큰 안건이 더 까다로워집니다.' },
    s.origin === 'owner'
      ? { id: 'force', icon: '👑', label: '오너 권한으로 밀어붙이기', desc: '거의 통과합니다. 대신 "이사회 무력화" 비판으로 평판이 떨어지고 법률 리스크가 쌓입니다.' }
      : { id: 'holder', icon: '🏛️', label: '대주주에게 지원 요청', desc: '대주주가 사내이사 표를 모아 줍니다. 대신 대주주에게 빚을 져서, 몇 달 뒤 보답을 요구받습니다.' },
    { id: 'delay', icon: '⏳', label: '다음 달 재상정', desc: '한 달 뒤 같은 안건을 다시 올립니다. 그사이 상황이 바뀔 수 있습니다.' },
  ];
  return cards.map((c) => ({ ...c, off: c.off || (used.includes(c.id) ? '이미 썼습니다' : null) }));
}
export function negotiate(s, ev, c, id) {
  const b = snap(s);
  let c2 = { ...c }, text = '';
  if (id === 'persuade') { s.slots = Math.max(0, (s.slots ?? 2) - 1); c2.sway = (c.sway || 0) + 1 + (rand(s) < 0.5 ? 1 : 0); text = '반대 이사들을 한 명씩 만나 설명했다.'; }
  if (id === 'conditions') { c2.sway = (c.sway || 0) + 3; s.strictUntil = s.month + 6; applyEffects(s, { shareholder: -1 }); text = '이사회가 내건 조건을 받아들였다. 앞으로 6개월은 일거수일투족을 보고해야 한다.'; }
  if (id === 'holder') { c2.insideYes = true; applyEffects(s, { later: [{ after: 5, text: '대주주가 지난번 지원에 대한 보답으로 계열사와의 거래를 요구했다. 정중히 거절하자 분위기가 싸늘해졌다.', effects: { board: -8 } }] }); text = '대주주 측이 사내이사들에게 찬성을 당부했다.'; }
  if (id === 'force') { c2.force = true; applyEffects(s, { reputation: -6, legal: 8 }); text = '오너 지분을 앞세워 이사회를 압박했다.'; }
  if (id === 'delay') { s.deferred = { id: ev.id, at: s.month + 1 }; applyEffects(s, { board: 2 }); text = '안건을 다음 달 이사회로 넘겼다.'; }
  return { c: c2, text, deltas: diff(b, snap(s)) };
}

// ---------- 후속 사건 대처 ----------
// 효과가 전체적으로 얼마나 좋은지/나쁜지 대략 점수 (+면 좋음)
function effectScore(e = {}) {
  const m = e.margin ? e.margin.pp * Math.min(36, e.margin.months) / 12 : 0;
  return (e.share || 0) + (e.sentiment || 0) * 0.5 + (e.reputation || 0) * 0.15 + (e.morale || 0) * 0.08 + (e.shareholder || 0) * 0.15
    + (e.board || 0) * 0.08 + (e.cash || 0) * 1.2 + m * 1.5 - (e.risk || 0) * 0.04 - (e.legal || 0) * 0.05;
}
function scaleBad(e, f) {
  const o = {};
  for (const [k, v] of Object.entries(e || {})) {
    if (k === 'margin') o.margin = v.pp < 0 ? { ...v, pp: v.pp * f } : v;
    else if (typeof v === 'number') o[k] = (v < 0 && !['risk', 'legal'].includes(k)) || (v > 0 && ['risk', 'legal'].includes(k)) ? v * f : v;
    else o[k] = v;
  }
  return o;
}
export function followupOptions(s, p) {
  if (p.respond) return p.respond.map((r, i) => ({ k: String(i), label: r.label, desc: r.gamble ? '결과는 해 봐야 압니다' : r.scale != null && r.scale < 1 ? `피해를 ${Math.round((1 - r.scale) * 100)}% 줄입니다` : r.scale === 1 ? '피해를 그대로 받습니다' : '' }));
  if (p.mode === 'fail') return [
    { k: 'cut', label: '빠르게 정리한다', desc: '손실을 털고 다음으로 넘어갑니다. 시장은 결단을 좋게 봅니다.' },
    { k: 'retry', label: '한 번 더 밀어붙인다', desc: '추가로 돈을 넣어 다시 도전합니다. 성공하면 원래 기대한 효과의 일부를 얻습니다.' },
    { k: 'leave', label: '그대로 둔다', desc: '비용은 없지만 흐지부지됩니다.' },
  ];
  return [
    { k: 'fix', label: '돈을 들여 수습한다', desc: '비용을 써서 피해를 절반으로 줄입니다.' },
    { k: 'face', label: '공개 사과하고 정면 돌파한다', desc: '피해를 조금 줄이고 평판을 지킵니다.' },
    { k: 'blame', label: '책임자를 문책한다', desc: '피해를 조금 줄이고 이사회는 반기지만, 직원 사기가 떨어집니다.' },
    { k: 'ride', label: '버틴다', desc: '추가 비용 없이 피해를 그대로 받습니다.' },
  ];
}
export function followupChoose(s, p, k) {
  const b = snap(s);
  let text = '';
  if (p.respond) {
    const r = p.respond[+k];
    applyEffects(s, r.effects || {});
    applyEffects(s, scaleBad(p.effects, r.scale ?? 1));
    if (r.extra) applyEffects(s, r.extra);
    text = r.result;
    if (r.gamble) { const win = rand(s) < r.gamble.p; if (win) applyEffects(s, r.gamble.win); text = win ? r.gamble.winText : r.gamble.loseText; }
    addLog(s, `[후속 대응] ${text}`);
    return { text, deltas: diff(b, snap(s)) };
  }
  if (p.mode === 'fail') {
    if (k === 'cut') { applyEffects(s, { cash: -0.15, sentiment: 1.5 }); text = '미련 없이 정리했다. 시장은 빠른 결단을 반겼다.'; }
    if (k === 'retry') {
      applyEffects(s, { cash: -0.5 });
      if (rand(s) < 0.4) { const half = {}; for (const [kk, v] of Object.entries(p.effects || {})) half[kk] = kk === 'margin' ? { ...v, pp: v.pp * 0.6 } : typeof v === 'number' ? v * 0.6 : v; applyEffects(s, half); text = '두 번째 도전이 통했다. 늦었지만 성과가 나기 시작했다.'; }
      else { applyEffects(s, { sentiment: -2 }); text = '다시 밀어붙였지만 결과는 같았다. 돈만 더 들었다.'; }
    }
    if (k === 'leave') { text = '프로젝트는 조용히 잊혔다.'; }
  } else {
    if (k === 'fix') { applyEffects(s, { cash: -0.3, ...scaleBad(p.effects, 0.5) }); text = '비용을 들여 급한 불을 껐다. 피해는 절반으로 줄었다.'; }
    if (k === 'face') { applyEffects(s, scaleBad(p.effects, 0.75)); applyEffects(s, { reputation: 4 }); text = '고개 숙여 사과했다. "책임질 줄 아는 회사"라는 반응도 나왔다.'; }
    if (k === 'blame') { applyEffects(s, scaleBad(p.effects, 0.8)); applyEffects(s, { morale: -5, board: 3 }); text = '담당 임원을 물러나게 했다. 이사회는 단호한 대응을 반겼다.'; }
    if (k === 'ride') { applyEffects(s, p.effects); text = '그냥 버텼다.'; }
  }
  addLog(s, `[후속 대응] ${text}`);
  return { text, deltas: diff(b, snap(s)) };
}

// ---------- 경영권 분쟁 ----------
// 공시 → (2달 뒤) 의결권 확보전 → (2달 뒤) 임시주총 표대결. 지면 해임 엔딩
function stepContest(s) {
  if (s.ended) return;
  if (!s.contest) {
    const pc = s.cap / s.termStartCap - 1, pbr = s.cap / Math.max(0.1, s.fin.equity);
    let kind = null;
    if (s.origin === 'owner' && !s.flags.familyFeud && s.month >= 12 && rand(s) < 0.012 + ((s.g.chair ?? 60) < 30 ? 0.04 : 0)) { kind = 'family'; s.flags.familyFeud = true; }
    else if (((s.noneStreak || 0) >= 3 || s.g.shareholder < 25) && rand(s) < 0.08) kind = 'minority';
    else if (s.month - (s.lastContest ?? -99) >= 18 && rand(s) < 0.007 + (pc < -0.2 ? 0.012 : 0) + (pbr < 0.9 ? 0.01 : 0) - (s.origin === 'owner' ? 0.003 : 0)) kind = 'hostile';
    if (!kind) return;
    s.contest = { kind, stage: 'notice', our: 0, their: CONTESTS[kind].their, next: s.month };
    s.lastContest = s.month;
  }
  const c = s.contest;
  if (s.month >= c.next && !s.pending.some((x) => x.type === 'contest')) s.pending.push({ type: 'contest', stage: c.stage });
}
// 우리 편 의결권 (예상치): 우호 지분 + 대주주 + 남은 주주 중 우리 편 비율
export function contestTally(s) {
  const c = s.contest; if (!c) return null;
  const o = ORIGINS[s.origin];
  const base = (o.friendlyStake || 0) + (s.origin === 'owner' || c.kind === 'chair' ? 0 : 30 * clamp(((s.g.chair ?? s.g.board) - 20) / 40, 0, 1));
  const their0 = c.their;
  const float = Math.max(0, 100 - base - their0);
  const pc = s.cap / s.termStartCap - 1;
  const lean = clamp(0.4 + (s.g.shareholder - 50) / 100 * 0.6 + clamp(pc, -0.5, 0.5) * 0.5 + (s.g.reputation - 50) / 200, 0.15, 0.85);
  const our = clamp(base + float * lean + c.our, 0, 100);
  return { our, their: 100 - our };
}
export function contestCard(s, stage) {
  const c = s.contest, K = CONTESTS[c.kind];
  if (stage === 'notice') return { title: `${K.icon} ${K.title}`, text: K.notice, choices: K.open };
  if (stage === 'fight') return { title: `${K.icon} 의결권 확보전`, text: '임시주총까지 두 달. 표를 모아야 합니다. 지금 예상 의결권은 아래와 같습니다.', choices: CONTEST_FIGHT };
  return { title: `${K.icon} 임시주주총회 표대결`, text: '운명의 날입니다. 주주들이 표를 던집니다.', choices: [{ label: '표결 결과를 본다' }] };
}
export function contestChoose(s, stage, idx) {
  const c = s.contest; if (!c) return null;
  const b = snap(s);
  let text = '', ended = null, won = null;
  if (stage === 'vote') {
    const t = contestTally(s);
    const our = clamp(t.our + gauss(s) * 4, 0, 100);
    won = our > 50;
    if (won) {
      applyEffects(s, { reputation: 8, sentiment: 5, board: 6, shareholder: 4 });
      text = `우리 편 ${our.toFixed(1)}% 대 상대 ${(100 - our).toFixed(1)}%. 경영권을 지켜냈다! "위기에 강한 CEO"라는 평가가 나왔다.`;
      prof(s).defended = (prof(s).defended || 0) + 1;
      s.contest = null;
    } else {
      text = `우리 편 ${our.toFixed(1)}% 대 상대 ${(100 - our).toFixed(1)}%. 해임안이 통과됐다.`;
      s.contest = null; endGame(s, 'ousted'); ended = 'ousted';
    }
    addLog(s, `[경영권 분쟁] ${text}`, true);
    return { text, deltas: diff(b, snap(s)), ended, won, tally: { our, their: 100 - our } };
  }
  const ch = (stage === 'notice' ? CONTESTS[c.kind].open : CONTEST_FIGHT)[idx];
  applyEffects(s, ch.effects || {});
  c.our += ch.our || 0; c.their += ch.their || 0;
  if (ch.ourByRep) c.our += clamp((s.g.reputation - 40) / 6, 0, 8);
  text = ch.result;
  if (ch.end) { s.contest = null; text += ' 분쟁은 여기서 끝났다.'; }
  else { c.stage = stage === 'notice' ? 'fight' : 'vote'; c.next = s.month + 2; }
  addLog(s, `[경영권 분쟁] ${text}`, true);
  return { text, deltas: diff(b, snap(s)), ended, next: s.contest ? s.contest.stage : null, tally: s.contest ? contestTally(s) : null };
}

// ---------- 달 중간 주가 출렁임 (화면에서 한 달에 몇 번 호출) ----------
export function tick(s) {
  const r = rand(s);
  let jump = 0;
  if (r < 0.03) jump = -(0.05 + rand(s) * 0.04);      // 가끔 하루 -5~-9%
  else if (r < 0.06) jump = 0.05 + rand(s) * 0.04;    // 가끔 하루 +5~+9%
  const move = gauss(s) * 0.012 + jump;
  s.cap = Math.max(0.3, s.cap * (1 + move));
  s.termPeak = Math.max(s.termPeak || s.cap, s.cap);
  return move;
}

// ---------- 활동별 후속 결과 (2단계) ----------
function resolveOutcome(s, d) {
  const O = OUTCOMES[d.outcome]; if (!O) return;
  const lean = { marketing: (s.g.reputation - 50) / 100, rnd: (s.g.morale - 50) / 100, launch: envScore(s) * 0.4, newbiz: envScore(s) * 0.5,
    mna: (s.g.morale - 50) / 100, restructure: (s.g.morale - 50) / 120, offshore: 0 }[d.outcome] || 0; // 상황이 좋으면 좋은 결과가 나올 확률↑
  const ws = O.list.map((o) => Math.max(0.02, o.w * (o.good ? 1 + lean : 1 - lean)));
  let r = rand(s) * ws.reduce((a, b) => a + b, 0), pick = O.list[0];
  for (let i = 0; i < ws.length; i++) { r -= ws[i]; if (r <= 0) { pick = O.list[i]; break; } }
  addLog(s, `[${O.from} · ${pick.tier}] ${pick.text}`, true);
  if (pick.good) { const b = snap(s); applyEffects(s, pick.effects); s.pending.push({ type: 'outcome', from: O.from, after: d.after, tier: pick.tier, text: pick.text, deltas: diff(b, snap(s)) }); }
  else s.pending.push({ type: 'followup', mode: 'custom', tier: pick.tier, from: O.from, after: d.after, text: pick.text, effects: pick.effects, respond: pick.respond });
}

// ---------- 3단계: 혐의 기록과 청문회 질의응답 ----------
function recordSin(s, ev, c) {
  const e = c.effects || {};
  if (!((e.risk || 0) > 0 || (e.inflate || 0) > 0 || (e.legal || 0) > 0 || CHARGES.some((x) => x.test(ev, c)))) return;
  const ch = CHARGES.find((x) => x.test(ev, c));
  let name = ch ? ch.name : '업무상 배임';
  if (s.origin === 'owner' && name === '업무상 배임') name = '경영권 승계 관련 배임';
  (s.sins = s.sins || []).push({ name, law: ch?.law || '형법', title: ev.title, label: c.label, when: `${s.year}년 ${s.mon}월`, weight: (e.risk || 0) + (e.inflate || 0) * 30 + (e.legal || 0) });
}
function attachCharge(s, c) {
  const sins = (s.sins || []).slice().sort((a, b) => b.weight - a.weight);
  if (sins.length) {
    const top = sins[0];
    c.charge = c.charge || top.name;
    c.sin = `${top.when} 대표님이 결재한 「${top.title}」 '${top.label}' 건`;
    c.evidence = clamp(sins.reduce((a, x) => a + x.weight, 0), 10, 95);
  } else {
    // 근거 없는 표적 수사 — 출신마다 걸리는 방식이 다르다
    c.charge = c.charge || { owner: '편법 증여 의혹', hired: '전임 경영진의 분식회계 승계 책임', insider: '실무자 시절 결재 서류' }[s.origin];
    c.sin = { owner: '아버지 회장에게서 지분을 넘겨받은 과정', hired: '취임 전 전임 대표 시절의 회계 처리', insider: '부장 시절 대표님 서명이 들어간 오래된 계약서' }[s.origin];
    c.evidence = 10 + rand(s) * 25;
  }
}
export function hearingQuestions(s) {
  const pool = HEARING_Q[s.case?.charge] || HEARING_Q.default;
  return { questions: pool, answers: HEARING_A };
}
// 질문 하나에 답한다 (qi: 0~2). 마지막 답이면 청문회 결과까지 정리
export function hearingAnswer(s, qi, k) {
  const c = s.case; if (!c) return null;
  const b = snap(s);
  c.stmt = c.stmt || [];
  c.stmt.push(k);
  let text = '';
  if (k === 'admit') { c.heat += 3; applyEffects(s, { reputation: 3 }); text = '의원석이 잠시 조용해졌다. "그나마 솔직하시네요."'; }
  if (k === 'deny') {
    c.heat -= 2; applyEffects(s, { reputation: -1 });
    if ((c.evidence || 30) > 45 && rand(s) < (c.evidence || 30) / 100) { c.perjury = true; text = '의원이 서류를 흔들었다. "이 문서에 서명하신 분이 누구죠?" 위증 논란이 일기 시작했다.'; }
    else text = '단호하게 부인했다. 의원은 더 몰아붙이지 못했다.';
  }
  if (k === 'dunno') {
    c.dunno = (c.dunno || 0) + 1; applyEffects(s, { reputation: -5 });
    text = c.dunno >= 3 ? '"기억나지 않습니다"를 세 번째 반복하자 위원장이 국정조사 추진을 선언했다.' : '"기억나지 않습니다." 방청석에서 실소가 터졌다.';
    if (c.dunno >= 3) c.heat += 8;
  }
  if (k === 'attack') {
    if (rand(s) < 0.5) { c.heat -= 3; applyEffects(s, { reputation: 6 }); text = '"의원님 지역구 공장 증설은 누가 했습니까?" 역공이 통했다. 여론이 갈렸다.'; }
    else { c.heat += 5; applyEffects(s, { reputation: -9 }); text = '역공이 오만하게 비쳤다. "국회를 무시하느냐"는 호통이 쏟아졌다.'; }
  }
  let end = null;
  if (qi >= 2) {
    if (c.perjury) { c.heat += 12; applyEffects(s, { reputation: -6, sentiment: -2 }); end = '국회가 대표님을 위증 혐의로 검찰에 고발했다. 혐의가 하나 더 늘었다.'; c.charge = `${c.charge || '업무상 배임'} + 국회 위증`; }
    if (c.heat < 42) { end = (end ? end + ' 다만 ' : '') + '청문회는 질타로 끝났고, 검찰은 불기소를 결정했다.'; applyEffects(s, { sentiment: 2 }); s.case = null; s.legal *= 0.5; }
    else { end = (end ? end + ' ' : '') + '청문회가 끝나자 검찰이 영장 청구를 검토한다는 소식이 들렸다.'; c.stage = 'warrant'; c.next = s.month + 2; }
    addLog(s, `[청문회] ${end}`, true);
  }
  if (s.case) c.heat = clamp(c.heat, 0, 100);
  return { text, end, deltas: diff(b, snap(s)) };
}

// ---------- 4단계: 등장인물 · 회장 · 이야기 사건 ----------
function initCast(s) {
  if (s.cast) return;
  const name = () => pick(s, SURNAMES) + pick(s, GIVEN);
  const fam = (s.name || '김').slice(0, 1);
  s.cast = {
    chair: s.origin === 'owner' ? fam + pick(s, GIVEN) : name(),
    sibling: fam + pick(s, GIVEN),
    union: name(), reporter: name(), rival: name(), activist: name(),
  };
  if (s.g.chair == null) s.g.chair = { owner: 60, hired: 55, insider: 50 }[s.origin];
}
export function castText(s, t) {
  if (!t) return t;
  const c = s.cast || {};
  return t.replace(/\{chair\}/g, c.chair).replace(/\{sibling\}/g, c.sibling).replace(/\{union\}/g, c.union)
    .replace(/\{reporter\}/g, c.reporter).replace(/\{rival\}/g, c.rival).replace(/\{activist\}/g, c.activist).replace(/\{company\}/g, s.company);
}
function castEv(s, ev) {
  return { ...ev, who: castText(s, ev.who), text: castText(s, ev.text), kind: ev.kind || 'politics',
    choices: ev.choices.map((c) => ({ ...c, label: castText(s, c.label), result: castText(s, c.result), effects: c.later ? { ...c.effects, later: c.later.map((l) => ({ ...l, text: castText(s, l.text), fail: castText(s, l.fail) })) } : c.effects })) };
}
// 이야기 사건: 결재 안건 중 약 30%를 회장·라이벌·기자·노조 사건으로 (같은 사건은 2년에 한 번)
function drawStoryEvent(s) {
  if (rand(s) > 0.3) return null;
  const recent = (s.storyLog || []).filter((x) => s.month - x.m < 24).map((x) => x.id);
  const pool = [...CHAIR_EVENTS.filter((e) => e.origin === s.origin), ...CAST_EVENTS].filter((e) => !recent.includes(e.id));
  if (!pool.length) return null;
  const ev = pick(s, pool);
  (s.storyLog = s.storyLog || []).push({ id: ev.id, m: s.month });
  return castEv(s, ev);
}
export function chapterCard(s, p) {
  const C = CHAPTERS[p.idx] || CHAPTERS[0];
  const yr = p.idx + 1;
  const title = p.term >= 2 && p.idx === 0 ? `${p.term}기의 시작` : `${p.term}기 ${yr}년차 · ${C.title}`;
  const chairLine = s.origin === 'owner' ? `아버지 ${s.cast.chair} 회장의 신임` : `${s.cast.chair} 회장의 신임`;
  const g = s.g.chair ?? 50;
  const mood = g >= 65 ? '두텁습니다' : g >= 40 ? '그럭저럭입니다' : g >= 20 ? '흔들리고 있습니다' : '바닥입니다';
  return { title, text: p.term >= 2 && p.idx === 0 ? '연임에 성공했다. 하지만 주주들의 눈높이는 더 올라갔다.' : C.text, chair: `${chairLine}이 ${mood}.` };
}

// ---------- 엔딩 에필로그: 퇴임 인터뷰 ----------
export function epilogue(s) {
  initCast(s);
  const P = ceoProfile(s), how = s.ended?.how;
  const big = (s.log || []).filter((l) => l.notable && /「/.test(l.text)).map((l) => l.text);
  const pick1 = big.length ? big[Math.floor(big.length / 2)] : null;
  const perf = s.cap / s.startCap - 1;
  const qa = [
    ['Q. 가장 기억에 남는 결정은요?', pick1 ? `"${pick1.replace(/^「|」.*$/g, '')}… 그때 밤을 새웠죠. ${perf >= 0 ? '결과적으로 잘한 결정이었다고 봅니다.' : '지금 보면 다르게 했어야 했나 싶습니다.'}"` : '"매달 결재 하나하나가 다 기억에 남습니다."'],
    ['Q. 아쉬운 점이 있다면요?', `"${josa(P.weakness, '이', '가')} 부족했다는 말, 인정합니다. ${how === 'jailed' ? '법정에 선 건 제 판단이 틀렸기 때문입니다.' : how === 'ousted' ? '표 대결에서 진 건 주주들의 마음을 못 얻은 제 탓입니다.' : how === 'bankrupt' ? '직원들에게 가장 미안합니다.' : '그래도 최선을 다했습니다.'}"`],
    ['Q. 후배 CEO에게 한마디 한다면요?', P.axes.준법성 < 40 ? '"숫자는 언젠가 진실을 말합니다. 장부에 손대지 마세요."' : P.axes.공격성 >= 60 ? '"과감하되, 돌아올 다리는 남겨 두세요."' : '"주주총회는 3년마다 오지만, 신뢰는 매일 쌓입니다."'],
  ];
  let after;
  if (how === 'jailed') after = rand(s) < 0.35 ? '복역 2년 만에 특별사면으로 풀려났다. 하지만 경영에는 돌아오지 못했다.' : '항소했지만 형이 확정됐다. 회사는 새 대표 체제로 바뀌었다.';
  else if (how === 'bankrupt') after = '회사는 채권단 관리 아래 사업부를 하나씩 팔며 버티고 있다.';
  else if (how === 'ousted') after = '새 경영진은 취임 첫날 전임 대표의 결정들을 하나씩 뒤집기 시작했다.';
  else if (perf >= 1) after = `회사는 그가 남긴 체력으로 몇 년 더 성장했다. 업계에서는 '${s.name} 시대'라는 말이 남았다.`;
  else if (perf >= 0) after = '후임은 무난하게 회사를 넘겨받았다. 큰 흔적은 없지만 큰 상처도 없었다.';
  else after = '후임 대표는 취임사에서 "체질 개선"을 가장 먼저 꺼냈다.';
  return { reporter: s.cast.reporter, qa, after };
}

// 받침에 따라 조사를 고른다 (예: 투자가 / 관리가 / 타이밍이)
export function josa(word, withBatchim, without) {
  const c = word.charCodeAt(word.length - 1);
  const has = c >= 0xac00 && c <= 0xd7a3 && (c - 0xac00) % 28 !== 0;
  return word + (has ? withBatchim : without);
}
