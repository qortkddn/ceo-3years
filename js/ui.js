// 화면 — 엔진(engine.js)의 상태를 그리고, 버튼을 엔진 함수에 연결한다
import * as E from './engine.js';
import { ORIGINS, RATINGS, QUARTILES, INDUSTRIES, RANK_LIMIT } from '../data/market.js';
const ICON = { owner: '🏛️', hired: '🧭', insider: '🌱' };

const app = document.getElementById('app');
const SAVE = 'ceo3.save';
let S = null;
let agendaNo = 0;

const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const money = (x) => `<span class="money">${E.fmt(x)}</span>`;
const pct = (x, d = 1) => `<span class="num">${x.toFixed(d)}%</span>`;
const won = (x) => `<span class="money">${x.toLocaleString('ko-KR')}원</span>`;
const save = () => { try { localStorage.setItem(SAVE, JSON.stringify({ S, agendaNo })); } catch (_) {} };
const loadSave = () => { try { return JSON.parse(localStorage.getItem(SAVE)); } catch (_) { return null; } };
const clearSave = () => { try { localStorage.removeItem(SAVE); } catch (_) {} };

// ---------- 시작 ----------
function renderSetup() {
  const saved = loadSave();
  let origin = 'hired';
  const seed = E.randomSeed();
  const names = ['한도윤', '서지환', '윤태경', '강민서', '정우진', '오세린'];
  app.innerHTML = `
  <section class="hero fade">
    <span class="badge">이사회 안건 제1호</span>
    <h1>CEO 3년</h1>
    <p>상장사의 대표이사로 선임됐습니다. 임기는 3년, 목표는 시가총액 1위. 결재는 당신의 몫입니다.</p>
  </section>
  ${saved && saved.S && !saved.S.ended ? `<div class="card fade"><div class="between"><div><div class="label">이어 하기</div><b>${esc(saved.S.company)} · ${saved.S.term}기 ${saved.S.year}년 ${saved.S.mon}월</b></div><button class="btn small" id="resume">이어 하기</button></div></div>` : ''}
  <div class="card fade">
    <div class="label">대표 이름</div>
    <input class="input" id="name" maxlength="10" value="${names[Math.floor(Math.random() * names.length)]}" style="margin-top:8px">
    <div class="label" style="margin-top:18px">출신</div>
    ${Object.entries(ORIGINS).map(([k, o]) => `<button class="choice" data-o="${k}" aria-pressed="${k === origin}"><span class="ic">${ICON[k]}</span><span><b>${o.name}</b><span class="d">${o.desc}</span></span></button>`).join('')}
    <div class="label" style="margin-top:18px">업종</div>
    <div class="chips">${Object.values(INDUSTRIES).map((i) => `<span class="chip">${i.name}</span>`).join('')}</div><p class="muted" style="margin:8px 0 0">이 중 하나가 무작위로 정해집니다. 업종마다 시작 규모가 다릅니다.</p>
    <div class="between" style="margin-top:14px"><span class="label">시드</span><span class="num" id="seed">${seed}</span></div>
  </div>
  <button class="btn fade" id="go">취임하기</button>
  <p class="muted" style="text-align:center">출신만 고르면 바로 시작해도 괜찮아요.</p>`;
  app.querySelectorAll('.choice').forEach((b) => b.onclick = () => {
    origin = b.dataset.o;
    app.querySelectorAll('.choice').forEach((x) => x.setAttribute('aria-pressed', x === b));
  });
  document.getElementById('go').onclick = () => {
    S = E.newGame({ name: document.getElementById('name').value.trim() || '익명', origin, seed });
    agendaNo = 0;
    renderInaug();
  };
  const r = document.getElementById('resume');
  if (r) r.onclick = () => { S = saved.S; agendaNo = saved.agendaNo || 0; renderPlay(); idle(); };
}

