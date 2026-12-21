// 화면 — 엔진(engine.js)의 상태를 그리고, 버튼을 엔진 함수에 연결한다
// 시간은 저절로 흐르고(1배속·2배속), 결재 카드가 뜨면 멈춘다
import * as E from './engine.js?v=20261221z';
import { ORIGINS, RATINGS, QUARTILES, INDUSTRIES, RANK_LIMIT, STANCES, STANCE_COOLDOWN } from '../data/market.js?v=20261221z';
import { ADVISOR_TYPES } from '../data/advisors.js?v=20261221z';

const ICON = { owner: '🏛️', hired: '🧭', insider: '🌱' };
const IND_ICON = { semi: '💾', auto: '🚗', retail: '🛒', it: '💻', consumer: '🧴' };
// TEMP: 한 달이 흐르는 시간(ms)과 달마다 결재 안건이 올라올 확률
const MONTH_MS = { 1: 6000, 2: 3000 };            // 한 달 동안 시간이 흐르는 길이 (그 사이 결재가 무작위로 뜬다)
const EVENT_CHANCE = { first: [0.6, 0.3], later: [0.35, 0.12] }; // 한 달에 결재 1건, 2건이 뜰 확률
const FRAME = 100;

const app = document.getElementById('app');
const SAVE = 'ceo3.save';
let S = null;
let agendaNo = 0;
const clock = { timer: null, speed: 1, userPaused: false, busy: false, t: 0, evAt: null, waiting: false };

const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const money = (x) => `<span class="money">${E.fmt(x)}</span>`;
const pct = (x, d = 1) => `<span class="num">${x.toFixed(d)}%</span>`;
const save = () => { try { localStorage.setItem(SAVE, JSON.stringify({ S, agendaNo, speed: clock.speed })); } catch (_) {} };
// 저장 형식이 바뀌면(v) 예전 저장은 버린다 — 예전 판을 새 코드로 열면 깨질 수 있어서
const loadSave = () => { try { const d = JSON.parse(localStorage.getItem(SAVE)); return d && d.S && d.S.v === 2 ? d : null; } catch (_) { return null; } };
const clearSave = () => { try { localStorage.removeItem(SAVE); } catch (_) {} };
const advisorType = () => (S.advisor ? ADVISOR_TYPES[S.advisor.type] : null);

// ---------- 1. 시작 ----------
function renderSetup() {
  stopClock();
  const saved = loadSave();
  let origin = 'hired', industry = 'random';
  const seed = E.randomSeed();
  const names = ['한도윤', '서지환', '윤태경', '강민서', '정우진', '오세린', '백시온', '문하람'];
  app.innerHTML = `
  <section class="hero fade">
    <span class="badge">이사회 안건 제1호</span>
    <h1>주총까지<br>36개월</h1>
    <p>상장사 대표이사로 선임됐습니다. 3년 뒤 주주총회에서 다시 신임을 받아야 합니다. 결재는 당신의 몫입니다.</p>
  </section>
  ${saved && saved.S && !saved.S.ended ? `<div class="card fade"><div class="between"><div><div class="label">이어 하기</div><b>${esc(saved.S.company)} · ${saved.S.term}기 ${saved.S.year}년 ${saved.S.mon}월</b></div><button class="btn small" id="resume">이어 하기</button></div></div>` : ''}
  <div class="card fade">
    <div class="label">대표 이름</div>
    <input class="input" id="name" maxlength="10" value="${names[Math.floor(Math.random() * names.length)]}" style="margin-top:8px">
    <div class="label" style="margin-top:18px">출신</div>
    ${Object.entries(ORIGINS).map(([k, o]) => `<button class="choice" data-o="${k}" aria-pressed="${k === origin}"><span class="ic">${ICON[k]}</span><span><b>${o.name}</b><span class="d">${o.desc}</span></span></button>`).join('')}
    <div class="label" style="margin-top:18px">업종</div>
    <div class="chips">
      <button class="chip" data-i="random" aria-pressed="true">🎲 무작위</button>
      ${Object.entries(INDUSTRIES).map(([k, i]) => `<button class="chip" data-i="${k}" aria-pressed="false">${IND_ICON[k]} ${i.name}</button>`).join('')}
    </div>
    <p class="muted" style="margin:8px 0 0">업종마다 시작 규모가 다릅니다. 유통은 순위표 밖에서 출발합니다.</p>
    <div class="between" style="margin-top:14px"><span class="label">시드</span><span class="num">${seed}</span></div>
  </div>
  <button class="btn fade" id="go">다음 — 비서실장 인선</button>
  <p class="muted" style="text-align:center">출신만 고르면 바로 시작해도 괜찮아요.</p>`;
  app.querySelectorAll('.choice').forEach((b) => b.onclick = () => {
    origin = b.dataset.o;
    app.querySelectorAll('.choice').forEach((x) => x.setAttribute('aria-pressed', x === b));
  });
  app.querySelectorAll('.chip').forEach((b) => b.onclick = () => {
    industry = b.dataset.i;
    app.querySelectorAll('.chip').forEach((x) => x.setAttribute('aria-pressed', x === b));
  });
  document.getElementById('go').onclick = () => renderAdvisors({ name: document.getElementById('name').value.trim() || '익명', origin, industry, seed });
  const r = document.getElementById('resume');
  if (r) r.onclick = () => { S = saved.S; agendaNo = saved.agendaNo || 0; clock.speed = saved.speed || 1; clock.userPaused = true; clock.evAt = null; renderPlay(); feed('이어 하기 — ▶ 버튼을 누르면 시간이 다시 흐릅니다.'); };
}

// ---------- 2. 비서실장 인선 ----------
function renderAdvisors(opts) {
  const cands = E.makeCandidates(opts.seed);
  let pickIdx = null;
  app.innerHTML = `
  <section class="hero fade"><span class="badge">취임 전 · 비서실장 인선</span>
    <h1 style="font-size:30px">누구와 함께하시겠어요?</h1>
    <p>비서실장은 안건마다 의견을 냅니다. 성향이 다르고, 각자 작은 강점이 있습니다.</p></section>
  ${cands.map((c, i) => {
    const T = ADVISOR_TYPES[c.type];
    return `<button class="choice adv fade" data-k="${i}" aria-pressed="false">
      <span class="ic">${T.icon}</span>
      <span><b>${esc(c.name)} <span class="muted">· ${c.age}세</span></b>
        <span class="tag">${T.label}</span> <span class="d">${esc(c.bio)}</span>
        <span class="pro">＋ ${T.strength}</span>
        <span class="con">－ ${T.trap}</span></span></button>`;
  }).join('')}
  <button class="btn" id="go" style="margin-top:14px" disabled>비서실장을 골라 주세요</button>`;
  app.querySelectorAll('.adv').forEach((b) => b.onclick = () => {
    pickIdx = +b.dataset.k;
    app.querySelectorAll('.adv').forEach((x) => x.setAttribute('aria-pressed', x === b));
    const g = document.getElementById('go'); g.disabled = false; g.textContent = '취임하기';
  });
  document.getElementById('go').onclick = () => {
    S = E.newGame({ ...opts, advisor: cands[pickIdx] });
    agendaNo = 0; clock.userPaused = false; clock.evAt = null;
    renderInaug();
  };
}

// ---------- 3. 취임: 조건 카드 공개 ----------
function renderInaug() {
  const ind = E.ind(S);
  const T = advisorType();
  const bc = E.boardCount(S);
  const yes = 9 - bc.H;
  const end = `${S.year + 3}.${String(S.mon - 1 || 12).padStart(2, '0')}`;
  const brief = {
    semi: '업황 사이클이 크다. 한 번의 증설 판단이 몇 년의 실적을 좌우한다.',
    auto: '전기차 전환기의 한가운데. 내연기관으로 번 돈으로 미래를 사야 한다.',
    retail: '이익률이 얇은 장사다. 온라인 공세에 오프라인 매장이 흔들린다.',
    it: '성장은 빠르지만 규제의 눈초리가 날카롭다. 개발자 몸값은 매년 오른다.',
    consumer: '브랜드가 생명이다. 원재료 가격과 여론 한 번에 실적이 출렁인다.',
  }[S.industry];
  // 이사회 의사록: 한 줄씩 기록된다
  const minutes = [
    ['일시', `${S.year}년 ${S.mon - 1 || 12}월 28일 오전 10시`],
    ['장소', `${S.company} 본사 대회의실`],
    ['출석', '이사 9명 중 9명 출석'],
    ['안건', '제1호 의안 — 대표이사 선임의 건'],
    ['의장', `"${S.name} ${S.origin === 'owner' ? '사내이사를' : S.origin === 'hired' ? '후보를' : '부사장을'} 대표이사로 선임하고자 합니다. ${ORIGINS[S.origin].name}이며, ${ind.name} 사업의 다음 3년을 맡기려 합니다."`],
    ['표결', `찬성 ${yes} · 반대 ${9 - yes}`],
    ['결과', '원안대로 가결'],
    ['임기', `${S.year}.${String(S.mon).padStart(2, '0')} ~ ${end} (3년)`],
  ];
  const rows = [
    ['시가총액', `${E.fmt(S.cap)} · ${E.rankLabel(S)}`, '—'],
    ['영업이익률', `${E.margin(S).toFixed(1)}%`, `${ind.margin3y[2]}%`],
    ['부채비율', `${E.debtRatio(S).toFixed(0)}%`, `${ind.debtRatio}%`],
    ['신용등급', `${RATINGS[S.rating].grade} (금리 ${E.rateOf(S).toFixed(1)}%)`, '—'],
    ['시장점유율', `${S.share.toFixed(1)}%`, '—'],
    ['이사회', `우호 ${bc.F} · 중립 ${bc.N} · 비우호 ${bc.H}`, '—'],
  ];
  app.innerHTML = `
  <div class="minutes fade"><div class="mhead"><span>이사회 의사록</span><span class="muted">제${S.year - 1980}기 제1차</span></div>
    <h2>${IND_ICON[S.industry]} ${esc(S.company)}</h2>
    <dl id="mlines"></dl>
    <div class="seal" id="seal">가결</div></div>
  <div class="card fade handover" id="handover" hidden>
    <div class="label">인수인계 보고서</div><p style="margin:6px 0 10px">${brief}</p>
    <table class="ho"><tr><th></th><th>우리 회사</th><th>업종 평균</th></tr>${rows.map(([k, v, a]) => `<tr><td>${k}</td><td class="num">${esc(v)}</td><td class="num muted">${a}</td></tr>`).join('')}</table>
    <p class="muted" style="margin:10px 0 0">${T.icon} 비서실장 ${esc(S.advisor.name)}(${T.label}) · 대표 ${S.age}세, 70세가 되면 은퇴</p>
  </div>
  <button class="btn" id="start" style="margin-top:14px" disabled>의사록 작성 중…</button>`;
  const dl = document.getElementById('mlines');
  minutes.forEach(([k, v], i) => setTimeout(() => { dl.insertAdjacentHTML('beforeend', `<div class="mline fade"><dt>${k}</dt><dd>${esc(v)}</dd></div>`); }, 200 + i * 260));
  const doneAt = 200 + minutes.length * 260;
  setTimeout(() => document.getElementById('seal')?.classList.add('on'), doneAt);
  setTimeout(() => { const h = document.getElementById('handover'); if (h) h.hidden = false; const b = document.getElementById('start'); if (b) { b.disabled = false; b.textContent = '경영 시작 ▶'; } }, doneAt + 500);
  document.getElementById('start').onclick = () => { renderPlay(); save(); feed(`${S.advisor.name} 비서실장: "잘 부탁드립니다, 대표님."`); showBriefing(); };
}

