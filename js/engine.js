// 계산 엔진 — 화면과 분리된 순수 로직 (Node 테스트에서도 그대로 실행)
// 단위: 금액은 조원
import {
  RIVALS, INDUSTRIES, VALUATION, BASE_RATE, RATINGS, TAX_RATE, TEMP, ORIGINS, START_CAP, RANK_LIMIT,
} from '../data/market.js?v=20261220f';
import { EVENTS, SHOCKS } from '../data/events.js?v=20261220f';
import { ADVISOR_TYPES, SURNAMES, GIVEN, ROUTINE_PICKS } from '../data/advisors.js?v=20261220f';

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
  const cap = START_CAP[industry];
  const equity = cap / VALUATION.pbr;
  const liab = equity * ind.debtRatio / 100;
  const assets = equity + liab;
  const borrowings = assets * ind.borrowDep / 100;
  const cash = assets * TEMP.cashToAssets;
  // 손익: 시총 ÷ PER = 순이익 → 세전이익 → (+이자) → 영업이익 ÷ 업종 영업이익률 = 매출
  const net = cap / per;
  const pretax = net / (1 - TAX_RATE);
  const interest = borrowings * (BASE_RATE + RATINGS[0].spread) / 100;
  const revenue = (pretax + interest) / (ind.margin3y[2] / 100);

  const m = ind.margin3y;
  const base = (m[0] + m[1] + m[2]) / 3;
  const amp = (Math.max(...m) - Math.min(...m)) / 2;

  Object.assign(s, {
    name, origin, industry, company: COMPANY_NAMES[industry], advisor,
    age: TEMP.startAge[origin], year: 2027, mon: 4, // 3월 주총에서 선임 → 4월부터 경영
    month: 0, term: 1, termMonth: 0,
    fin: { cash, otherAssets: assets - cash, borrowings, otherLiab: liab - borrowings, equity, inflated: 0 },
    marketSize: revenue / (TEMP.startShare / 100), share: TEMP.startShare,
    marginBase: base, cycle: m[2] - base, amp, mods: [],
    baseRate: BASE_RATE, rating: 0,
    g: { ...ORIGINS[origin].gauges }, risk: 0,
    sentiment: 0, cap, startCap: cap, termStartCap: cap, bestRank: 99,
    q: { rev: 0, op: 0, net: 0 }, lastQ: null, y: blankYear(), lastY: null,
    nets: [], caps: [cap],
    flags: {}, later: [], used: [], log: [],
    phase: 'play', pending: [], ended: null,
  });
  s.bestRank = rankOf(s);
  initBoard(s);
  s.openFS = snapshotFS(s); s.openFS.opening = true; // 취임 시점 재무상태표 (첫해 비교용)
  s.advisorSince = 0;
  addLog(s, `${ind.name} 기업의 대표이사로 선임됐다.`, true);
  return s;
}
export const COMPANY_NAMES = { semi: '새빛반도체', auto: '한누리모터스', retail: '모두리테일', it: '이음플랫폼', consumer: '바른생활' };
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
export const margin = (s) => s.marginBase + s.cycle + s.mods.reduce((a, x) => a + x.pp, 0) + (s.g.morale - 50) / 40;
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
  s.mon++; if (s.mon > 12) { s.mon = 1; s.year++; }
  if (s.month % 12 === 0) s.age++;

  // 시장 컨센서스: 이번 달 업황 충격이 오기 전의 추세로 예상치를 쌓는다
  s.q.exp = (s.q.exp || 0) + annualRevenue(s) * (1 + ind(s).growth / 100 / 12) / 12 * margin(s) / 100;

  // 업황: 평균으로 돌아가려는 힘 + 무작위 충격
  const vol = Math.max(0.05, s.amp / 6);
  s.cycle = clamp(s.cycle * 0.93 + gauss(s) * vol, -s.amp * 1.2, s.amp * 1.2);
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
  for (const k of Object.keys(s.g)) s.g[k] = clamp(s.g[k] + (50 - s.g[k]) * 0.01, 0, 100);
  s.sentiment *= 0.85;
  s.risk *= 0.995;

  // 예약된 효과
  const due = s.later.filter((x) => x.at <= s.month);
  s.later = s.later.filter((x) => x.at > s.month);
  for (const d of due) {
    const ok = d.chance == null || rand(s) < d.chance;
    if (ok) { const b = snap(s); applyEffects(s, d.effects); s.pending.push({ type: 'outcome', from: d.from, after: d.after, text: d.text, deltas: diff(b, snap(s)) }); addLog(s, d.text, true); }
    else if (d.fail) { s.pending.push({ type: 'outcome', from: d.from, after: d.after, text: d.fail, deltas: [], fail: true }); addLog(s, d.fail); }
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
  const fair = ttm > 0 ? ttm * per : Math.max(0.5, s.fin.equity * VALUATION.pbr * 0.6);
  const mood = 1 + (s.g.shareholder - 50) / 250 + (s.g.reputation - 50) / 500 + s.sentiment / 100;
  const target = Math.max(0.3, fair * mood);
  s.cap = Math.max(0.3, s.cap + (target - s.cap) * 0.25 + s.cap * gauss(s) * 0.025);
  s.caps.push(s.cap); if (s.caps.length > 60) s.caps.shift();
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
    restated = s.fin.inflated;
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
    if (e.asset) s.fin.otherAssets += R * e.asset / 100;  // 현금 → 설비·지분 (자본 변화 없음)
    else if (x < 0) {                                     // 비용 지출 → 그 분기 손익에 비용으로 반영 → 이익잉여금(자본) 감소
      s.fin.equity += x;
      s.y.op += x; s.y.pretax += x; s.y.net += x; s.q.op += x; s.q.net += x;
      s.q.oneOff = (s.q.oneOff || 0) + x; // 시장은 일회성 비용을 걸러서 본다 (기대치 비교·기업가치 평가에서 제외)
    }
    else s.fin.otherAssets -= x;                          // 자산 매각 → 장부가로 처분
  }
  if (e.issueEquity) { s.fin.otherAssets += R * e.issueEquity / 100; s.fin.equity += R * e.issueEquity / 100; }
  if (e.buyback) { const x = R * e.buyback / 100; s.fin.cash -= x; s.fin.equity -= x; }
  if (e.share) s.share = clamp(s.share + e.share, 1, 60);
  if (e.margin) s.mods.push({ pp: e.margin.pp, until: s.month + e.margin.months });
  if (e.sentiment) { s.cap = Math.max(0.3, s.cap * (1 + e.sentiment / 100)); s.sentiment += e.sentiment * 0.3; }
  if (e.cycle) s.cycle -= s.amp * Math.abs(e.cycle);
  if (e.baseRate) s.baseRate += e.baseRate;
  for (const k of ['shareholder', 'board', 'morale', 'reputation']) {
    if (!e[k]) continue;
    const v = k === 'morale' && e[k] < 0 && perk(s).moraleGuard ? e[k] * perk(s).moraleGuard : e[k];
    s.g[k] = clamp(s.g[k] + v, 0, 100);
  }
  if (e.risk) s.risk = clamp(s.risk + e.risk, 0, 100);
  if (e.inflate) {
    const x = R * e.inflate / 100;
    s.fin.inflated += x; s.fin.otherAssets += x; s.fin.equity += x; s.y.op += x; s.y.net += x; s.q.op += x;
  }
  if (e.later) for (const l of e.later) s.later.push({ ...l, at: s.month + l.after, from: from || l.from || null });
}