// ---------- 취임: 조건 카드 공개 ----------
function renderInaug() {
  const ind = E.ind(S);
  const m = E.margin(S);
  const cards = [
    ['업종', ind.name, '무작위 배정'],
    ['시가총액', `${E.fmt(S.cap)}`, `코스피 ${E.rankLabel(S)}`],
    ['영업이익률', `${m.toFixed(1)}%`, `업종 평균 ${ind.margin3y[2]}%`],
    ['부채비율', `${E.debtRatio(S).toFixed(0)}%`, `업종 평균 ${ind.debtRatio}%`],
    ['신용등급', RATINGS[S.rating].grade, `조달 금리 ${E.rateOf(S).toFixed(1)}%`],
    ['시장점유율', `${S.share}%`, '업계 3위권'],
    ['나이', `${S.age}세`, '70세가 되면 은퇴'],
    ['출신', ORIGINS[S.origin].name, ORIGINS[S.origin].friendlyStake ? `우호 지분 ${ORIGINS[S.origin].friendlyStake}%` : '우호 지분 없음'],
  ];
  const brief = {
    semi: '반도체 업황이 정점이다. 사상 최대 이익을 냈지만, 시장은 벌써 꺾일 때를 걱정한다.',
    auto: '전기차 전환기의 한가운데. 내연기관으로 번 돈으로 미래를 사야 한다.',
    retail: '이익률은 3%가 안 되고 빚은 많다. 온라인 공세에 오프라인 매장이 흔들린다.',
    it: '성장은 빠르지만 규제의 눈초리가 날카롭다. 개발자 몸값은 매년 오른다.',
    consumer: '브랜드가 생명이다. 원재료 가격과 여론 한 번에 실적이 출렁인다.',
  }[S.industry];
  app.innerHTML = `
  <section class="hero fade"><span class="badge">정기주주총회 · 이사회</span>
    <h1 style="font-size:30px">${esc(S.name)} 대표이사 선임</h1>
    <p>${esc(S.company)} · ${S.year}년 ${S.mon}월 취임</p></section>
  <div class="card fade"><div class="label">인수인계 브리핑</div><p style="margin:8px 0 0">${brief}</p></div>
  <div class="grid2">${cards.map(([k, v, sub], i) => `
    <div class="flip" id="f${i}"><div class="in">
      <div class="face front">?</div>
      <div class="face back"><div class="label">${k}</div><div class="v num">${v}</div><div class="muted">${sub}</div></div>
    </div></div>`).join('')}</div>
  <button class="btn" id="start" style="margin-top:14px" disabled>조건 공개 중…</button>`;
  cards.forEach((_, i) => setTimeout(() => document.getElementById('f' + i)?.classList.add('open'), 250 + i * 220));
  setTimeout(() => { const b = document.getElementById('start'); b.disabled = false; b.textContent = '경영 시작'; }, 250 + cards.length * 220);
  document.getElementById('start').onclick = () => { renderPlay(); idle(); save(); };
}

// ---------- 대시보드 ----------
function spark(caps) {
  if (caps.length < 2) return '';
  const w = 300, h = 40, mn = Math.min(...caps), mx = Math.max(...caps);
  const pts = caps.map((c, i) => `${(i / (caps.length - 1) * w).toFixed(1)},${(h - 4 - (c - mn) / ((mx - mn) || 1) * (h - 8)).toFixed(1)}`).join(' ');
  const col = caps[caps.length - 1] >= caps[0] ? 'var(--up)' : 'var(--down)';
  return `<svg class="spark" viewBox="0 0 ${w} ${h}" preserveAspectRatio="none"><polyline fill="none" stroke="${col}" stroke-width="2" points="${pts}"/></svg>`;
}
function gauge(v, quart) {
  return `<div class="gauge${quart ? ' q' : ''}">${quart ? '<span class="med"></span>' : ''}<i style="width:${Math.max(2, Math.min(100, v))}%"></i></div>`;
}
// 업종 통계 분위수 위치 (하위25% ~ 상위25% 사이를 0~100으로)
function quartPos(x, { q1, median, q3 }) {
  if (x <= median) return 25 + (x - q1) / (median - q1) * 25;
  return 50 + (x - median) / (q3 - median) * 25;
}