// ---------- 대시보드 ----------
function spark(caps) {
  if (caps.length < 2) return '';
  const w = 300, h = 40, mn = Math.min(...caps), mx = Math.max(...caps);
  const pts = caps.map((c, i) => `${(i / (caps.length - 1) * w).toFixed(1)},${(h - 4 - (c - mn) / ((mx - mn) || 1) * (h - 8)).toFixed(1)}`).join(' ');
  const col = caps[caps.length - 1] >= caps[0] ? 'var(--up)' : 'var(--down)';
  return `<svg class="spark" viewBox="0 0 ${w} ${h}" preserveAspectRatio="none"><polyline fill="none" stroke="${col}" stroke-width="2" points="${pts}"/></svg>`;
}
const gauge = (v, quart) => `<div class="gauge${quart ? ' q' : ''}">${quart ? '<span class="med"></span>' : ''}<i style="width:${Math.max(2, Math.min(100, v))}%"></i></div>`;
function quartPos(x, { q1, median, q3 }) {
  return x <= median ? 25 + (x - q1) / (median - q1) * 25 : 50 + (x - median) / (q3 - median) * 25;
}

const STANCE = { F: '우호', N: '중립', H: '비우호' };
// 게이지 수준: 숫자 대신 말로
const level = (v) => (v >= 80 ? ['매우 높음', 'l5'] : v >= 60 ? ['높음', 'l4'] : v >= 40 ? ['보통', 'l3'] : v >= 20 ? ['낮음', 'l2'] : ['매우 낮음', 'l1']);
function seatsHTML(seats, votes) {
  return `<div class="seats">${seats.map((d, i) => `<span class="seat ${d.stance}${d.kind === 'indep' ? ' indep' : ''}${votes ? ' pending' : ''}" data-i="${i}" title="${d.kind === 'indep' ? '독립이사' : '사내이사'} · ${STANCE[d.stance]}"></span>`).join('')}</div>`;
}
function dashHTML() {
  const chg = S.cap / S.termStartCap - 1;
  const m = E.margin(S), dr = E.debtRatio(S);
  const shareChg = S.lastShare != null ? S.share - S.lastShare : 0;
  const mind = [['주주 신뢰', 'shareholder'], ['이사회', 'board'], ['직원 사기', 'morale'], ['평판', 'reputation'], [S.origin === 'owner' ? '아버지 신임' : '회장 신임', 'chair']].filter(([, k]) => S.g[k] != null);
  const running = !!clock.timer;
  return `
  <div class="topbar">
  <div class="toolbar">
    <div class="speed">
      <button class="ctl" id="pp" aria-label="${running ? '일시정지' : '재생'}">${running ? '❚❚' : '▶'}</button>
      <button class="ctl ${clock.speed === 1 ? 'on' : ''}" data-sp="1">1배속</button>
      <button class="ctl ${clock.speed === 2 ? 'on' : ''}" data-sp="2">2배속</button>
    </div>
    <div class="row"><button class="ctl" id="hr">인사</button><button class="ctl" id="rank">순위</button>${S.term >= 2 ? '<button class="ctl" id="retire">은퇴</button>' : ''}<button class="ctl help" id="help" aria-label="도움말">?</button></div>
  </div>
  </div>
  <div class="card ticker">
    <div class="between"><span class="name">${esc(S.company)}</span><span class="pill">${S.term}기 · ${S.year}.${String(S.mon).padStart(2, '0')}</span></div>
    <div class="between" style="margin-top:6px"><span class="price money">${E.priceOf(S).toLocaleString('ko-KR')}원</span>
      <span class="${chg >= 0 ? 'up' : 'down'} num">${chg >= 0 ? '▲' : '▼'} ${(Math.abs(chg) * 100).toFixed(1)}% <span class="muted">임기 시작 대비</span></span></div>
    <div class="muted">시가총액 ${money(S.cap)} · <b class="num">${E.rankLabel(S)}</b> · ${esc(S.name)} 대표 ${S.age}세</div>
    ${forecastHTML()}
    ${S.contest ? (() => { const t = E.contestTally(S); return `<div class="distress">⚔️ 경영권 분쟁 중 · 예상 의결권 우리 ${t.our.toFixed(0)}% 대 상대 ${t.their.toFixed(0)}%</div>`; })() : ''}
    ${(S.distress || 0) > 0 ? `<div class="distress">⚠️ 재무 위기 ${Math.min(S.distress, E.DISTRESS.workout)}/${E.DISTRESS.workout} · ${E.distressSignals(S).join(' · ') || '회복 중'}<i style="width:${Math.min(100, S.distress / E.DISTRESS.workout * 100)}%"></i></div>` : ''}
    ${spark(S.caps)}
    <div class="month"><i id="mbar" style="width:${Math.min(100, clock.t / MONTH_MS[clock.speed] * 100)}%"></i></div>
  </div>
  <div class="card stats">
    <div class="stat"><div class="label">현금</div><div class="v">${money(S.fin.cash)}</div></div>
    <div class="stat"><div class="label">연 매출</div><div class="v">${money(E.annualRevenue(S))}</div></div>
    <div class="stat"><div class="label">영업이익률</div><div class="v">${pct(m)}</div>${gauge(quartPos(m, QUARTILES.opMargin), true)}<div class="muted">업종 ${INDUSTRIES[S.industry].margin3y[2]}%</div></div>
    <div class="stat"><div class="label">부채비율</div><div class="v">${pct(dr, 0)}</div>${gauge(quartPos(dr, QUARTILES.debtRatio), true)}<div class="muted">업종 ${E.ind(S).debtRatio}%</div></div>
    <div class="stat"><div class="label">신용등급</div><div class="v">${RATINGS[S.rating].grade}</div><div class="muted">금리 ${E.rateOf(S) == null ? '조달 불가' : E.rateOf(S).toFixed(1) + '%'}</div></div>
    <div class="stat"><div class="label">시장점유율</div><div class="v">${pct(S.share)}</div><div class="muted ${shareChg > 0 ? 'up' : shareChg < 0 ? 'down' : ''}">${shareChg ? (shareChg > 0 ? '▲' : '▼') + Math.abs(shareChg).toFixed(1) + '%p 분기' : '변동 없음'}</div></div>
  </div>
  ${schedHTML()}
  ${econHTML()}
  <div class="card mind">${mind.map(([k, key], i) => { const [t, c] = level(S.g[key]); return `<div class="g${i}"><div class="label between"><span>${k === '이사회' ? '이사회 분위기' : k}</span><span class="lv ${c}">${t}</span></div>${gauge(S.g[key])}</div>`; }).join('')}
    <div class="boardrow"><div class="label">이사회 9석 <span class="muted">우호 ${E.boardCount(S).F} · 중립 ${E.boardCount(S).N} · 비우호 ${E.boardCount(S).H}</span></div>${seatsHTML(S.board)}</div></div>`;
}
const FIT = { good: ['유리', 'up'], bad: ['불리', 'down'], flat: ['', ''] };
function econHTML() {
  const v = E.economyView(S);
  const fit = (f) => (FIT[f][0] ? `<span class="fit ${FIT[f][1]}">${FIT[f][0]}</span>` : '');
  const cur = S.stance || 0, can = E.canChangeStance(S);
  const sug = E.suggestStance(S), sugL = STANCES.find((x) => x.v === sug).label;
  const T = advisorType();
  return `<div class="card econ">
    <div class="label">경제 상황</div>
    <div class="egrid">
      <div><span class="muted">우리 업황</span><b>${v.market} ${v.marketUp ? '↗' : '↘'}</b>${fit(v.marketFit)}</div>
      <div><span class="muted">국가 경제</span><b>${v.econ}</b>${fit(v.econFit)}</div>
      <div><span class="muted">환율</span><b>${v.fx}</b>${fit(v.fxFit)}</div>
      <div><span class="muted">소비심리</span><b>${v.cons}</b>${fit(v.consFit)}</div>
    </div>
    ${(() => { const mv = E.marketView(S); return `<div class="mkt ${mv.label === '급락장' || mv.label === '하락장' ? 'dn' : mv.label === '상승장' || mv.label === '활황장' ? 'upm' : ''}"><span>증시</span><b>${mv.label}</b><span class="num">${mv.chg3 >= 0 ? '+' : ''}${mv.chg3.toFixed(1)}% <span class="muted">최근 3개월</span></span></div>`; })()}
    <div class="muted enote">기준금리 ${v.rate.toFixed(2)}% · ${esc(v.note)}</div>
    <div class="label" style="margin-top:14px">경영 기조</div>
    <div class="stance">${STANCES.map((x) => `<button class="${x.v === cur ? 'on' : ''}${x.v === sug ? ' sug' : ''}" data-st="${x.v}" ${!can && x.v !== cur ? 'disabled' : ''}>${x.short}</button>`).join('')}</div>
    <div class="muted enote">${!can ? `기조를 바꾼 지 얼마 안 됐습니다. ${STANCE_COOLDOWN - (S.month - S.stanceSince)}개월 뒤 다시 바꿀 수 있습니다.` : T ? `${T.icon} ${esc(S.advisor.name)}: "지금은 ${sug === cur ? `지금 기조가 맞습니다` : `<b>${sugL}</b>으로 가시는 게 좋겠습니다`}."` : ''}</div>
  </div>`;
}
const STANCE_DESC = {
  '-2': ['이익률이 크게 오르고 현금이 쌓입니다', '신용등급 심사에 유리합니다', '점유율이 꾸준히 줄고, 호황엔 기회를 크게 놓칩니다'],
  '-1': ['이익률이 조금 오릅니다', '신용등급 심사에 유리합니다', '점유율이 서서히 줄어듭니다'],
  '0': ['특별한 보너스도 손실도 없습니다'],
  '1': ['점유율이 늘고, 호황이면 더 많이 가져옵니다', '설비 투자로 현금이 매달 나갑니다', '이익률이 낮아지고, 불황이면 손실이 커집니다', '주가가 더 크게 출렁입니다'],
  '2': ['점유율이 빠르게 늘고, 굵직한 결정 사건이 자주 옵니다', '설비 투자로 현금이 많이 나갑니다', '이익률이 크게 낮아지고, 불황이면 크게 다칩니다', '신용등급 심사에 불리합니다'],
};
function showStance(v) {
  pause();
  const x = STANCES.find((y) => y.v === v), jump = Math.abs(v - (S.stance || 0));
  stage(`<div class="card agenda fade"><div class="head"><div class="no">경영 기조 변경</div><h2>${x.label}</h2></div>
    <ul class="deltas">${STANCE_DESC[String(v)].map((t) => `<li><span>${t}</span></li>`).join('')}</ul>
    ${jump >= 2 ? '<p class="warn">⚠️ 한 번에 크게 바꾸면 시장이 불안해해 주주 신뢰가 떨어집니다.</p>' : ''}
    <p class="muted">바꾸면 ${STANCE_COOLDOWN}개월 동안 다시 바꿀 수 없습니다.</p>
    <div class="row"><button class="btn ghost" id="back">그대로 간다</button><button class="btn" id="ok">바꾼다</button></div></div>`);
  document.getElementById('back').onclick = resume;
  document.getElementById('ok').onclick = () => {
    const ds = E.setStance(S, v); refreshDash(); save(); feed(`경영 기조: ${x.label}`);
    stage(`<div class="card agenda fade"><div class="head"><div class="no">발표</div><h2>경영 기조 '${x.label}'</h2></div>
      <p style="margin:0">${v > 0 ? '"성장에 속도를 내겠습니다."' : v < 0 ? '"내실을 다지겠습니다."' : '"균형 있게 가겠습니다."'}</p>
      <div class="result">${deltasHTML(ds || [])}</div>${cont('계속 ▶')}</div>`);
    document.getElementById('cont').onclick = resume;
  };
}
const pvHTML = (pv) => (pv.lines.length ? pv.lines.map((l) => `<span class="seg">${esc(l)}</span>`).join(' · ') : esc(pv.text));
function showPolicies() {
  pause();
  const left = E.policiesLeft(S);
  stage(`<div class="card fade"><div class="between"><h2 style="margin:0">경영활동</h2><span class="pill2${left ? '' : ' off'}">올해 ${left}번 남음</span></div>
    <p class="muted" style="margin:6px 0 4px">대표이사만 쓸 수 있는 큰 정책입니다. 1년에 ${E.POLICY_PER_YEAR}번(분기에 한 번꼴)까지, 같은 정책은 1년에 한 번입니다.</p>
    ${(() => { const r = left ? E.policyRecommend(S) : null; return (r ? adviceBox(r.why) : '') + E.policyOptions(S).sort((a, b) => (r && b.id === r.id) - (r && a.id === r.id)).map((o) => `<button class="opt pol" data-p="${o.id}" ${o.off ? 'disabled' : ''}><span class="ic">${o.icon}</span><span>${r && r.id === o.id ? '<span class="rec">비서실장 추천</span> ' : ''}<b>${o.title}</b>${o.big ? ' <span class="need">이사회 결의</span>' : ''}<span class="muted">${esc(o.off || o.desc)}</span>${o.off ? '' : (() => { const pv = E.policyPreview(S, o.id); return `<span class="pv${pv.short ? ' short' : ''}">💰 ${pvHTML(pv)}${pv.short ? ' · <span class="seg">현금 부족</span>' : ''}</span>`; })()}</span></button>`).join(''); })()}
    <button class="btn ghost" id="back" style="margin-top:12px">닫기</button></div>`);
  document.getElementById('back').onclick = resume;
  document.querySelectorAll('#stage [data-p]').forEach((b) => b.onclick = () => renderAgenda(E.policyEvent(S, b.dataset.p), true));
}
const HELP = [
  ['🎯 목표', '상장 대기업 대표이사로 3년 임기를 보내고, 3년마다 열리는 연임 주총에서 과반 찬성을 받아 연임하세요. 주가가 핵심입니다. 임기 중 주가를 10~15% 이상 올려 두면 안정권이고, 연임할수록 주주 눈높이가 올라갑니다. 70세가 되면 은퇴합니다.'],
  ['⏱️ 한 달 흐름', '한 달 막대가 차는 동안 결재 안건이 무작위로 뜹니다. 막대가 다 차도 저절로 넘어가지 않습니다. 이번 달 일정 2칸을 다 쓰거나 위쪽 \'다음 달 ▶\'을 눌러야 다음 달로 갑니다. ❚❚로 멈추고, 1·2배속을 고를 수 있습니다.'],
  ['📋 결재와 이사회', '안건마다 선택지를 고릅니다. \'이사회 결의\' 표시가 있으면 이사 9명이 표결합니다. 부결되면 협상 카드(설득·조건부 승인·대주주 지원·다음 달 재상정)를 쓸 수 있습니다. 비서실장 추천은 참고만 하세요. 성향마다 함정이 있습니다.'],
  ['🗓️ 이번 달 일정', '매달 2칸입니다. 현장 방문, 애널리스트 간담회, 이사 면담, 정부부처 미팅 같은 일상 업무입니다. 같은 일정을 반복하면 효과가 줄어듭니다.'],
  ['🏛️ 경영활동', '부채 상환, 신사업, M&A, 구조조정 같은 대표이사의 큰 정책입니다. 1년에 4번, 같은 정책은 1년에 한 번입니다. 시행 전에 예상 자금 흐름(현금·부채비율)을 보여줍니다.'],
  ['🌐 경제 상황과 경영 기조', '업황, 국가 경제, 환율, 소비심리는 6~18개월 국면으로 움직입니다. 우리 업종에 유리한지 불리한지 표시됩니다. 경영 기조(매우 보수~매우 공격)를 국면에 맞추면 유리합니다. 바꾸면 3개월은 다시 못 바꿉니다.'],
  ['📈 주가와 증시', '주가는 실적, 주주 신뢰, 평판, 그리고 시장 전체 분위기를 탑니다. 1년에 한 번꼴로 증시 급락이, 1년 반에 한 번꼴로 활황장이 옵니다. 분기마다 실적이 시장 기대를 넘으면 어닝 서프라이즈로 주가가 뜁니다.'],
  ['💳 돈과 신용등급', '현금이 모자라면 은행·회사채·CP로 빌립니다. 신용등급이 낮을수록 이자가 비싸집니다. 부채 과다, 이자도 못 버는 적자, 현금 고갈이 이어지면 재무 위기 단계가 쌓이고, 끝까지 가면 워크아웃(부도)입니다.'],
  ['🧾 회계와 감사', '회계 꼼수를 쓰면 당장 숫자는 좋아지지만, 숨은 회계 리스크가 쌓입니다. 12월 외부감사에서 걸리면 재무제표가 수정되고 감사의견이 나빠집니다.'],
  ['⏳ 후속 사건', '몇 달 뒤 결과가 나오는 결정이 많습니다. 결과가 나쁘거나 기대만큼 안 되면 대응을 고를 수 있습니다: 돈을 들여 수습, 공개 사과, 책임자 문책, 버티기, 또는 빠르게 정리하거나 한 번 더 밀어붙이기.'],
  ['🏛️ 회장과 등장인물', '외부 영입·사원 출신은 대주주 회장의, 오너 일가는 아버지 회장의 신임이 중요합니다. 회장 신임은 연임 표에 직접 영향을 주고, 바닥이면 회장이 해임을 시도합니다. 라이벌 CEO, 경제지 기자, 노조위원장, 행동주의 펀드 대표도 판마다 이름을 갖고 등장합니다.'],
  ['🦈 경영권 분쟁', '주가가 싸 보이면 적대적 M&A가, 주주환원을 계속 안 하면 소액주주 연대가, 오너 일가라면 형제의 난이 올 수 있습니다. 공시 → 의결권 확보전 → 임시주총 표대결 순서로 진행되고, 50%를 넘기면 경영권을 지키며 평판이 오릅니다. 지면 해임됩니다.'],
  ['⚖️ 사법 리스크', '꼼수, 덮기, 이해충돌, 그리고 큰 사고(산재·해킹 등)는 경찰 수사, 국회 청문회, 구속영장 심사로 이어질 수 있습니다. 구속되면 \'수감된 CEO\' 엔딩입니다. 준법경영 강화로 리스크를 줄일 수 있습니다.'],
];
function showHelp(after) {
  pause();
  try { localStorage.setItem('ceo3-help-seen', '1'); } catch (_) {}
  stage(`<div class="card fade helpcard"><div class="between"><h2 style="margin:0">게임 방법</h2><span class="muted">궁금한 항목을 눌러 보세요</span></div>
    ${HELP.map(([t, d], i) => `<details ${i === 0 ? 'open' : ''}><summary>${t}</summary><p>${esc(d)}</p></details>`).join('')}
    <button class="btn" id="hclose" style="margin-top:12px">${after ? '경영 시작 ▶' : '닫기'}</button></div>`);
  document.getElementById('hclose').onclick = after || resume;
}
function showBriefing() {
  pause();
  const b = E.briefing(S), T = advisorType();
  stage(`<div class="card agenda fade brief"><div class="head"><div class="no">취임 첫날 보고</div><h2>${esc(S.company)} 현황 브리핑</h2></div>
    <ul class="blines">${b.lines.map((l) => `<li><span class="ic">${l.icon}</span><span>${esc(l.text)}</span></li>`).join('')}</ul>
    ${T ? adviceBox(b.warn) : ''}${cont('경영 시작 ▶')}</div>`);
  const go = () => { clock.busy = false; stage(''); clock.userPaused = false; startClock(); };
  let seen = false; try { seen = !!localStorage.getItem('ceo3-help-seen'); } catch (_) {}
  document.getElementById('cont').onclick = seen ? go : () => showHelp(go); // 처음이면 게임 방법을 한 번 보여준다
}
function showFollowup(p) {
  const opts = E.followupOptions(S, p);
  stage(`<div class="card agenda fade ${p.mode === 'fail' ? '' : 'flash bad'}"><div class="head"><div class="no">⏳ ${p.after ? `${p.after}개월 전 결정의 후속` : '후속 사건'}${p.from ? ` · ${esc(p.from)}` : ''}</div><h2>${p.tier ? `결과: ${esc(p.tier)}` : p.mode === 'fail' ? '기대만큼 되지 않았습니다' : '후속 사건 발생'}</h2></div>
    <p style="margin:0">${esc(p.text)}</p><p class="muted" style="margin:8px 0 0">어떻게 대응하시겠습니까?</p>
    ${opts.map((o) => `<button class="opt" data-f="${o.k}"><b>${esc(o.label)}</b>${o.desc ? `<span class="muted optsub">${esc(o.desc)}</span>` : ''}</button>`).join('')}<div id="res"></div></div>`);
  document.querySelectorAll('#stage [data-f]').forEach((b) => b.onclick = () => {
    document.querySelectorAll('#stage [data-f]').forEach((x) => { x.disabled = true; if (x !== b) x.style.opacity = .4; });
    b.classList.add('chosen');
    const r = E.followupChoose(S, p, b.dataset.f); refreshDash(); save(); feed(`[후속 대응] ${r.text}`);
    document.getElementById('res').innerHTML = `<div class="result fade"><b>${esc(r.text)}</b>${deltasHTML(r.deltas)}</div>${cont()}`;
    document.getElementById('cont').onclick = nextPending;
  });
}
function tallyHTML(t) {
  if (!t) return '';
  return `<div class="tallybar"><div class="between"><span>우리 편 <b class="num">${t.our.toFixed(0)}%</b></span><span>상대 <b class="num">${t.their.toFixed(0)}%</b></span></div>
    <div class="tb"><i style="width:${t.our}%"></i></div><div class="muted" style="font-size:12px">50%를 넘겨야 경영권을 지킵니다</div></div>`;
}
function showContest(p) {
  const c = E.contestCard(S, p.stage);
  stage(`<div class="card agenda fade legal"><div class="head"><div class="no">경영권 분쟁</div><h2>${esc(c.title)}</h2></div>
    <p style="margin:0">${esc(c.text)}</p>${p.stage !== 'notice' ? tallyHTML(E.contestTally(S)) : ''}
    ${c.choices.map((x, i) => `<button class="opt" data-c="${i}">${esc(x.label)}</button>`).join('')}<div id="res"></div></div>`);
  document.querySelectorAll('#stage [data-c]').forEach((b) => b.onclick = () => {
    document.querySelectorAll('#stage [data-c]').forEach((x) => { x.disabled = true; if (x !== b) x.style.opacity = .4; });
    b.classList.add('chosen');
    const r = E.contestChoose(S, p.stage, +b.dataset.c); refreshDash(); save(); feed(`[경영권 분쟁] ${r.text}`);
    document.getElementById('res').innerHTML = `<div class="result fade"><b class="${r.won === true ? 'up' : r.won === false ? 'down' : ''}">${esc(r.text)}</b>${r.tally ? tallyHTML(r.tally) : ''}${deltasHTML(r.deltas)}${r.next ? '<p class="muted" style="margin:8px 0 0">⏳ 두 달 뒤 다음 단계가 이어집니다.</p>' : ''}</div>${cont(r.ended ? '엔딩 보기' : '계속')}`;
    document.getElementById('cont').onclick = () => (r.ended ? (save(), renderEnd()) : nextPending());
  });
}
function showChapter(p) {
  const c = E.chapterCard(S, p), T = advisorType();
  stage(`<div class="card agenda fade chapter"><div class="head"><div class="no">새 챕터</div><h2>${esc(c.title)}</h2></div>
    <p style="margin:0">${esc(c.text)}</p><p class="muted" style="margin:10px 0 0">${esc(c.chair)}</p>
    ${T ? adviceBox(E.suggestStance(S) > 0 ? '국면이 괜찮습니다. 올해는 공격적으로 가 보시죠.' : E.suggestStance(S) < 0 ? '바람이 차갑습니다. 올해는 내실을 다지시죠.' : '흐름을 지켜보며 균형 있게 가시죠.') : ''}${cont()}</div>`);
  document.getElementById('cont').onclick = nextPending;
}
function showFlash(n) {
  const tag = { good: ['📈 호재', 'good'], bad: ['⚠️ 악재', 'bad'], legal: ['⚖️ 사법 리스크', 'legalf'], milestone: ['🏆 경영 성과', 'mile'] }[n.tone];
  feed(`[${tag[0].slice(3)}] ${n.title}`);
  stage(`<div class="card agenda fade flash ${tag[1]}"><div class="head"><div class="no">${tag[0]}</div><h2>${esc(n.title)}</h2></div>
    <p style="margin:0">${esc(n.text)}</p><div class="result">${deltasHTML(n.deltas)}</div>${cont()}</div>`);
  document.getElementById('cont').onclick = nextPending;
}
function showCrash(n) {
  feed(`[증시] ${n.title}`); toast(n.title);
  stage(`<div class="card agenda fade ${n.up ? 'flash good' : 'shock'}"><div class="head"><div class="no">${n.up ? '증시 활황' : '증시 급락'}</div><h2>${n.up ? '📈' : '📉'} ${esc(n.title)}</h2></div>
    <p style="margin:0">${esc(n.text)}</p><p class="muted" style="margin:10px 0 0">${n.up ? '실적과 상관없이 주가가 함께 오릅니다. 다만 주주들은 시장만큼 오른 것인지도 봅니다.' : '실적과 상관없이 주가가 함께 빠집니다. 연임 주총에서 주주들은 시장보다 잘 버텼는지도 일부 봅니다.'}</p>${cont()}</div>`);
  document.getElementById('cont').onclick = nextPending;
}
function showLegal(p) {
  const c = E.legalCard(S, p.stage);
  const head = `<div class="card agenda fade legal"><div class="head"><div class="no">⚖️ 법률 리스크</div><h2>${esc(c.title)}</h2></div>
    ${c.charge ? `<div class="charge">${esc(c.charge)}</div>` : ''}
    <blockquote><span class="who">${esc(c.who)}</span> "${esc(c.text)}"</blockquote>`;
  if (c.hearing) return showHearing(c, head, 0);
  stage(`${head}${c.scold ? `<div class="scold">의원: ${esc(c.scold)}</div>` : ''}
    ${c.choices.map((x, i) => `<button class="opt" data-l="${i}">${esc(x.label)}</button>`).join('')}<div id="res"></div></div>`);
  document.querySelectorAll('#stage [data-l]').forEach((b) => b.onclick = () => {
    document.querySelectorAll('#stage [data-l]').forEach((x) => { x.disabled = true; if (x !== b) x.style.opacity = .4; });
    b.classList.add('chosen');
    const r = E.legalChoose(S, p.stage, +b.dataset.l);
    refreshDash(); save(); feed(`[수사] ${c.title}`);
    document.getElementById('res').innerHTML = `<div class="result fade"><b>${esc(r.text)}</b>${deltasHTML(r.deltas)}${r.next && !r.ended ? `<p class="muted" style="margin:8px 0 0">⏳ 몇 달 뒤 다음 단계가 이어집니다.</p>` : ''}</div>${cont(r.ended ? '엔딩 보기' : '계속')}`;
    document.getElementById('cont').onclick = () => (r.ended ? (save(), renderEnd()) : nextPending());
  });
}
// 청문회: 의원 질문 3개에 차례로 답한다
function showHearing(c, head, qi, log = '') {
  const Q = c.hearing, names = ['정무위원회 김 의원', '정무위원회 박 의원', '위원장'];
  stage(`${head}${log}<div class="scold">${names[qi]}: ${esc(Q.questions[qi])}</div>
    ${Q.answers.map((a) => `<button class="opt" data-h="${a.k}"><b>${a.label}</b><span class="muted optsub">${esc(a.hint)}</span></button>`).join('')}<div id="res"></div></div>`);
  document.querySelectorAll('#stage [data-h]').forEach((b) => b.onclick = () => {
    document.querySelectorAll('#stage [data-h]').forEach((x) => { x.disabled = true; if (x !== b) x.style.opacity = .4; });
    b.classList.add('chosen');
    const r = E.hearingAnswer(S, qi, b.dataset.h);
    refreshDash(); save();
    const line = `<div class="qa"><span class="muted">${names[qi]}</span> ${esc(Q.questions[qi])}<br><b>답변: ${esc(Q.answers.find((a) => a.k === b.dataset.h).label)}</b> — ${esc(r.text)}</div>`;
    if (qi < 2) {
      document.getElementById('res').innerHTML = `<div class="result fade"><b>${esc(r.text)}</b>${deltasHTML(r.deltas)}</div>${cont('다음 질문')}`;
      document.getElementById('cont').onclick = () => showHearing(c, head, qi + 1, log + line);
    } else {
      feed(`[청문회] ${r.end}`);
      document.getElementById('res').innerHTML = `<div class="result fade"><b>${esc(r.text)}</b><p style="margin:8px 0 0"><b>${esc(r.end)}</b></p>${deltasHTML(r.deltas)}</div>${cont()}`;
      document.getElementById('cont').onclick = nextPending;
    }
  });
}
function forecastHTML() {
  const f = E.voteForecast(S), pct = Math.round(f.p * 100);
  const cls = pct >= 65 ? 'hi' : pct >= 40 ? 'mid' : 'lo';
  const prev = S._lastP ?? pct; S._lastP = pct;
  const arrow = pct > prev ? '<span class="up">▲</span>' : pct < prev ? '<span class="down">▼</span>' : '';
  const why = [`시장 대비 ${f.relChg >= 0 ? '+' : ''}${(f.relChg * 100).toFixed(0)}%`, `찬성 예상 ${f.yes.toFixed(0)}%`];
  if (f.drawdown >= 0.1) why.push(`고점 대비 -${(f.drawdown * 100).toFixed(0)}%`);
  if (f.harder) why.unshift(`${f.next}기 도전 · 주주 눈높이 상향`);
  if (f.audit) why.push('감사의견 감점');
  return `<div class="fc ${cls}"><div class="between"><span>연임 가능성 <span class="muted">· 주총까지 ${f.left}개월</span></span><b class="num">${pct}% ${arrow}</b></div>
    <div class="fcbar"><i style="width:${pct}%"></i></div><div class="muted fcwhy">${why.join(' · ')} · 과반(50%)이면 연임</div></div>`;
}
function schedHTML() {
  const left = S.slots ?? E.SLOTS;
  const pl = E.policiesLeft(S);
  return `<div class="card sched"><button class="policybtn" id="policy"><span>🏛️ <b>경영활동</b> <span class="muted">대표이사 특별 정책</span></span><span class="pill2${pl ? '' : ' off'}">올해 ${pl}번 남음</span></button><div class="between" style="margin-top:14px"><span class="label">이번 달 일정</span><span class="slots">${'<i class="on"></i>'.repeat(left)}${'<i></i>'.repeat(Math.max(0, E.SLOTS - left))}</span></div>
    <div class="schedgrid">${E.scheduleOptions(S).map((o) => `<button class="sch${o.invite ? ' inv' : ''}" data-sch="${o.key}" ${o.off ? 'disabled' : ''}>
      <span class="ic">${o.icon}</span><b>${o.title}</b><span class="muted">${o.off || (o.cost > 1 ? '2칸' : o.tired ? '효과 줄어듦' : o.invite ? '초청 도착!' : '1칸')}</span></button>`).join('')}</div></div>`;
}
function showSchedule(key, choice) {
  pause();
  const o = E.SCHEDULE.find((x) => x.key === key);
  if (o.ask && !choice) {
    stage(`<div class="card agenda fade"><div class="head"><div class="no">대표이사 일정</div><h2>${o.icon} ${o.title}</h2></div><p style="margin:0">${o.desc}</p>
      <div class="opts">${o.ask.map((a) => `<button class="opt" data-a="${a.k}"><b>${a.label}</b><span class="muted">${a.hint}</span></button>`).join('')}</div>
      <button class="btn ghost" id="back" style="margin-top:10px">취소</button></div>`);
    document.querySelectorAll('#stage [data-a]').forEach((b) => b.onclick = () => showSchedule(key, b.dataset.a));
    document.getElementById('back').onclick = resume;
    return;
  }
  const r = E.doSchedule(S, key, choice);
  refreshDash(); save();
  feed(`${r.icon} ${r.title}`);
  stage(`<div class="card agenda fade"><div class="head"><div class="no">일정 결과</div><h2>${r.icon} ${r.title}</h2></div>
    <p style="margin:0">${esc(r.text)}</p><div class="result">${deltasHTML(r.deltas)}</div>${cont('계속 ▶')}</div>`);
  document.getElementById('cont').onclick = resume;
}
function bindDash() {
  document.querySelectorAll('[data-sch]').forEach((b) => b.onclick = () => showSchedule(b.dataset.sch));
  const pb = document.getElementById('policy'); if (pb) pb.onclick = showPolicies;
  document.querySelectorAll('[data-st]').forEach((b) => b.onclick = () => { if (!b.classList.contains('on')) showStance(+b.dataset.st); });
  document.getElementById('pp').onclick = () => {
    if (clock.timer) { clock.userPaused = true; stopClock(); } else if (!clock.busy) { clock.userPaused = false; startClock(); }
    refreshDash();
  };
  document.querySelectorAll('[data-sp]').forEach((b) => b.onclick = () => {
    clock.speed = +b.dataset.sp;
    if (clock.timer) { stopClock(); startClock(); }
    refreshDash(); save();
  });
  document.getElementById('rank').onclick = showRanks;
  document.getElementById('help').onclick = () => showHelp();
  document.getElementById('hr').onclick = showHR;
  const r = document.getElementById('retire');
  if (r) r.onclick = () => {
    pause();
    stage(`<div class="card fade"><h2>정말 물러나시겠어요?</h2><p class="muted">지금까지의 기록으로 엔딩을 봅니다.</p>
      <div class="row"><button class="btn ghost" id="no">계속한다</button><button class="btn" id="yes">은퇴한다</button></div></div>`);
    document.getElementById('no').onclick = resume;
    document.getElementById('yes').onclick = () => { E.retire(S); renderEnd(); };
  };
}
function renderPlay() {
  app.innerHTML = `<div id="dash">${dashHTML()}</div><div id="feed" class="card feed"></div>
    <div id="nextbar" class="nextbar"></div>
    <div id="sheet" class="sheet" hidden><div class="backdrop"></div><div class="panel" id="stage" role="dialog" aria-modal="true"></div></div>`;
  bindDash(); refreshNext();
}
function refreshDash() { const d = document.getElementById('dash'); if (!d) return; d.innerHTML = dashHTML(); bindDash(); refreshNext(); }
function stage(html) {
  const sh = document.getElementById('sheet'), el = document.getElementById('stage');
  if (!sh) return;
  if (!html) { sh.classList.remove('open'); setTimeout(() => { if (!sh.classList.contains('open')) sh.hidden = true; }, 250); el.innerHTML = ''; return; }
  el.innerHTML = html;
  sh.hidden = false; el.scrollTop = 0;
  requestAnimationFrame(() => sh.classList.add('open'));
}
// 결재 결과: 무엇이 얼마나 바뀌었는지
function deltasHTML(ds, pending = []) {
  const rows = ds.map((d) => `<li class="${d.up ? 'up' : 'down'}"><span>${d.label}</span><b class="num">${d.up ? '▲' : '▼'} ${esc(d.v)}</b>${d.note ? `<em>${esc(d.note)}</em>` : ''}</li>`).join('');
  const later = pending.map((p) => `<li class="later"><span>⏳ 약 ${p.after}개월 뒤</span><b>${p.chance != null && p.chance < 1 ? '결과는 그때 가 봐야 압니다' : '결과가 나옵니다'}</b></li>`).join('');
  if (!rows && !later) return '<p class="muted" style="margin:8px 0 0">당장 눈에 띄는 변화는 없습니다.</p>';
  return `<ul class="deltas">${rows}${later}</ul>`;
}
function countUp(id, from, to) {
  const el = document.getElementById(id); if (!el) return;
  const t0 = performance.now(), dur = 900;
  const f = (t) => { const k = Math.min(1, (t - t0) / dur), e = 1 - Math.pow(1 - k, 3);
    el.textContent = Math.round(from + (to - from) * e).toLocaleString('ko-KR') + '원'; if (k < 1) requestAnimationFrame(f); };
  requestAnimationFrame(f);
}
function feed(text) {
  const f = document.getElementById('feed'); if (!f) return;
  const line = document.createElement('div');
  line.className = 'fl fade';
  line.innerHTML = `<span class="muted num">${S.year}.${String(S.mon).padStart(2, '0')}</span> ${esc(text)}`;
  f.prepend(line);
  while (f.children.length > 5) f.lastChild.remove();
}
function toast(text) {
  let t = document.getElementById('toast');
  if (!t) { t = document.createElement('div'); t.id = 'toast'; document.body.appendChild(t); }
  t.textContent = text; t.className = 'toast show';
  clearTimeout(t._h); t._h = setTimeout(() => (t.className = 'toast'), 2600);
}