// ---------- 사건 ----------
export function drawEvent(s) {
  if (rand(s) < 0.12) {
    const pool = SHOCKS.filter((x) => !x.industries || x.industries.includes(s.industry));
    const sh = pick(s, pool);
    const b = snap(s);
    applyEffects(s, sh.effects);
    addLog(s, sh.text);
    return { shock: true, ...sh, deltas: diff(b, snap(s)) };
  }
  const pool = EVENTS.filter((e) =>
    !s.used.includes(e.id) &&
    (!e.industries || e.industries.includes(s.industry)) &&
    (!e.requires || s.flags[e.requires]) &&
    (!e.months || e.months.includes(s.mon)));
  if (!pool.length) return null;
  // 업종 전용 사건은 조금 더 자주
  const weighted = pool.flatMap((e) => (e.industries ? [e, e] : [e]));
  const ev = pick(s, weighted);
  s.used.push(ev.id);
  if (ev.onShow) applyEffects(s, ev.onShow);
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
  addLog(s, `「${ev.title}」 — ${choice.label}.`, ev.kind === 'big' || ev.kind === 'politics');
  const pending = (choice.effects.later || []).map((l) => ({ after: l.after, chance: l.chance }));
  return { deltas: diff(b, snap(s)), pending };
}

// ---------- 즉시 결과 표시용: 전후 비교 ----------
export function snap(s) {
  return { price: priceOf(s), cap: s.cap, cash: s.fin.cash, rev: annualRevenue(s), share: s.share, margin: margin(s),
    debt: debtRatio(s), shareholder: s.g.shareholder, board: s.g.board, morale: s.g.morale, reputation: s.g.reputation };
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
  for (const [k, label] of [['shareholder', '주주 신뢰'], ['board', '이사회'], ['morale', '직원 사기'], ['reputation', '평판']]) {
    const d = b[k] - a[k];
    if (Math.abs(d) >= 1) out.push({ k, label, v: d > 0 ? (d >= 8 ? '크게 오름' : '오름') : (d <= -8 ? '크게 떨어짐' : '떨어짐'), up: d > 0 });
  }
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
export function shareholderReturn(s, kind) {
  const ttm = Math.max(0, s.nets.reduce((a, b) => a + b, 0));
  if (kind === 'div') { const x = ttm * 0.25 / 4; s.fin.cash -= x; s.fin.equity -= x; s.g.shareholder = clamp(s.g.shareholder + 2, 0, 100); }
  if (kind === 'divUp') { const x = ttm * 0.45 / 4; s.fin.cash -= x; s.fin.equity -= x; s.g.shareholder = clamp(s.g.shareholder + 5, 0, 100); s.sentiment += 2; }
  if (kind === 'buyback') { const x = ttm * 0.3 / 4; s.fin.cash -= x; s.fin.equity -= x; s.sentiment += 4; s.g.shareholder = clamp(s.g.shareholder + 3, 0, 100); }
  if (kind === 'none') { s.g.shareholder = clamp(s.g.shareholder - 1.5, 0, 100); s.mods.push({ pp: 0.15, until: s.month + 12 }); } // 남긴 돈을 투자 → 1년간 이익률 소폭 개선
}

// ---------- 연임 주총 ----------
export function vote(s) {
  const o = ORIGINS[s.origin];
  const friendly = o.friendlyStake;
  const bigHolder = s.origin === 'owner' ? 0 : 30;                 // TEMP: 대주주 지분
  const bigYes = s.g.board >= 55;
  const rest = 100 - friendly - bigHolder;
  const priceChg = s.cap / s.termStartCap - 1;
  let rate = 0.0 + 0.45 * s.g.shareholder / 100 + clamp(priceChg, -0.5, 0.5) * 0.6 + 0.15 * s.g.reputation / 100;
  if (s.flags.lastOpinion && s.flags.lastOpinion !== '적정') rate -= 0.2;
  rate = clamp(rate, 0.05, 0.95);
  const yes = friendly + (bigYes ? bigHolder : 0) + rest * rate;
  const pass = yes > 50;
  return { yes, pass, bigYes, priceChg, friendly, bigHolder, rate };
}
export function resolveVote(s, result) {
  s.pending = s.pending.filter((p) => p.type !== 'vote');
  if (!result.pass) {
    addLog(s, `연임 주총에서 찬성 ${result.yes.toFixed(1)}%로 연임안이 부결됐다.`, true);
    return endGame(s, 'voted');
  }
  s.term++; s.termMonth = 0; s.termStartCap = s.cap;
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
  if (how === 'fired') return '이사회에서 해임된 CEO';
  const bad = s.flags.badOpinion;
  if (how === 'voted') return bad ? '분식의 끝은 주총장' : (s.term === 1 ? '단임으로 끝난 CEO' : `${s.term}기에서 멈춘 CEO`);
  const r = s.bestRank;
  if (r === 1) return '시총 1위, 전설의 CEO';
  if (r <= 3) return '재계의 거인';
  if (r <= 10) return '10대 기업을 만든 CEO';
  if (s.industry === 'retail' && r < RANK_LIMIT) return '유통 공룡의 탄생';
  if (s.origin === 'insider' && s.term >= 2) return '샐러리맨 신화';
  return how === 'age' ? '끝까지 자리를 지킨 CEO' : '박수 받으며 떠난 CEO';
}
function storyOf(s, how) {
  const o = ORIGINS[s.origin];
  const first = `${ind(s).name} 기업에 ${o.name} 대표로 취임했다.`;
  const notable = s.log.filter((x) => x.notable).slice(1);
  const pickN = notable.length <= 4 ? notable : [notable[0], notable[Math.floor(notable.length / 3)], notable[Math.floor(notable.length * 2 / 3)], notable[notable.length - 1]];
  const end = { bankrupt: '결국 회사는 부도를 맞았다.', voted: '주주들은 그를 다시 선택하지 않았다.', fired: '이사회는 그를 대표이사 자리에서 끌어내렸다.', retire: '그는 스스로 물러났다.', age: `${s.age}세, 은퇴했다.` }[how];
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
  if (ev.id === 'C5' && /몰아/.test(c.label)) return { quorum: 'twoThirds', law: '상법 제398조 — 주요주주 등과의 거래, 이사 3분의 2 이상 승인' };
  // 실제로 돈·자산이 크게 움직이는 실행 안건만 (아무것도 안 하는 선택은 표결 대상 아님)
  const big = c.borrow || e.issueEquity || (e.asset && e.asset >= 2) || (e.cash && Math.abs(e.cash) >= 1.5) || e.buyback || (e.share && Math.abs(e.share) >= 2 && (e.cash || e.asset));
  if (big) return { quorum: 'majority', law: '상법 제393조 — 중요한 자산의 처분·대규모 차입 등은 이사회 결의' };
  return null;
}
// 안건이 얼마나 무리한가 (0~1): 중립 이사의 판단 기준
function riskiness(s, ev, c) {
  const f = features(c);
  let r = 0.12; // 큰 안건은 기본적으로 검토 부담이 있다 (TEMP)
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
    const p = d.stance === 'F' ? 0.97 - risk * 0.25 : d.stance === 'N' ? 0.86 - risk * 1.0 + mood : 0.3 - risk * 0.3 + mood;
    return { ...d, yes: rand(s) < clamp(p, 0.02, 0.99) };
  });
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
  s.advisor = cand;
  s.advisorSince = s.month;
  addLog(s, `비서실장을 ${old ? old.name + '에서 ' : ''}${cand.name}(으)로 ${mode === 'honor' ? '교체했다' : '전격 경질하고 교체했다'}.`, true);
  return diff(b, snap(s));
}