function dashboard() {
  const price = E.priceOf(S);
  const chg = S.cap / S.termStartCap - 1;
  const cls = chg >= 0 ? 'up' : 'down';
  const m = E.margin(S);
  const dr = E.debtRatio(S);
  const shareChg = S.lastShare != null ? S.share - S.lastShare : 0;
  const mind = [['주주 신뢰', 'shareholder'], ['이사회', 'board'], ['직원 사기', 'morale'], ['평판', 'reputation']];
  return `
  <div class="toolbar">
    <button class="btn small ghost" id="rank">시총 순위</button>
    ${S.term >= 2 ? '<button class="btn small ghost" id="retire">은퇴하기</button>' : ''}
  </div>
  <div class="card ticker">
    <div class="between"><span class="name">${esc(S.company)}</span><span class="pill">${S.term}기 · ${S.year}.${String(S.mon).padStart(2, '0')}</span></div>
    <div class="between" style="margin-top:6px"><span class="price money">${price.toLocaleString('ko-KR')}원</span>
      <span class="${cls} num">${chg >= 0 ? '▲' : '▼'} ${(Math.abs(chg) * 100).toFixed(1)}% <span class="muted">임기 시작 대비</span></span></div>
    <div class="muted">시가총액 ${money(S.cap)} · <b class="num">${E.rankLabel(S)}</b> · ${esc(S.name)} 대표 ${S.age}세</div>
    ${spark(S.caps)}
  </div>
  <div class="card stats">
    <div class="stat"><div class="label">현금</div><div class="v">${money(S.fin.cash)}</div></div>
    <div class="stat"><div class="label">연 매출</div><div class="v">${money(E.annualRevenue(S))}</div></div>
    <div class="stat"><div class="label">영업이익률</div><div class="v">${pct(m)}</div>${gauge(quartPos(m, QUARTILES.opMargin), true)}<div class="muted">업종 ${INDUSTRIES[S.industry].margin3y[2]}%</div></div>
    <div class="stat"><div class="label">부채비율</div><div class="v">${pct(dr, 0)}</div>${gauge(quartPos(dr, QUARTILES.debtRatio), true)}<div class="muted">업종 ${E.ind(S).debtRatio}%</div></div>
    <div class="stat"><div class="label">신용등급</div><div class="v">${RATINGS[S.rating].grade}</div><div class="muted">조달 금리 ${E.rateOf(S) == null ? '조달 불가' : E.rateOf(S).toFixed(1) + '%'}</div></div>
    <div class="stat"><div class="label">시장점유율</div><div class="v">${pct(S.share)}</div><div class="muted ${shareChg > 0 ? 'up' : shareChg < 0 ? 'down' : ''}">${shareChg ? (shareChg > 0 ? '▲ ' : '▼ ') + Math.abs(shareChg).toFixed(1) + '%p 직전 대비' : '변동 없음'}</div></div>
  </div>
  <div class="card mind">${mind.map(([k, key], i) => `<div class="g${i}"><div class="label">${k}</div>${gauge(S.g[key])}</div>`).join('')}</div>
  <div id="stage"></div>`;
}

function renderPlay() {
  app.innerHTML = dashboard();
  document.getElementById('rank').onclick = showRanks;
  const r = document.getElementById('retire');
  if (r) r.onclick = () => {
    stage(`<div class="card fade"><h2>정말 물러나시겠어요?</h2><p class="muted">지금까지의 기록으로 엔딩을 봅니다.</p>
      <div class="row"><button class="btn ghost" id="no">계속한다</button><button class="btn" id="yes">은퇴한다</button></div></div>`);
    document.getElementById('no').onclick = () => { renderPlay(); idle(); };
    document.getElementById('yes').onclick = () => { E.retire(S); renderEnd(); };
  };
}
const stage = (html) => { const el = document.getElementById('stage'); el.innerHTML = html; el.scrollIntoView({ behavior: 'smooth', block: 'start' }); };