// ---------- 시간 ----------
function startClock() {
  if (S.ended || clock.timer) return;
  if (!clock.evAt) planMonth(0);
  clock.timer = setInterval(frame, FRAME);
  refreshDash();
}
function stopClock() { clearInterval(clock.timer); clock.timer = null; }
function pause() { stopClock(); clock.busy = true; refreshDash(); }
function resume() {
  clock.busy = false;
  stage('');
  save();
  if (S.ended) return renderEnd();
  if ((S.slots ?? E.SLOTS) === 0 && !S.pending.length) return advance(); // 일정을 다 썼으면 다음 달로
  if (!clock.userPaused) startClock(); else refreshDash();
}
// 이번 달 결재가 뜰 시점을 정한다 (carry: 지난달에 못 뜬 결재)
function planMonth(carry) {
  const [p1, p2] = S.term === 1 ? EVENT_CHANCE.first : EVENT_CHANCE.later;
  let n = carry + (E.rand(S) < p1 ? 1 : 0) + (E.rand(S) < p2 ? 1 : 0);
  n = Math.min(n, 2);
  clock.evAt = Array.from({ length: n }, () => 0.12 + E.rand(S) * 0.78).sort((a, b) => a - b);
  clock.t = 0; clock.waiting = false;
  clock.ticks = [0.3, 0.55, 0.8]; // 달 중간에 주가가 출렁이는 시점
}
// 시간 흐름: 한 달 막대가 차는 동안 결재가 무작위로 뜬다. 막대가 다 차도 일정이 남아 있으면 기다린다.
function frame() {
  if (clock.busy) return;
  const len = MONTH_MS[clock.speed];
  clock.t = Math.min(len, clock.t + FRAME);
  const bar = document.getElementById('mbar'); if (bar) bar.style.width = (clock.t / len * 100) + '%';
  if (clock.ticks?.length && clock.t >= clock.ticks[0] * len) {
    clock.ticks.shift();
    const mv = E.tick(S); refreshDash();
    const pr = document.querySelector('.price'); if (pr) { pr.classList.remove('tup', 'tdn'); void pr.offsetWidth; pr.classList.add(mv >= 0 ? 'tup' : 'tdn'); }
    if (Math.abs(mv) >= 0.05) { const t = `${S.company} 주가 하루 만에 ${mv > 0 ? '+' : ''}${(mv * 100).toFixed(1)}%`; toast(t); feed(t); }
  }
  if (clock.evAt.length && clock.t >= clock.evAt[0] * len) { clock.evAt.shift(); pause(); return showEvent(); }
  if (clock.t >= len && !clock.waiting) { clock.waiting = true; refreshNext(); }
}
// 다음 달로 (일정 2칸을 다 쓰거나, '다음 달' 버튼)
function advance() {
  const carry = clock.evAt ? clock.evAt.length : 0;
  stopClock(); clock.busy = false;
  if (S.mon % 3 === 0) S.lastShare = S.share;
  E.stepMonth(S);
  planMonth(carry);
  refreshDash();
  if (S.ended) { save(); return renderEnd(); }
  const news = S.pending.filter((p) => p.type === 'news' && !p.crash);
  S.pending = S.pending.filter((p) => !(p.type === 'news' && !p.crash));
  news.forEach((n) => { feed(n.text); toast(n.text); });
  if (!news.length && !clock.evAt.length) feed(quietLine());
  save();
  if (S.pending.length) { pause(); return nextPending(); }
  if (!clock.userPaused) startClock();
}
function quietLine() {
  const lines = ['특별한 안건 없이 한 달이 지났다.', '각 사업부가 계획대로 움직였다.', '조용한 한 달이었다.', '실적 점검 회의가 무난히 끝났다.'];
  return lines[(S.month * 7) % lines.length];
}
function nextHTML() {
  const left = S.slots ?? E.SLOTS;
  const chg = S.cap / S.termStartCap - 1, f = E.voteForecast(S);
  const msg = clock.waiting ? '이번 달 마무리' : `${S.year}.${String(S.mon).padStart(2, '0')} 진행 중`;
  return `<div class="nbinfo"><span class="nbmsg">${msg} · 일정 <span class="dots">${'<i class="on"></i>'.repeat(left)}${'<i></i>'.repeat(Math.max(0, E.SLOTS - left))}</span></span>
    <span class="nbstats"><span class="seg ${chg >= 0 ? 'up' : 'down'}">주가 ${chg >= 0 ? '+' : ''}${(chg * 100).toFixed(0)}%</span> · <span class="seg">현금 ${E.fmt(S.fin.cash)}</span> · <span class="seg">부채 ${E.debtRatio(S).toFixed(0)}%</span> · <span class="seg">연임 ${Math.round(f.p * 100)}%</span></span></div>
    <button class="btn sm${clock.waiting ? ' pulse' : ''}" id="nextm">다음 달 ▶</button>`;
}
function refreshNext() {
  const n = document.getElementById('nextbar'); if (!n) return;
  n.innerHTML = nextHTML();
  document.getElementById('nextm').onclick = () => { if (!clock.busy) advance(); };
}
function nextPending() {
  if (S.ended) { save(); return renderEnd(); }
  const p = S.pending.shift();
  if (!p) return resume();
  ({ news: (n) => (n.crash ? showCrash(n) : (feed(n.text), nextPending())), legal: showLegal, flash: showFlash, chapter: showChapter, followup: showFollowup, contest: showContest, agm: showAgm, ouster: showOuster, outcome: showOutcome, quarter: showQuarter, return: showReturn, yearEnd: showYearEnd, funding: showFunding, vote: showVote })[p.type](p);
}
const cont = (label = '계속') => `<button class="btn" id="cont" style="margin-top:14px">${label}</button>`;
const bindCont = (fn = nextPending) => { document.getElementById('cont').onclick = () => { refreshDash(); fn(); }; };

function adviceBox(text) {
  const T = advisorType();
  return `<div class="advice"><div class="who2">${T.icon} 비서실장 ${esc(S.advisor.name)} <span class="tag">${T.label}</span></div><p>${esc(text)}</p></div>`;
}

function showQuarter({ q, review }) {
  const sp = q.surprise;
  const big = sp >= 10 ? ['🎉 어닝 서프라이즈', 'up', '실적이 시장 기대를 크게 넘었습니다. 매수세가 몰립니다.']
    : sp <= -10 ? ['😱 어닝 쇼크', 'down', '실적이 기대에 한참 못 미쳤습니다. 매도 물량이 쏟아집니다.']
    : sp > 3 ? ['기대치 상회', 'up', '시장이 무난하게 받아들입니다.'] : sp < -3 ? ['기대치 하회', 'down', '시장이 실망한 기색입니다.'] : ['기대치 부합', '', '예상한 만큼 나왔습니다.'];
  const dp = (q.priceAfter / q.priceBefore - 1) * 100;
  stage(`<div class="card agenda fade ${Math.abs(sp) >= 10 ? 'drama ' + big[1] : ''}"><div class="head"><div class="no">분기보고서 공시</div><h2>${q.year}년 ${q.quarter}분기 실적</h2></div>
    <div class="paper">한빛경제 · ${S.year}.${String(S.mon).padStart(2, '0')} · 1면</div>
    <div class="headline ${big[1]}">${big[0]}</div>
    <div class="between" style="margin-top:10px"><span>영업이익</span><b>${money(q.op)}</b></div>
    ${q.oneOff < 0 ? `<div class="between"><span class="muted">일회성 비용 제외</span><span class="muted">${money(q.op - q.oneOff)} (일회성 ${E.fmt(-q.oneOff)})</span></div>` : ''}
    <div class="between"><span class="muted">시장 기대치</span><span class="muted">${money(q.expect)}</span></div>
    <div class="between"><span class="muted">기대 대비</span><b class="num ${sp >= 0 ? 'up' : 'down'}">${sp >= 0 ? '+' : ''}${sp.toFixed(1)}%</b></div>
    <div class="between"><span class="muted">매출</span><span class="muted">${money(q.rev)}</span></div>
    <div class="pricebox ${dp >= 0 ? 'up' : 'down'}"><span class="label">주가</span><b class="money" id="qp">${q.priceBefore.toLocaleString('ko-KR')}원</b><span class="num">${Math.abs(dp) < 0.05 ? '변동 없음' : (dp >= 0 ? '▲ ' : '▼ ') + Math.abs(dp).toFixed(1) + '%'}</span></div>
    <p class="muted" style="margin:8px 0 0">${big[2]}</p>
    ${review ? '<p class="result">감사인 검토 의견: "일부 회계 처리에 대해 추가 확인이 필요합니다." 연말 감사가 깐깐해질 것 같다.</p>' : ''}
    ${cont()}</div>`);
  setTimeout(() => countUp('qp', q.priceBefore, q.priceAfter), 250);
  feed(`${q.quarter}분기 영업이익 ${E.fmt(q.op)} — ${big[0].replace(/^\S+ /, '')}, 주가 ${dp >= 0 ? '+' : ''}${dp.toFixed(1)}%`);
  bindCont();
}