function showRanks() {
  const t = E.rankTable(S);
  stage(`<div class="card fade ranks"><div class="between"><h3>시가총액 순위표</h3><span class="muted">조원</span></div><ol>
    ${t.map((r, i) => `<li class="${r.me ? 'me' : ''}"><span>${r.me && i + 1 >= RANK_LIMIT ? '순위 밖' : i + 1 + '.'} ${esc(r.name)}</span><span class="num">${r.cap.toFixed(1)}</span></li>`).join('')}</ol>
    <p class="muted">다른 회사 시총은 2026.12.18 코스피 상위 29개사(우선주 제외) 기준으로 고정. 이름은 가상.</p>
    <button class="btn ghost" id="back">닫기</button></div>`);
  document.getElementById('back').onclick = () => { renderPlay(); idle(); };
}

// ---------- 진행 루프 ----------
function idle() {
  if (S.ended) return renderEnd();
  const unit = E.turnMonths(S) === 1 ? '다음 달로' : '다음 분기로';
  stage(`<button class="btn fade" id="next">${unit} →</button>`);
  document.getElementById('next').onclick = advance;
}
function advance() {
  S.lastShare = S.share;
  for (let i = 0; i < E.turnMonths(S) && !S.ended; i++) E.stepMonth(S);
  renderPlay();
  nextPending();
}
function nextPending() {
  if (S.ended) { save(); return renderEnd(); }
  const p = S.pending.shift();
  if (!p) return showEvent();
  ({ news: showNews, quarter: showQuarter, return: showReturn, yearEnd: showYearEnd, funding: showFunding, vote: showVote })[p.type](p);
}
const cont = (label = '계속') => `<button class="btn" id="cont" style="margin-top:14px">${label}</button>`;
const bindCont = (fn = nextPending) => { document.getElementById('cont').onclick = () => { renderPlay(); fn(); }; };

function showNews(p) {
  stage(`<div class="card agenda fade shock"><div class="head"><div class="no">${esc(p.title)}</div></div><p style="margin:0">${esc(p.text)}</p>${cont()}</div>`);
  bindCont();
}

function showQuarter({ q, review }) {
  const s = q.surprise;
  const tag = s > 5 ? ['상회', 'up'] : s < -5 ? ['하회', 'down'] : ['부합', ''];
  stage(`<div class="card fade"><div class="label">분기보고서 공시</div>
    <h2 style="margin:6px 0 12px">${q.year}년 ${q.quarter}분기 실적</h2>
    <div class="between"><span>매출</span>${money(q.rev)}</div>
    <div class="between"><span>영업이익</span><b>${money(q.op)}</b></div>
    <div class="between"><span class="muted">시장 기대치</span><span class="muted">${money(q.expect)}</span></div>
    <p class="${tag[1]}" style="font-weight:800;margin:12px 0 0">기대치 ${tag[0]} (${s >= 0 ? '+' : ''}${s.toFixed(1)}%)</p>
    ${review ? '<p class="result">감사인 검토 의견: "일부 회계 처리에 대해 추가 확인이 필요합니다." 연말 감사가 깐깐해질 것 같다.</p>' : ''}
    ${cont()}</div>`);
  bindCont();
}

function showReturn() {
  const opts = [['div', '배당 유지'], ['divUp', '배당 확대'], ['buyback', '자사주 매입 후 소각'], ['none', '환원 없이 투자 재원으로']];
  agendaNo++;
  stage(`<div class="card agenda fade"><div class="head"><div class="no">이사회 안건 제${agendaNo}호 · 정기</div><h2>주주환원 방침</h2></div>
    <blockquote><span class="who">CFO</span> "이번 분기 주주환원 방침을 정해 주십시오. 현금 ${E.fmt(S.fin.cash)}입니다."</blockquote>
    ${opts.map(([k, l]) => `<button class="opt" data-k="${k}">${l}</button>`).join('')}<div class="stamp">결재</div></div>`);
  document.querySelectorAll('.opt').forEach((b) => b.onclick = () => {
    E.shareholderReturn(S, b.dataset.k);
    stampThen(nextPending);
  });
}