function showAgm(p) {
  const kind = (c) => (c.kind === 'indep' ? (c.auditSeat ? '독립이사 (감사위원 분리선출)' : '독립이사') : '사내이사');
  stage(`<div class="card agenda fade"><div class="head"><div class="no">${p.year}년 정기주주총회</div><h2>이사 ${p.changes.length}명 선임</h2></div>
    <ul class="deltas">${p.changes.map((c) => `<li class="${c.after === 'F' ? 'up' : c.after === 'H' ? 'down' : ''}"><span>${kind(c)}</span><b>${c.before === c.after ? STANCE[c.after] + ' 재선임' : STANCE[c.before] + ' → ' + STANCE[c.after]}</b></li>`).join('')}</ul>
    <div class="label" style="margin-top:12px">새 이사회 — 우호 ${p.count.F} · 중립 ${p.count.N} · 비우호 ${p.count.H}</div>${seatsHTML(S.board)}
    <p class="muted law">이사 임기 3년, 매년 일부 교체. 대규모 상장사는 집중투표를 배제할 수 없고, 감사위원 분리선출 자리는 대주주 의결권이 3%로 제한됩니다.</p>
    ${cont()}</div>`);
  feed(`정기주총 — 이사회 우호 ${p.count.F} · 중립 ${p.count.N} · 비우호 ${p.count.H}`);
  bindCont();
}
function showOuster() {
  const v = E.ousterVote(S);
  stage(`<div class="card agenda fade shock"><div class="head"><div class="no">긴급 이사회</div><h2>대표이사 해임안 상정</h2></div>
    <p style="margin:0">비우호 이사가 과반을 차지했습니다. 이사회가 대표이사 해임안을 표결에 부칩니다.</p>
    <div class="result vote" id="res">${seatsHTML(S.board, true)}<div class="tally num" id="tally">표결 중…</div></div><div id="after"></div></div>`);
  animateVotes(v.votes, () => {
    document.getElementById('tally').innerHTML = `해임 찬성 ${v.yes} · 반대 ${9 - v.yes} — <b class="${v.pass ? 'down' : 'up'}">${v.pass ? '해임 가결' : '부결, 자리를 지켰다'}</b>`;
    document.getElementById('after').innerHTML = cont(v.pass ? '엔딩 보기' : '계속');
    document.getElementById('cont').onclick = () => {
      if (v.pass) { E.endGame(S, 'fired'); save(); return renderEnd(); }
      S.g.board = Math.max(0, S.g.board - 8); refreshDash(); nextPending();
    };
  });
}
function showOutcome(p) {
  stage(`<div class="card agenda fade ${p.fail ? 'shock' : ''}"><div class="head"><div class="no">${p.after}개월 전 결재의 결과</div><h2>${esc(p.from || '지난 결정')}${p.tier ? ` · ${esc(p.tier)}` : ''}</h2></div>
    <p style="margin:0"><b>${esc(p.text)}</b></p>
    <div class="result">${deltasHTML(p.deltas)}</div>${cont()}</div>`);
  feed(p.text);
  bindCont();
}