function fsTable(fs, prev) {
  const row = (k, a, b, t) => `<tr class="${t ? 't' : ''}"><td>${k}</td><td class="r">${E.fmt(a)}</td>${prev ? `<td class="r muted">${b == null ? '-' : E.fmt(b)}</td>` : ''}</tr>`;
  const p = prev || { bs: {}, is: {} };
  const yl = (f) => f.year + (f.months && f.months < 12 ? ` (${f.months}개월)` : '');
  return `<table class="fs"><tr><th>재무상태표</th><th>${fs.year}</th>${prev ? `<th>${prev.year}</th>` : ''}</tr>
    ${row('현금', fs.bs.cash, p.bs.cash)}${row('기타 자산', fs.bs.otherAssets, p.bs.otherAssets)}${row('자산 총계', fs.bs.assets, p.bs.assets, 1)}
    ${row('차입금', fs.bs.borrowings, p.bs.borrowings)}${row('기타 부채', fs.bs.otherLiab, p.bs.otherLiab)}${row('부채 총계', fs.bs.liab, p.bs.liab, 1)}
    ${row('자본 총계', fs.bs.equity, p.bs.equity, 1)}</table>
    <table class="fs" style="margin-top:14px"><tr><th>손익계산서</th><th>${yl(fs)}</th>${prev ? `<th>${yl(prev)}</th>` : ''}</tr>
    ${row('매출', fs.is.rev, p.is.rev)}${row('영업이익', fs.is.op, p.is.op, 1)}${row('이자비용', fs.is.interest, p.is.interest)}
    ${row('법인세', fs.is.tax, p.is.tax)}${row('당기순이익', fs.is.net, p.is.net, 1)}</table>`;
}
function showYearEnd(p) {
  const bad = p.opinion !== '적정';
  stage(`<div class="card fade"><div class="label">${p.year}년 결산 · 외부감사</div>
    <h2 style="margin:6px 0 12px">재무제표</h2>${fsTable(p.fs, p.prev)}
    ${p.restated ? `<div class="result"><b>감사인 수정 사항</b><br>회계 처리가 적발돼 이익과 자산을 ${money(p.restated)} 줄였습니다.
      <table class="fs" style="margin-top:8px"><tr><th></th><th>수정 전</th><th>수정 후</th></tr>
      <tr><td>자본 총계</td><td class="r">${E.fmt(p.fsBefore.bs.equity)}</td><td class="r">${E.fmt(p.fs.bs.equity)}</td></tr></table></div>` : ''}
    <div class="between" style="margin-top:14px"><span class="label">감사의견</span><span class="opinion ${bad ? 'bad' : ''}">${p.opinion}</span></div>
    ${cont()}</div>`);
  bindCont();
}