function showReturn() {
  const opts = E.returnOptions(S);
  const rec = E.routinePick(S, 'return');
  const why = { buyback: '자사주 소각이 주가에 가장 직접적입니다.', div: '꾸준한 배당이 신뢰를 지키는 길입니다.', none: '지금은 현장에 돈을 쓸 때입니다.' }[rec] || '';
  agendaNo++;
  stage(`<div class="card agenda fade"><div class="head"><div class="no">이사회 안건 제${agendaNo}호 · 정기</div><h2>주주환원 방침</h2></div>
    <blockquote><span class="who">CFO</span> "이번 분기 주주환원 방침을 정해 주십시오. 현금 ${E.fmt(S.fin.cash)}입니다."</blockquote>
    ${rec ? adviceBox(why) : ''}
    ${opts.map((o) => `<button class="opt" data-k="${o.k}" ${o.k !== 'none' && !o.amt ? 'disabled' : ''}>${o.k === rec ? '<span class="rec">비서실장 추천</span>' : ''}${o.label}<span class="muted optsub">${esc(o.note)}</span></button>`).join('')}<div class="stamp">결재</div></div>`);
  document.querySelectorAll('.opt').forEach((b) => b.onclick = () => {
    E.shareholderReturn(S, b.dataset.k);
    stampThen(b, nextPending);
  });
}

function fsTable(fs, prev) {
  const chg = (a, b) => {
    if (b == null) return '<td class="r muted">-</td>';
    const d = a - b;
    if (Math.abs(d) < 0.005) return '<td class="r muted">변동 없음</td>';
    return `<td class="r ${d > 0 ? 'up' : 'down'}">${d > 0 ? '▲' : '▼'} ${E.fmt(Math.abs(d))}</td>`;
  };
  const row = (k, a, b, t) => `<tr class="${t ? 't' : ''}"><td>${k}</td><td class="r">${E.fmt(a)}</td>${chg(a, b)}</tr>`;
  const p = prev || { bs: {}, is: {} };
  const isPrev = prev && !prev.opening ? prev.is : {};
  const yl = (f) => f.year + (f.months && f.months < 12 ? ` (${f.months}개월)` : '');
  const vs = prev ? (prev.opening ? '취임 시점 대비' : '전년 대비') : '';
  return `<table class="fs"><tr><th>재무상태표</th><th>${fs.year}년 말</th><th>${vs}</th></tr>
    ${row('현금', fs.bs.cash, p.bs.cash)}${row('기타 자산', fs.bs.otherAssets, p.bs.otherAssets)}${row('자산 총계', fs.bs.assets, p.bs.assets, 1)}
    ${row('차입금', fs.bs.borrowings, p.bs.borrowings)}${row('기타 부채', fs.bs.otherLiab, p.bs.otherLiab)}${row('부채 총계', fs.bs.liab, p.bs.liab, 1)}
    ${row('자본 총계', fs.bs.equity, p.bs.equity, 1)}</table>
    <table class="fs" style="margin-top:14px"><tr><th>손익계산서</th><th>${yl(fs)}</th><th>${prev && !prev.opening ? '전년 대비' : ''}</th></tr>
    ${row('매출', fs.is.rev, isPrev.rev)}${row('영업이익', fs.is.op, isPrev.op, 1)}${row('이자비용', fs.is.interest, isPrev.interest)}
    ${row('법인세', fs.is.tax, isPrev.tax)}${row('당기순이익', fs.is.net, isPrev.net, 1)}</table>
    ${prev && !prev.opening && prev.months < 12 ? '<p class="muted law">전년은 취임 후 일부 개월만 포함돼 손익 증감이 크게 보일 수 있습니다.</p>' : ''}`;
}
function showYearEnd(p) {
  const bad = p.opinion !== '적정';
  stage(`<div class="card fade"><div class="label">${p.year}년 결산 · 외부감사</div>
    <h2 style="margin:6px 0 12px">재무제표</h2>${fsTable(p.fs, p.prev)}
    ${p.restated ? `<div class="result"><b>감사인 수정 사항</b><br>회계 처리가 적발돼 이익과 자산을 ${money(p.restated)} 줄였습니다.
      <table class="fs" style="margin-top:8px"><tr><th></th><th>수정 전</th><th>수정 후</th></tr>
      <tr><td>자본 총계</td><td class="r">${E.fmt(p.fsBefore.bs.equity)}</td><td class="r">${E.fmt(p.fs.bs.equity)}</td></tr></table>
      <div class="pricebox down"><span class="label">주가</span><b class="money">${p.priceAfter.toLocaleString('ko-KR')}원</b><span class="num">▼ ${((1 - p.priceAfter / p.priceBefore) * 100).toFixed(1)}%</span></div></div>` : ''}
    <div class="between" style="margin-top:14px"><span class="label">감사의견</span><span class="opinion ${bad ? 'bad' : ''}">${p.opinion}</span></div>
    ${cont()}</div>`);
  feed(`${p.year}년 감사의견: ${p.opinion}`);
  bindCont();
}

function showFunding() {
  const opts = E.fundingOptions(S);
  const rec = E.routinePick(S, 'funding', opts.map((o) => o.id));
  agendaNo++;
  stage(`<div class="card agenda fade"><div class="head"><div class="no">이사회 안건 제${agendaNo}호 · 긴급</div><h2>자금 조달</h2></div>
    <blockquote><span class="who">CFO</span> "운영자금이 부족합니다. 현금 ${E.fmt(S.fin.cash)}, 신용등급 ${RATINGS[S.rating].grade}입니다."</blockquote>
    ${rec ? adviceBox({ bond: '금리가 가장 낮은 회사채로 가시죠.', bank: '은행 대출이 가장 안정적입니다.', cp: '급한 불은 CP로 끄시죠. 만기는 짧습니다.', sell: '빚을 더 지느니 자산을 파는 게 낫습니다.' }[rec]) : ''}
    ${opts.map((o) => `<button class="opt" data-k="${o.id}">${o.id === rec ? '<span class="rec">비서실장 추천</span>' : ''}${o.label} · ${money(o.amt)}${o.rate ? ` · 금리 ${o.rate.toFixed(1)}%` : ''}</button>`).join('')}
    <button class="opt" data-k="skip">조달하지 않고 버틴다</button><div class="stamp">결재</div></div>`);
  document.querySelectorAll('.opt').forEach((b) => b.onclick = () => {
    if (b.dataset.k !== 'skip') E.fund(S, b.dataset.k);
    stampThen(b, nextPending);
  });
}

function showVote() {
  stage(`<div class="card agenda fade"><div class="head"><div class="no">정기주주총회 · ${S.term}기 임기 만료</div><h2>연임안에 도전할까요?</h2></div>
    <p class="muted">주가는 임기 시작 대비 ${((S.cap / S.termStartCap - 1) * 100).toFixed(1)}%입니다.</p>
    <button class="opt" id="run">연임안을 올린다</button><button class="opt" id="out">불출마하고 은퇴한다</button></div>`);
  document.getElementById('out').onclick = () => { E.retire(S); save(); renderEnd(); };
  document.getElementById('run').onclick = () => {
    const v = E.vote(S);
    stage(`<div class="card fade"><div class="label">주총 결과</div>
      <h2 style="margin:6px 0 10px" class="${v.pass ? 'up' : 'down'}">찬성 ${v.yes.toFixed(1)}% — ${v.pass ? '연임 확정' : '부결'}</h2>
      <p class="muted">${S.origin === 'owner' ? `우호 지분 ${v.friendly}%` : `대주주(${v.bigHolder}%) ${v.bigYes ? '찬성' : '반대'}`} · 기관·소액주주 찬성률 ${(v.rate * 100).toFixed(0)}%</p>
      ${cont(v.pass ? `${S.term + 1}기 시작` : '엔딩 보기')}</div>`);
    document.getElementById('cont').onclick = () => { E.resolveVote(S, v); save(); if (S.ended) return renderEnd(); feed(`${S.term}기 연임 확정. 이제 분기마다 큰 안건이 올라옵니다.`); refreshDash(); nextPending(); };
  };
}

// ---------- 사건 ----------
function showEvent() {
  const ev = E.drawEvent(S);
  refreshDash();
  save();
  if (!ev) return resume();
  if (ev.shock) {
    feed(`[속보] ${ev.title}`);
    stage(`<div class="card agenda fade shock"><div class="head"><div class="no">긴급 속보</div><h2>${esc(ev.title)}</h2></div><p style="margin:0">${esc(ev.text)}</p><div class="result">${deltasHTML(ev.deltas)}</div>${cont()}</div>`);
    return bindCont(resume);
  }
  renderAgenda(ev);
}
function renderAgenda(ev, policy = false) {
  agendaNo++;
  const cs = E.visibleChoices(S, ev);
  const rec = E.recommend(S, ev, cs);
  stage(`<div class="card agenda fade"><div class="head"><div class="no">이사회 안건 제${agendaNo}호</div><h2>${esc(ev.title)}</h2></div>
    <blockquote><span class="who">${esc(ev.who)}</span> "${esc(ev.text)}"</blockquote>
    ${rec ? adviceBox(rec.text) : ''}
    ${cs.map((c, i) => `<button class="opt${c.only ? ' special' : ''}" data-i="${i}">${c.only ? `<small>${ORIGINS[c.only].name}만 가능</small>` : ''}<span class="tags">${rec && rec.index === i ? '<span class="rec">비서실장 추천</span>' : ''}${E.boardNeed(S, ev, c) ? '<span class="need">이사회 결의</span>' : ''}</span>${esc(c.label)}</button>`).join('')}
    <div class="stamp">결재</div><div id="res"></div></div>`);
  bindOpts(ev, cs);
  if (policy) {
    document.querySelector('#stage .no').textContent = '대표이사 경영활동';
    const pv = E.policyPreview(S, ev.id.slice(2));
    document.querySelector('#stage blockquote').insertAdjacentHTML('afterend', `<div class="pvbox${pv.short ? ' short' : ''}"><b>예상 자금 흐름</b><span>${pvHTML(pv)}</span><span class="muted">지금 현금 ${E.fmt(pv.cashNow)}${pv.short ? ' — 현금이 모자라 시행하면 바로 자금 조달이 필요합니다' : ''}</span></div>`);
  }
}
function bindOpts(ev, cs, banned = []) {
  document.querySelectorAll('#stage .opt[data-i]').forEach((b) => {
    const i = +b.dataset.i;
    if (banned.includes(i)) { b.disabled = true; b.style.opacity = .4; return; }
    b.disabled = false; b.style.opacity = '';
    b.onclick = () => decide(ev, cs, i, b, banned);
  });
}
function lockOpts(b) {
  document.querySelectorAll('#stage .opt').forEach((x) => { x.disabled = true; if (x !== b) x.style.opacity = .4; });
  b.classList.add('chosen');
}
function decide(ev, cs, i, b, banned, mod = {}) {
  const base = mod.revised ? E.scaledChoice(cs[i]) : cs[i];
  const c = mod.c || base;
  if (c.cancel) return resume();
  lockOpts(b);
  const need = E.boardNeed(S, ev, c);
  if (!need) return execute(ev, c, '결재');
  const v = E.boardVote(S, ev, c);
  const used = mod.used || [];
  const box = document.getElementById('res');
  box.innerHTML = `<div class="result fade vote"><div class="between"><b>이사회 ${used.length || mod.revised ? '재표결' : '상정'}${mod.revised ? ' (규모 축소)' : ''}</b><span class="muted">${need.quorum === 'twoThirds' ? '3분의 2 이상 찬성' : '과반 찬성'} 필요</span></div>
    ${mod.note ? `<p class="muted" style="margin:6px 0 0">${esc(mod.note)}</p>` : ''}
    ${seatsHTML(S.board, true)}<div class="tally num" id="tally">표결 중…</div><p class="muted law">${esc(need.law)}</p></div>`;
  box.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  animateVotes(v.votes, () => {
    document.getElementById('tally').innerHTML = `찬성 ${v.yes} · 반대 ${v.no} — <b class="${v.pass ? 'up' : 'down'}">${v.pass ? '가결' : '부결'}</b>`;
    if (v.pass) return setTimeout(() => execute(ev, c, '가결'), 500);
    E.boardReject(S, ev); refreshDash(); save();
    const stamp = document.querySelector('#stage .stamp'); stamp.textContent = '부결'; stamp.classList.add('on', 'no');
    feed(`「${ev.title}」 ${c.label} — 이사회 부결`);
    const canRevise = !mod.revised && JSON.stringify(E.scaledChoice(cs[i]).effects) !== JSON.stringify(cs[i].effects);
    const cards = E.negotiationCards(S, used);
    box.insertAdjacentHTML('beforeend', `<div class="nego fade"><div class="label">협상 카드</div>
      ${cards.map((k) => `<button class="opt negc" data-n="${k.id}" ${k.off ? 'disabled' : ''}><span class="ic">${k.icon}</span><span><b>${k.label}</b><span class="muted">${esc(k.off || k.desc)}</span></span></button>`).join('')}
      <div class="row" style="margin-top:8px">${canRevise ? '<button class="btn ghost" id="revise">규모를 줄여 재상정</button>' : ''}<button class="btn ghost" id="other">다른 안 고르기</button></div></div>`);
    const again = () => { stamp.classList.remove('on', 'no'); stamp.textContent = '결재'; box.innerHTML = ''; };
    if (canRevise) document.getElementById('revise').onclick = () => { again(); decide(ev, cs, i, b, banned, { revised: true, used }); };
    document.getElementById('other').onclick = () => { again(); b.classList.remove('chosen'); bindOpts(ev, cs, [...banned, i]); };
    document.querySelectorAll('#res [data-n]').forEach((x) => x.onclick = () => {
      const id = x.dataset.n, r = E.negotiate(S, ev, c, id);
      refreshDash(); save(); feed(`협상: ${cards.find((k) => k.id === id).label}`);
      if (id === 'delay') {
        box.innerHTML = `<div class="result fade"><b>${esc(r.text)}</b>${deltasHTML(r.deltas)}<p class="muted" style="margin:8px 0 0">⏳ 다음 달 이사회에 다시 올라옵니다.</p></div>${cont('계속 ▶')}`;
        stamp.textContent = '보류'; return (document.getElementById('cont').onclick = resume);
      }
      again(); decide(ev, cs, i, b, banned, { c: r.c, used: [...used, id], revised: mod.revised, note: r.text });
    });
  });
}
function animateVotes(votes, done) {
  votes.forEach((v, k) => setTimeout(() => {
    const el = document.querySelector(`#res .seat[data-i="${k}"]`);
    if (el) { el.classList.remove('pending'); el.classList.add(v.yes ? 'yes' : 'no'); }
  }, 180 * (k + 1)));
  setTimeout(done, 180 * (votes.length + 1));
}
function execute(ev, c, label) {
  const out = E.choose(S, ev, c);
  const stamp = document.querySelector('#stage .stamp'); stamp.textContent = label; stamp.classList.add('on');
  feed(`「${ev.title}」 ${c.label}${label === '가결' ? ' — 이사회 가결' : ''}`);
  refreshDash(); save();
  setTimeout(() => {
    const box = document.getElementById('res');
    box.insertAdjacentHTML('beforeend', `<div class="result fade"><b>${esc(c.result)}</b>${deltasHTML(out.deltas, out.pending)}</div>${cont('계속 ▶')}`);
    document.getElementById('cont').onclick = resume;
    document.getElementById('cont').scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }, 350);
}
function stampThen(b, fn) {
  document.querySelectorAll('.opt').forEach((x) => x.disabled = true);
  b.classList.add('chosen');
  document.querySelector('.stamp')?.classList.add('on');
  refreshDash(); save();
  setTimeout(fn, 450);
}