function showFunding() {
  const opts = E.fundingOptions(S);
  agendaNo++;
  stage(`<div class="card agenda fade"><div class="head"><div class="no">이사회 안건 제${agendaNo}호 · 긴급</div><h2>자금 조달</h2></div>
    <blockquote><span class="who">CFO</span> "운영자금이 부족합니다. 현금 ${E.fmt(S.fin.cash)}, 신용등급 ${RATINGS[S.rating].grade}입니다."</blockquote>
    ${opts.map((o) => `<button class="opt" data-k="${o.id}">${o.label} · ${money(o.amt)}${o.rate ? ` · 금리 ${o.rate.toFixed(1)}%` : ''}</button>`).join('')}
    <button class="opt" data-k="skip">조달하지 않고 버틴다</button><div class="stamp">결재</div></div>`);
  document.querySelectorAll('.opt').forEach((b) => b.onclick = () => {
    if (b.dataset.k !== 'skip') E.fund(S, b.dataset.k);
    stampThen(nextPending);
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
    document.getElementById('cont').onclick = () => { E.resolveVote(S, v); save(); if (S.ended) return renderEnd(); renderPlay(); nextPending(); };
  };
}

// ---------- 사건 ----------
function showEvent() {
  const ev = E.drawEvent(S);
  save();
  if (!ev) return idle();
  if (ev.shock) {
    renderPlay();
    stage(`<div class="card agenda fade shock"><div class="head"><div class="no">긴급 속보</div><h2>${esc(ev.title)}</h2></div><p style="margin:0">${esc(ev.text)}</p>${cont()}</div>`);
    return bindCont(idle);
  }
  agendaNo++;
  if (ev.onShow) renderPlay();
  const cs = E.visibleChoices(S, ev);
  stage(`<div class="card agenda fade"><div class="head"><div class="no">이사회 안건 제${agendaNo}호</div><h2>${esc(ev.title)}</h2></div>
    <blockquote><span class="who">${esc(ev.who)}</span> "${esc(ev.text)}"</blockquote>
    ${cs.map((c, i) => `<button class="opt${c.only ? ' special' : ''}" data-i="${i}">${c.only ? `<small>${ORIGINS[c.only].name}만 가능</small>` : ''}${esc(c.label)}</button>`).join('')}
    <div class="stamp">결재</div><div id="res"></div></div>`);
  document.querySelectorAll('.opt').forEach((b) => b.onclick = () => {
    const c = cs[+b.dataset.i];
    E.choose(S, ev, c);
    document.querySelectorAll('.opt').forEach((x) => { x.disabled = true; if (x !== b) x.style.opacity = .4; }); b.classList.add('chosen');
    document.querySelector('.stamp').classList.add('on');
    save();
    setTimeout(() => {
      document.getElementById('res').innerHTML = `<div class="result fade">${esc(c.result)}</div>${cont(E.turnMonths(S) === 1 ? '다음 달로 →' : '다음 분기로 →')}`;
      document.getElementById('cont').onclick = advance;
    }, 350);
  });
}
function stampThen(fn) {
  document.querySelectorAll('.opt').forEach((x) => x.disabled = true);
  document.querySelector('.stamp')?.classList.add('on');
  save();
  setTimeout(() => { renderPlay(); fn(); }, 450);
}

// ---------- 엔딩 ----------
function renderEnd() {
  const e = S.ended;
  clearSave();
  app.innerHTML = `
  <section class="hero fade"><span class="badge">퇴임</span><h1 style="font-size:32px">${esc(e.title)}</h1>
    <p>${esc(S.name)} · ${esc(S.company)} · ${S.term}기 · ${S.age}세</p></section>
  <div class="card fade story"><div class="label">CEO 일대기</div><div style="margin-top:8px">${e.story.map((t) => `<p>${esc(t)}</p>`).join('')}</div></div>
  <div class="card fade stats">
    <div class="stat"><div class="label">최고 순위</div><div class="v num">${e.bestRank >= RANK_LIMIT ? '순위권 밖' : e.bestRank + '위'}</div></div>
    <div class="stat"><div class="label">마지막 시총</div><div class="v">${money(S.cap)}</div></div>
    <div class="stat"><div class="label">재임 기간</div><div class="v num">${Math.floor(S.month / 12)}년 ${S.month % 12}개월</div></div>
    <div class="stat"><div class="label">마지막 감사의견</div><div class="v">${S.flags.lastOpinion || '-'}</div></div>
  </div>
  <div class="card fade"><div class="label">한 줄 소감</div><input class="input" id="memo" maxlength="60" placeholder="이번 임기를 한 줄로" style="margin-top:8px"></div>
  <button class="btn" id="again">새 임기 시작</button>`;
  document.getElementById('again').onclick = renderSetup;
}

renderSetup();