function showHR() {
  pause();
  const T = advisorType();
  const cur = `<div class="card fade"><div class="label">현재 비서실장</div>
    <div class="between" style="margin-top:6px"><b>${T.icon} ${esc(S.advisor.name)} · ${S.advisor.age}세</b><span class="tag2">${T.label}</span></div>
    <p class="muted" style="margin:4px 0 0">${esc(S.advisor.bio)} · ${Math.max(0, S.month - (S.advisorSince || 0))}개월째 근무</p></div>`;
  if (!E.canReplaceAdvisor(S)) {
    stage(`<div class="sheetwrap">${cur}<div class="card fade"><h3>아직 교체할 수 없습니다</h3>
      <p class="muted">비서실장은 임명 후 ${E.ADVISOR_COOLDOWN}개월이 지나야 교체할 수 있습니다. ${E.ADVISOR_COOLDOWN - (S.month - (S.advisorSince || 0))}개월 남았습니다.</p>
      <button class="btn ghost" id="back">닫기</button></div></div>`);
    return (document.getElementById('back').onclick = resume);
  }
  const cands = E.replaceCandidates(S);
  let pickIdx = null, mode = 'honor';
  const preview = () => E.backlashPreview(S, mode).map((t) => `<li>${esc(t)}</li>`).join('');
  stage(`<div class="sheetwrap">${cur}<div class="card fade"><div class="label">새 비서실장 후보</div>
    ${cands.map((c, i) => { const C = ADVISOR_TYPES[c.type]; return `<button class="choice adv" data-k="${i}" aria-pressed="false"><span class="ic">${C.icon}</span>
      <span><b>${esc(c.name)} <span class="muted">· ${c.age}세</span></b><span class="tag">${C.label}</span> <span class="d">${esc(c.bio)}</span>
      <span class="pro">＋ ${C.strength}</span><span class="con">－ ${C.trap}</span></span></button>`; }).join('')}
    <div class="label" style="margin-top:14px">교체 방식</div>
    <div class="chips"><button class="chip" data-m="honor" aria-pressed="true">🤝 고문으로 예우</button><button class="chip" data-m="fire" aria-pressed="false">⚡ 경질</button></div>
    <ul class="warn" id="pv">${preview()}</ul>
    <div class="row" style="margin-top:12px"><button class="btn ghost" id="back">그대로 간다</button><button class="btn" id="swap" disabled>교체한다</button></div></div></div>`);
  document.querySelectorAll('#stage .adv').forEach((b) => b.onclick = () => {
    pickIdx = +b.dataset.k; document.querySelectorAll('#stage .adv').forEach((x) => x.setAttribute('aria-pressed', x === b));
    document.getElementById('swap').disabled = false;
  });
  document.querySelectorAll('#stage [data-m]').forEach((b) => b.onclick = () => {
    mode = b.dataset.m; document.querySelectorAll('#stage [data-m]').forEach((x) => x.setAttribute('aria-pressed', x === b));
    document.getElementById('pv').innerHTML = preview();
  });
  document.getElementById('back').onclick = resume;
  document.getElementById('swap').onclick = () => {
    const old = S.advisor.name, ds = E.replaceAdvisor(S, cands[pickIdx], mode);
    refreshDash(); save();
    feed(`비서실장 교체: ${old} → ${S.advisor.name}${mode === 'fire' ? ' (경질)' : ''}`);
    stage(`<div class="card agenda fade"><div class="head"><div class="no">인사 발표</div><h2>새 비서실장 ${esc(S.advisor.name)}</h2></div>
      <p style="margin:0">${mode === 'fire' ? `${esc(old)} 비서실장이 전격 경질됐습니다.` : `${esc(old)} 비서실장은 고문으로 물러났습니다.`}</p>
      <div class="result">${deltasHTML(ds)}</div>${cont('계속 ▶')}</div>`);
    document.getElementById('cont').onclick = resume;
  };
}
function showRanks() {
  pause();
  const t = E.rankTable(S);
  stage(`<div class="card fade ranks"><div class="between"><h3>시가총액 순위표</h3><span class="muted">조원</span></div><ol>
    ${t.map((r, i) => `<li class="${r.me ? 'me' : ''}"><span>${r.me && i + 1 >= RANK_LIMIT ? '순위 밖' : i + 1 + '.'} ${esc(r.name)}</span><span class="num">${r.cap.toFixed(1)}</span></li>`).join('')}</ol>
    <p class="muted">다른 회사 시총은 2026.12.18 코스피 상위 29개사(우선주 제외) 기준으로 고정. 이름은 가상.</p>
    <button class="btn ghost" id="back">닫기</button></div>`);
  document.getElementById('back').onclick = resume;
}

// ---------- 엔딩 ----------
function renderEnd() {
  stopClock();
  const e = S.ended;
  clearSave();
  app.innerHTML = `
  <section class="hero fade"><span class="badge">퇴임</span><h1 style="font-size:32px">${esc(e.title)}</h1>
    <p>${esc(S.name)} · ${esc(S.company)} · ${S.term}기 · ${S.age}세</p></section>
  ${(() => { const P = E.ceoProfile(S); return `<div class="card fade ceotype"><div class="label">나는 어떤 CEO였나</div>
    <h2 class="tname">${esc(P.type)}</h2><p style="margin:6px 0 12px">${esc(P.desc)}</p>
    <div class="sw"><span class="up">강점 · ${esc(P.strength)}</span><span class="down">약점 · ${esc(P.weakness)}</span></div>
    ${Object.entries(P.axes).map(([k, v]) => `<div class="axis"><span>${k}</span><div class="ab"><i style="width:${v}%"></i></div><b class="num">${v}</b></div>`).join('')}
    <div class="facts">${P.facts.map(([k, v]) => `<div><span class="muted">${k}</span><b class="num">${v}</b></div>`).join('')}</div></div>`; })()}
  ${(() => { const I = E.epilogue(S); return `<div class="card fade interview"><div class="label">퇴임 인터뷰 · 한빛경제 ${esc(I.reporter)} 기자</div>
    ${I.qa.map(([q, a]) => `<p class="q">${esc(q)}</p><p class="a">${esc(a)}</p>`).join('')}<p class="after"><b>그 후</b> ${esc(I.after)}</p></div>`; })()}
  <div class="card fade story"><div class="label">CEO 일대기</div><div style="margin-top:8px">${e.story.map((t) => `<p>${esc(t)}</p>`).join('')}</div></div>
  <div class="card fade stats">
    <div class="stat"><div class="label">최고 순위</div><div class="v num">${e.bestRank >= RANK_LIMIT ? '순위권 밖' : e.bestRank + '위'}</div></div>
    <div class="stat"><div class="label">마지막 시총</div><div class="v">${money(S.cap)}</div></div>
    <div class="stat"><div class="label">재임 기간</div><div class="v num">${Math.floor(S.month / 12)}년 ${S.month % 12}개월</div></div>
    <div class="stat"><div class="label">비서실장</div><div class="v">${S.advisor ? esc(S.advisor.name) : '-'}</div></div>
  </div>
  <div class="card fade"><div class="label">한 줄 소감</div><input class="input" id="memo" maxlength="60" placeholder="이번 임기를 한 줄로" style="margin-top:8px"></div>
  <button class="btn" id="again">새 임기 시작</button>`;
  document.getElementById('again').onclick = renderSetup;
}

renderSetup();
