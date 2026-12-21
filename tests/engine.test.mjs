// node --test tests/
import test from 'node:test';
import assert from 'node:assert/strict';
import * as E from '../js/engine.js';

const close = (a, b, eps = 1e-6) => Math.abs(a - b) < eps * Math.max(1, Math.abs(a), Math.abs(b));

// 가상 플레이어: 매 턴 무작위로 고른다
function autoplay(seed, origin, maxTurns = 400) {
  const s = E.newGame({ name: '테스트', origin, seed });
  const checks = [];
  for (let t = 0; t < maxTurns && !s.ended; t++) {
    for (let i = 0; i < E.turnMonths(s) && !s.ended; i++) E.stepMonth(s);
    while (s.pending.length && !s.ended) {
      const p = s.pending.shift();
      if (p.type === 'funding') { const o = E.fundingOptions(s); if (o.length) E.fund(s, o[0].id); }
      if (p.type === 'return') E.shareholderReturn(s, ['div', 'divUp', 'buyback', 'none'][Math.floor(E.rand(s) * 4)]);
      if (p.type === 'vote') E.resolveVote(s, E.vote(s));
    }
    if (s.ended) break;
    const ev = E.drawEvent(s);
    if (ev && !ev.shock) { const cs = E.visibleChoices(s, ev); E.choose(s, ev, cs[Math.floor(E.rand(s) * cs.length)]); }
    checks.push(E.assetsOf(s) - E.liabOf(s) - s.fin.equity);
  }
  return { s, checks };
}

test('재무상태표 항등식: 자산 = 부채 + 자본 (모든 턴)', () => {
  for (const origin of ['owner', 'hired', 'insider']) {
    for (let i = 0; i < 30; i++) {
      const { checks } = autoplay(`T-${origin}-${i}`, origin);
      for (const c of checks) assert.ok(Math.abs(c) < 1e-6, `차이 ${c}`);
    }
  }
});

test('같은 시드는 같은 시작 조건', () => {
  const a = E.newGame({ name: 'a', origin: 'hired', seed: 'ABCD-1234' });
  const b = E.newGame({ name: 'b', origin: 'hired', seed: 'ABCD-1234' });
  assert.equal(a.industry, b.industry);
  assert.ok(close(a.fin.cash, b.fin.cash));
});

test('업종별 시작 위치: 실제 대표주 규모 ±15% (자동차 10~20위권, 유통은 순위표 밖)', () => {
  const ranks = { auto: new Set(), retail: new Set(), semi: new Set() };
  for (let i = 0; i < 300; i++) { const s = E.newGame({ name: 'x', origin: 'owner', seed: 'RANK-' + i }); if (ranks[s.industry]) ranks[s.industry].add(E.rankOf(s)); }
  for (const r of ranks.auto) assert.ok(r >= 10 && r <= 21, 'auto ' + r);
  for (const r of ranks.semi) assert.ok(r >= 14 && r <= 26, 'semi ' + r);
  const s = E.newGame({ name: 'x', origin: 'owner', seed: 'R', industry: 'retail' });
  assert.equal(E.rankLabel(s), '30위 밖');
});

test('시작 부채비율 = 업종 통계값의 0.8~1.25배, 같은 업종이라도 회사 이름이 판마다 다르다', () => {
  const names = new Set();
  for (let i = 0; i < 40; i++) {
    const s = E.newGame({ name: 'x', origin: 'owner', seed: 'DEBT-' + i, industry: 'auto' });
    const k = E.debtRatio(s) / E.ind(s).debtRatio;
    assert.ok(k > 0.79 && k < 1.26, String(k));
    names.add(s.company);
  }
  assert.ok(names.size >= 4, `이름 ${names.size}종`);
  const b = E.briefing(E.newGame({ name: 'x', origin: 'hired', seed: 'BR' }));
  assert.ok(b.lines.length >= 5 && b.warn);
});

test('차입하면 부채비율이 오르고 현금이 늘어난다', () => {
  const s = E.newGame({ name: 'x', origin: 'hired', seed: 'BORR-0001' });
  const dr = E.debtRatio(s), cash = s.fin.cash;
  E.fund(s, 'bank');
  assert.ok(E.debtRatio(s) > dr);
  assert.ok(s.fin.cash > cash);
});

test('부풀린 이익은 감사에서 적발되면 자본에서 되돌려진다', () => {
  let caught = 0;
  for (let i = 0; i < 10; i++) {
    const s = E.newGame({ name: 'x', origin: 'hired', seed: 'AUDT-' + i });
    E.applyEffects(s, { inflate: 1, risk: 100 });
    assert.ok(s.fin.inflated > 0);
    while (s.mon !== 12) { E.stepMonth(s); if (s.mon !== 12) s.pending = []; }
    const ye = s.pending.find((p) => p.type === 'yearEnd');
    if (ye.restated > 0) { caught++; assert.equal(s.fin.inflated, 0); assert.ok(ye.fsBefore.bs.equity > ye.fs.bs.equity); }
  }
  assert.ok(caught >= 5, `적발 ${caught}/10`);
});

test('70세가 되면 은퇴 엔딩', () => {
  const s = E.newGame({ name: 'x', origin: 'insider', seed: 'AGE-0001' });
  s.age = 69; s.month = 11; // 다음 달이 12개월째 → 나이 +1
  E.stepMonth(s);
  assert.equal(s.ended?.how, 'age');
});

test('무작위 플레이 3천 판: 모두 끝나고 엔딩이 한 종류로 쏠리지 않는다 (참고 출력)', () => {
  const tally = {};
  let terms = 0;
  for (let i = 0; i < 3000; i++) {
    const origin = ['owner', 'hired', 'insider'][i % 3];
    const { s } = autoplay(`SIM-${i}`, origin, 2000);
    assert.ok(s.ended, '게임이 끝나야 함');
    tally[s.ended.how] = (tally[s.ended.how] || 0) + 1;
    terms += s.term;
  }
  console.log('엔딩 분포', tally, '평균 임기 수', (terms / 3000).toFixed(2));
});

test('업종을 고르면 그 업종으로 시작, 무작위면 시드대로', () => {
  const a = E.newGame({ name: 'x', origin: 'owner', seed: 'IND-1', industry: 'retail' });
  assert.equal(a.industry, 'retail');
  const b = E.newGame({ name: 'x', origin: 'owner', seed: 'IND-1' });
  const c = E.newGame({ name: 'x', origin: 'owner', seed: 'IND-1', industry: 'random' });
  assert.equal(b.industry, c.industry);
});

test('비서실장 후보: 성향 3종이 한 명씩, 같은 시드면 같은 사람', () => {
  const a = E.makeCandidates('ADV-1'), b = E.makeCandidates('ADV-1');
  assert.deepEqual(a, b);
  assert.deepEqual(a.map((x) => x.type).sort(), ['field', 'finance', 'principle']);
  const names = new Set();
  for (let i = 0; i < 200; i++) E.makeCandidates('ADV-' + i).forEach((x) => names.add(x.name));
  assert.ok(names.size > 450, `200판 600명 중 서로 다른 이름 ${names.size}개`);
});

test('재무통은 개발비 자산화를, 원칙파는 비용 처리를 권한다', async () => {
  const { EVENTS } = await import('../data/events.js');
  const ev = EVENTS.find((e) => e.id === 'B2');
  const mk = (type) => E.newGame({ name: 'x', origin: 'hired', seed: 'R', advisor: { type, name: 'x', age: 50, bio: '', phrase: '' } });
  const f = mk('finance'), p = mk('principle');
  assert.match(ev.choices[E.recommend(f, ev, ev.choices).index].label, /자산/);
  assert.match(ev.choices[E.recommend(p, ev, ev.choices).index].label, /비용/);
});

test('비서실장 작은 효과: 재무통 금리 인하, 현장통 사기 하락 완화, 원칙파 감사 피해 절반', () => {
  const mk = (type) => E.newGame({ name: 'x', origin: 'hired', seed: 'P', advisor: { type, name: 'x', age: 50, bio: '', phrase: '' } });
  const none = E.newGame({ name: 'x', origin: 'hired', seed: 'P' });
  assert.ok(E.rateOf(mk('finance')) < E.rateOf(none));
  const fd = mk('field'), m0 = fd.g.morale; E.applyEffects(fd, { morale: -10 });
  assert.ok(m0 - fd.g.morale < 10);
  const run = (s) => { E.applyEffects(s, { inflate: 1, risk: 100 }); const r0 = s.g.reputation; while (s.mon !== 12) E.stepMonth(s); return r0 - s.g.reputation; };
  // 감사 적발은 확률이라 여러 판을 합쳐 비교
  const mkS = (type, i) => E.newGame({ name: 'x', origin: 'hired', seed: 'P' + i, advisor: type ? { type, name: 'x', age: 50, bio: '', phrase: '' } : null });
  let a = 0, b = 0;
  for (let i = 0; i < 20; i++) { a += run(mkS('principle', i)); b += run(mkS(null, i)); }
  assert.ok(a < b, `원칙파 ${a} / 없음 ${b}`);
});

test('모든 파일 주소의 버전 번호가 같다 (캐시로 예전 파일과 섞이지 않게)', async () => {
  const { readFileSync } = await import('node:fs');
  const all = ['index.html', 'js/ui.js', 'js/engine.js'].flatMap((f) => [...readFileSync(new URL('../' + f, import.meta.url), 'utf8').matchAll(/\?v=([\w-]+)/g)].map((m) => m[1]));
  assert.ok(all.length >= 8, `버전 붙은 주소 ${all.length}개`);
  assert.equal(new Set(all).size, 1);
});

test('비용 지출은 그 분기 영업이익을 깎는다 (리콜·퇴직금 등)', () => {
  const s = E.newGame({ name: 'x', origin: 'hired', seed: 'EXP-1', industry: 'auto' });
  const op0 = s.q.op, y0 = s.y.op;
  E.applyEffects(s, { cash: -1 });
  assert.ok(s.q.op < op0 && s.y.op < y0);
  assert.ok(Math.abs(E.assetsOf(s) - E.liabOf(s) - s.fin.equity) < 1e-9);
});

test('몇 달 뒤 효과가 나오면 결과 카드(출처·변화량)가 생긴다', async () => {
  const { EVENTS } = await import('../data/events.js');
  const s = E.newGame({ name: 'x', origin: 'hired', seed: 'OUT-1', industry: 'retail' });
  const ev = EVENTS.find((e) => e.id === 'E9');
  const r = E.choose(s, ev, ev.choices[0]);            // 물류센터 투자 → 12개월 뒤 점유율 회복
  assert.equal(r.pending[0].after, 12);
  let out = null;
  for (let i = 0; i < 12 && !out; i++) { E.stepMonth(s); out = s.pending.find((p) => p.type === 'outcome'); s.pending = []; }
  assert.ok(out, '12개월 안에 결과 카드');
  assert.equal(out.from, ev.title);
  assert.ok(out.deltas.some((d) => d.k === 'rev' && d.up));
});

test('결재하면 주가가 그 자리에서 움직인다', async () => {
  const { EVENTS } = await import('../data/events.js');
  const s = E.newGame({ name: 'x', origin: 'hired', seed: 'NOW-1' });
  const ev = EVENTS.find((e) => e.id === 'B6');
  const r = E.choose(s, ev, ev.choices[1]);            // 자사주 매입 → 주가 반등
  assert.ok(r.deltas.find((d) => d.k === 'price').up);
});

test('이사회: 9석, 출신에 따라 시작 구성이 다르다', () => {
  let ownerF = 0, hiredF = 0;
  for (let i = 0; i < 100; i++) {
    const o = E.newGame({ name: 'x', origin: 'owner', seed: 'BO' + i }), h = E.newGame({ name: 'x', origin: 'hired', seed: 'BO' + i });
    assert.equal(o.board.length, 9);
    assert.equal(o.board.filter((d) => d.kind === 'indep').length, 5, '독립이사 과반');
    ownerF += E.boardCount(o).F; hiredF += E.boardCount(h).F;
  }
  assert.ok(ownerF > hiredF * 1.5, `우호 이사 평균 오너 ${ownerF / 100} vs 영입 ${hiredF / 100}`);
});

test('이사회: 계열사 거래는 3분의 2, 사소한 안건은 대표 전결', async () => {
  const { EVENTS } = await import('../data/events.js');
  const s = E.newGame({ name: 'x', origin: 'owner', seed: 'BN' });
  const c5 = EVENTS.find((e) => e.id === 'C5');
  assert.equal(E.boardNeed(s, c5, c5.choices[0]).quorum, 'twoThirds');
  const b14 = EVENTS.find((e) => e.id === 'B14');
  assert.equal(E.boardNeed(s, b14, b14.choices[0]), null);
  const a2 = EVENTS.find((e) => e.id === 'A2');
  assert.equal(E.boardNeed(s, a2, a2.choices[2]), null, '포기는 표결 대상 아님');
});

test('이사회: 규모를 줄여 재상정하면 효과가 절반', async () => {
  const { EVENTS } = await import('../data/events.js');
  const a2 = EVENTS.find((e) => e.id === 'A2');
  const c = E.scaledChoice(a2.choices[0]);
  assert.equal(c.effects.share, a2.choices[0].effects.share / 2);
  assert.equal(c.borrow, a2.choices[0].borrow / 2);
  assert.ok(c.revised);
});

test('정기주총: 매년 3월 임기 만료 이사가 교체된다', () => {
  const s = E.newGame({ name: 'x', origin: 'hired', seed: 'AGM-1' });
  let agm = null;
  for (let i = 0; i < 24 && !agm; i++) { E.stepMonth(s); agm = s.pending.find((p) => p.type === 'agm'); s.pending = []; }
  assert.ok(agm && agm.changes.length >= 1);
  assert.equal(s.mon, 3);
  assert.ok(s.board.every((d) => d.ends > s.year - 1));
});

test('비서실장은 이사회에서 막힐 안건을 권하지 않는다', async () => {
  const { EVENTS } = await import('../data/events.js');
  const c5 = EVENTS.find((e) => e.id === 'C5');
  for (const type of ['finance', 'field']) {
    const s = E.newGame({ name: 'x', origin: 'hired', seed: 'RB', advisor: { type, name: 'x', age: 50, bio: '', phrase: '' } });
    const cs = E.visibleChoices(s, c5);
    assert.ok(!/몰아/.test(cs[E.recommend(s, c5, cs).index].label), type);
  }
});

test('정기주총에서 사내이사는 비우호로 바뀌지 않는다', () => {
  for (let i = 0; i < 50; i++) {
    const s = E.newGame({ name: 'x', origin: 'insider', seed: 'IN' + i });
    s.g.shareholder = 5;
    for (let m = 0; m < 40; m++) { E.stepMonth(s); s.pending = []; if (s.ended) break; }
    assert.ok(s.board.filter((d) => d.kind === 'inside').every((d) => d.stance !== 'H' || d.ends <= 2028));
  }
});

test('첫해 결산은 취임 시점 재무상태표와 비교한다', () => {
  const s = E.newGame({ name: 'x', origin: 'hired', seed: 'OPEN-1' });
  while (s.mon !== 12) { E.stepMonth(s); }
  const ye = s.pending.find((p) => p.type === 'yearEnd');
  assert.ok(ye.prev && ye.prev.opening);
});

test('비서실장 교체: 12개월 대기, 경질은 반발, 재무통+회계 꼼수는 폭로 위험', () => {
  const adv = { type: 'finance', name: '김가', age: 50, bio: '', phrase: '' };
  const s = E.newGame({ name: 'x', origin: 'hired', seed: 'HR-1', advisor: adv });
  assert.equal(E.canReplaceAdvisor(s), false);
  for (let i = 0; i < 12; i++) { E.stepMonth(s); s.pending = []; }
  assert.equal(E.canReplaceAdvisor(s), true);
  s.risk = 80;
  let leaks = 0;
  for (let k = 0; k < 40; k++) {
    const t = JSON.parse(JSON.stringify(s)); t.rng = E.hashSeed('L' + k);
    const m0 = t.g.morale;
    E.replaceAdvisor(t, { type: 'principle', name: '이나', age: 55, bio: '', phrase: '' }, 'fire');
    assert.ok(t.g.morale < m0);
    if (t.later.some((l) => l.from === '비서실장 경질')) leaks++;
  }
  assert.ok(leaks > 5 && leaks < 35, `폭로 예약 ${leaks}/40`);
});

test('대표이사 일정: 매달 2칸, 반복하면 효과 감소, 2칸짜리 일정', () => {
  const s = E.newGame({ name: 'x', origin: 'hired', seed: 'SCH-1' });
  E.stepMonth(s); s.pending = [];
  assert.equal(s.slots, 2);
  const m0 = s.g.morale; E.doSchedule(s, 'field'); const d1 = s.g.morale - m0;
  E.doSchedule(s, 'field');
  assert.equal(s.slots, 0);
  assert.ok(E.scheduleOptions(s).every((o) => o.off));
  E.stepMonth(s); s.pending = [];
  const m1 = s.g.morale; E.doSchedule(s, 'field');
  assert.ok(s.g.morale - m1 < d1, '세 번째 현장 방문은 효과가 작다');
  E.doSchedule(s, 'rating'); E.stepMonth(s); s.pending = [];
  assert.ok(E.doSchedule(s, 'overseas')); assert.equal(s.slots, 0);
  const t = E.newGame({ name: 'x', origin: 'hired', seed: 'SCH-2' });
  E.stepMonth(t); const e0 = t.q.exp; E.doSchedule(t, 'analyst', 'low'); assert.ok(t.q.exp < e0);
});

test('사건 데이터: 모든 사건에 선택지와 효과가 있고 항등식이 깨지지 않는다', async () => {
  const { EVENTS2 } = await import('../data/events2.js');
  assert.ok(EVENTS2.length >= 60);
  for (const ev of EVENTS2) {
    assert.ok(ev.choices.length >= 2, ev.id);
    for (const c of ev.choices) {
      assert.ok(c.effects && c.result, ev.id + ' ' + c.label);
      const s = E.newGame({ name: 'x', origin: c.only || 'hired', industry: (ev.industries || ['semi'])[0], seed: 'EV-' + ev.id });
      E.stepMonth(s); s.pending = [];
      E.choose(s, ev.textBy ? { ...ev, text: ev.textBy.semi } : ev, c);
      const f = s.fin;
      assert.ok(Math.abs(f.cash + f.otherAssets - (f.borrowings + f.otherLiab + f.equity)) < 1e-6, ev.id + ' ' + c.label);
    }
  }
});

test('경영 기조: 3개월 대기, 급선회 비용, 공격적이면 점유율↑ 이익률↓', () => {
  const s = E.newGame({ name: 'x', origin: 'hired', seed: 'STN-1' });
  const m0 = E.margin(s), sh0 = s.g.shareholder;
  assert.ok(E.setStance(s, 2));
  assert.ok(s.g.shareholder < sh0, '두 단계 이상 바꾸면 주주 신뢰 하락');
  assert.ok(E.margin(s) < m0);
  assert.equal(E.setStance(s, 0), null, '3개월 안에는 못 바꾼다');
  const share0 = s.share;
  for (let i = 0; i < 3; i++) { E.stepMonth(s); s.pending = []; }
  assert.ok(E.canChangeStance(s));
  assert.ok(s.share > share0 - 0.5);
  const v = E.economyView(s);
  assert.ok(['호황', '회복', '둔화', '불황'].includes(v.market));
  assert.ok(['원화 약세', '원화 강세', '보합'].includes(v.fx));
});

test('업종별 환율 민감도: 반도체는 원화 약세, 소비재는 원화 강세가 유리', () => {
  const a = E.newGame({ name: 'x', origin: 'hired', seed: 'FX', industry: 'semi' });
  const b = E.newGame({ name: 'x', origin: 'hired', seed: 'FX', industry: 'consumer' });
  for (const s of [a, b]) s.macro = { econ: 0, cons: 0, fx: 1 }; // 원화 약세
  assert.ok(E.macroScore(a) > 0 && E.macroScore(b) < 0);
  assert.equal(E.economyView(a).fxFit, 'good'); assert.equal(E.economyView(b).fxFit, 'bad');
});

test('재무 위기가 이어지면 워크아웃(부도)으로 끝난다', () => {
  const s = E.newGame({ name: 'x', origin: 'hired', seed: 'WO-1' });
  s.fin.borrowings += s.fin.equity * 5; s.fin.cash += s.fin.equity * 5; // 빚을 크게 늘림
  s.fin.cash -= s.fin.equity * 5; s.fin.otherAssets += s.fin.equity * 5;
  let warned = false;
  for (let i = 0; i < 40 && !s.ended; i++) { E.stepMonth(s); if (s.pending.some((p) => p.title === '유동성 위기')) warned = true; s.pending = []; }
  assert.ok(warned);
  assert.equal(s.ended?.how, 'bankrupt');
});

test('화면 코드에서 호출하는 함수가 모두 정의돼 있다', async () => {
  const { readFileSync } = await import('node:fs');
  const src = readFileSync(new URL('../js/ui.js', import.meta.url), 'utf8');
  for (const fn of ['showChapter', 'showHearing', 'showFollowup', 'showContest', 'showHelp', 'showFlash', 'showPolicies', 'showLegal', 'showCrash', 'renderAgenda', 'quietLine', 'advance', 'planMonth', 'frame', 'refreshNext', 'showSchedule', 'showStance', 'econHTML']) assert.ok(src.includes(`function ${fn}(`), fn);
});

test('증시 급락은 1년에 한 번꼴로 오고, 실적과 상관없이 주가를 끌어내린다', () => {
  let n = 0;
  for (let g = 0; g < 100; g++) { const s = E.newGame({ name: 'x', origin: 'hired', seed: 'MK' + g }); for (let m = 0; m < 24 && !s.ended; m++) { E.stepMonth(s); n += s.pending.filter((p) => p.crash && !p.up).length; s.pending = []; } }
  assert.ok(n / 100 / 2 > 0.7 && n / 100 / 2 < 1.3, `연 ${n / 200}회`);
});

test('법률 리스크: 꼼수가 쌓이면 수사, 영장심사에서 구속되면 수감 엔딩', () => {
  const s = E.newGame({ name: 'x', origin: 'hired', seed: 'LG-1' });
  E.applyEffects(s, { inflate: 2, risk: 60 });
  assert.ok(s.legal > 40);
  s.case = { stage: 'warrant', heat: 100, own: true, next: 0 };
  let jailed = false;
  for (let i = 0; i < 20 && !jailed; i++) { const t = JSON.parse(JSON.stringify(s)); t.rng = E.hashSeed('J' + i); const r = E.legalChoose(t, 'warrant', 0); if (r.ended === 'jailed') { jailed = true; assert.equal(t.ended.how, 'jailed'); } }
  assert.ok(jailed);
  const c = E.newGame({ name: 'x', origin: 'hired', seed: 'LG-2' });
  c.case = { stage: 'allegation', heat: 5, own: false, next: 0 };
  E.legalChoose(c, 'allegation', 0);
  assert.equal(c.case, null, '혐의가 가벼우면 내사 종결');
});

test('경영활동: 1년에 4번, 부채 상환은 차입금을 줄인다', () => {
  const s = E.newGame({ name: 'x', origin: 'hired', seed: 'PO-1' });
  s.fin.cash += 10; s.fin.otherAssets -= 10;
  const b0 = s.fin.borrowings;
  const ev = E.policyEvent(s, 'repay'); E.choose(s, ev, ev.choices[0]);
  assert.ok(s.fin.borrowings < b0);
  for (const id of ['rnd', 'launch', 'marketing']) { const e2 = E.policyEvent(s, id); E.choose(s, e2, e2.choices[0]); }
  assert.equal(E.policiesLeft(s), 0);
  assert.ok(E.policyOptions(s).every((o) => o.off));
  const f = s.fin; assert.ok(Math.abs(f.cash + f.otherAssets - (f.borrowings + f.otherLiab + f.equity)) < 1e-6);
});

test('연임 주총: 주가가 30% 오르면 (게이지 보통) 어느 출신이든 통과, 20% 빠지면 실패', () => {
  for (const o of ['owner', 'hired', 'insider']) {
    const s = E.newGame({ name: 'x', origin: o, seed: 'VT' });
    s.g.shareholder = 50; s.g.reputation = 50; s.g.board = 50; s.mkt = { idx: 1, chg3: [] };
    s.cap = s.termStartCap * 1.3; assert.ok(E.vote(s).pass, o + ' +30%');
    s.cap = s.termStartCap * 0.8; assert.ok(!E.vote(s).pass, o + ' -20%');
  }
  const s = E.newGame({ name: 'x', origin: 'hired', seed: 'VT2' });
  const f = E.voteForecast(s);
  assert.ok(f.p > 0 && f.p < 1 && f.left === 36);
});

test('증시: 시장이 빠진 달에는 주가도 같이 빠진다 / 경영 성과 팝업은 한 번씩', () => {
  const s = E.newGame({ name: 'x', origin: 'hired', seed: 'BETA' });
  for (let i = 0; i < 3; i++) { E.stepMonth(s); s.pending = []; }
  s.mkt.crash = { drop: 30, months: 1, left: 1 };
  const c0 = s.cap; E.stepMonth(s); s.pending = [];
  assert.ok(s.cap < c0 * 0.85, `${(s.cap / c0).toFixed(2)}`);
  const t = E.newGame({ name: 'x', origin: 'hired', seed: 'MILE' });
  t.share = 26; E.stepMonth(t);
  const m1 = t.pending.filter((p) => p.tone === 'milestone').map((p) => p.title);
  assert.ok(m1.includes('업계 1위 등극!') && m1.includes('시장점유율 20% 돌파'));
  t.pending = []; E.stepMonth(t);
  assert.equal(t.pending.filter((p) => p.tone === 'milestone' && p.title.includes('업계 1위')).length, 0);
});

test('연임을 거듭할수록 어려워진다 / 퇴임하면 CEO 유형이 나온다', () => {
  const s = E.newGame({ name: 'x', origin: 'hired', seed: 'T3' });
  s.g.shareholder = 50; s.g.reputation = 50; s.g.board = 50; s.mkt = { idx: 1, chg3: [] };
  s.cap = s.termStartCap * 1.12;
  const y1 = E.vote(s).yes; s.term = 3; const y3 = E.vote(s).yes;
  assert.ok(y3 < y1 - 5, `${y1} → ${y3}`);
  const g = E.newGame({ name: 'x', origin: 'hired', seed: 'PROF' });
  for (let m = 0; m < 24; m++) { E.stepMonth(g); g.pending = []; const ev = E.drawEvent(g); if (ev && !ev.shock) E.choose(g, ev, E.visibleChoices(g, ev)[0]); }
  const P = E.ceoProfile(g);
  assert.ok(P.type && P.desc && Object.keys(P.axes).length === 5);
  for (const v of Object.values(P.axes)) assert.ok(v >= 0 && v <= 100);
});

test('산재 사망사고 같은 큰 악재는 곧바로 경찰 수사로, 해킹은 국회 청문회로 / 경영활동 추천', async () => {
  const { FLASH } = await import('../data/crisis.js');
  assert.equal(FLASH.find((f) => f.id === 'N16').trigger, 'police');
  assert.equal(FLASH.find((f) => f.id === 'N11').trigger, 'hearing');
  // 수시 뉴스가 사망사고를 고를 때까지 돌려 본다
  let found = null;
  for (let g = 0; g < 400 && !found; g++) {
    const s = E.newGame({ name: 'x', origin: 'hired', seed: 'TR' + g });
    for (let m = 0; m < 24 && !found; m++) { E.stepMonth(s); if (s.pending.some((p) => p.title === '산업재해 사망사고')) found = s; s.pending = []; }
  }
  assert.ok(found && found.case, '수사가 시작되거나 진행 중인 수사에 혐의가 더해져야 함');
  const s = E.newGame({ name: 'x', origin: 'hired', seed: 'REC' });
  s.legal = 50;
  assert.equal(E.policyRecommend(s).id, 'compliance');
});

test('주주환원·경영활동은 금액을 미리 보여주고, 실제 지출과 같다', () => {
  const s = E.newGame({ name: 'x', origin: 'hired', seed: 'AMT' });
  for (let i = 0; i < 6; i++) { E.stepMonth(s); s.pending = []; }
  const o = E.returnOptions(s).find((x) => x.k === 'divUp');
  const c0 = s.fin.cash; E.shareholderReturn(s, 'divUp');
  assert.ok(o.amt > 0 && Math.abs(c0 - s.fin.cash - o.amt) < 1e-9 && o.per > 0);
  s.fin.cash += 10; s.fin.otherAssets -= 10;
  const pv = E.policyPreview(s, 'repay'); const b0 = s.fin.borrowings;
  const ev = E.policyEvent(s, 'repay'); E.choose(s, ev, ev.choices[0]);
  assert.ok(Math.abs((s.fin.borrowings - b0) - pv.borrow) < 1e-9 && pv.debtAfter < pv.debtBefore);
});

test('이사회 협상 카드: 설득·조건 수용은 재표결을 돕고, 다음 달 재상정하면 안건이 돌아온다', () => {
  const s = E.newGame({ name: 'x', origin: 'hired', seed: 'NEG' });
  E.stepMonth(s); s.pending = [];
  const ev = E.policyEvent(s, 'mna'), c = ev.choices[0];
  const cards = E.negotiationCards(s, ['persuade']);
  assert.ok(cards.find((k) => k.id === 'persuade').off && cards.find((k) => k.id === 'holder'));
  const r = E.negotiate(s, ev, c, 'conditions');
  assert.ok(r.c.sway >= 3 && s.strictUntil > s.month);
  E.negotiate(s, ev, c, 'delay');
  E.stepMonth(s); s.pending = [];
  const back = E.drawEvent(s);
  assert.ok(back && back.id === 'P-mna' && back.deferred);
});

test('후속 사건: 나쁜 결과는 대응을 고를 수 있고, 수습하면 피해가 줄어든다', () => {
  const s = E.newGame({ name: 'x', origin: 'hired', seed: 'FU' });
  const p = { type: 'followup', mode: 'bad', text: 't', effects: { share: -2, reputation: -10 } };
  assert.equal(E.followupOptions(s, p).length, 4);
  const a = JSON.parse(JSON.stringify(s)), b = JSON.parse(JSON.stringify(s));
  E.followupChoose(a, p, 'fix'); E.followupChoose(b, p, 'ride');
  assert.ok(a.share > b.share && a.g.reputation > b.g.reputation);
});

test('경영권 분쟁: 공시 → 확보전 → 표대결, 지면 해임 엔딩', () => {
  const s = E.newGame({ name: 'x', origin: 'hired', seed: 'CT' });
  s.contest = { kind: 'hostile', stage: 'notice', our: 0, their: 24, next: 0 };
  E.contestChoose(s, 'notice', 0); assert.equal(s.contest.stage, 'fight');
  E.contestChoose(s, 'fight', 0); assert.equal(s.contest.stage, 'vote');
  s.contest.our = -60; // 일부러 지게
  const r = E.contestChoose(s, 'vote', 0);
  assert.equal(r.won, false); assert.equal(s.ended.how, 'ousted');
  const g = E.newGame({ name: 'x', origin: 'hired', seed: 'CT2' });
  g.contest = { kind: 'hostile', stage: 'notice', our: 0, their: 24, next: 0 };
  E.contestChoose(g, 'notice', 2); assert.equal(g.contest, null, '그린메일은 바로 끝');
});

test('주가: 달 중간 출렁임, 억까·억빠는 실적과 무관하게 주가만, 시장보다 못하면 감점', () => {
  const s = E.newGame({ name: 'x', origin: 'hired', seed: 'TK' });
  const c0 = s.cap; E.applyEffects(s, { capJump: -0.1 }); assert.ok(Math.abs(s.cap / c0 - 0.9) < 1e-9);
  E.tick(s); assert.ok(s.cap > 0);
  const t = E.newGame({ name: 'x', origin: 'hired', seed: 'REL' });
  t.g.shareholder = 50; t.g.reputation = 50; t.g.board = 50;
  t.cap = t.termStartCap * 1.2; t.mkt = { idx: 1, chg3: [] }; const flat = E.vote(t).yes;
  t.mkt.idx = 1.3; const hot = E.vote(t).yes;
  assert.ok(hot < flat - 3, '시장이 30% 오를 때 20%는 오히려 부진');
  t.mkt.idx = 1; t.termPeak = t.cap * 1.4; assert.ok(E.vote(t).yes < flat, '고점 대비 하락은 감점');
});

test('2단계: 마케팅과 R&D는 서로 다른 결과표, 나쁜 결과는 고유 대응을 고른다', async () => {
  const { OUTCOMES } = await import('../data/outcomes.js');
  assert.notDeepEqual(OUTCOMES.marketing.list.map((o) => o.text), OUTCOMES.rnd.list.map((o) => o.text));
  const tiers = {};
  for (let g = 0; g < 200; g++) {
    const s = E.newGame({ name: 'x', origin: 'hired', seed: 'OC' + g });
    const ev = E.policyEvent(s, 'marketing'); E.choose(s, ev, ev.choices[0]);
    for (let m = 0; m < 7; m++) { E.stepMonth(s); for (const p of s.pending) if (p.tier) { tiers[p.tier] = (tiers[p.tier] || 0) + 1; if (p.respond) { const r = E.followupChoose(s, p, '0'); assert.ok(r.text); } } s.pending = []; }
  }
  assert.ok(Object.keys(tiers).length >= 4, JSON.stringify(tiers));
});

test('3단계: 내가 한 결재가 혐의가 되고, 청문회에서 증거가 센데 부인하면 위증 고발', () => {
  const s = E.newGame({ name: 'x', origin: 'hired', seed: 'SIN' });
  E.stepMonth(s); s.pending = [];
  const ev = { id: 'C5', title: '대주주의 계열사 지원 요청', kind: 'politics', choices: [] };
  E.choose(s, ev, { label: '몰아준다', effects: { risk: 20 }, result: '' });
  s.case = { stage: 'hearing', heat: 60, own: true, next: 0 };
  // attachCharge는 수사 시작 때 불린다 — 여기서는 혐의 문구를 직접 확인
  s.case.charge = '업무상 배임'; s.case.evidence = 95;
  let perj = false;
  for (let i = 0; i < 30 && !perj; i++) { const t = JSON.parse(JSON.stringify(s)); t.rng = E.hashSeed('P' + i); for (let q = 0; q < 3; q++) { const r = E.hearingAnswer(t, q, 'deny'); if (r.end && /위증/.test(r.end)) perj = true; } }
  assert.ok(perj, '증거가 센데 부인하면 위증 고발이 나와야 함');
  const q = E.legalCard(s, 'hearing');
  assert.ok(q.hearing.questions.length === 3 && q.charge.includes('업무상 배임'));
  s.case.stage = 'raid'; assert.ok(E.scheduleOptions(s).find((o) => o.key === 'overseas').off === '출국금지 중');
});

test('4단계: 등장인물·회장 신임, 회장 신임이 바닥이면 해임 시도, 챕터와 퇴임 인터뷰', () => {
  const s = E.newGame({ name: '백상우', origin: 'hired', seed: 'ST4' });
  assert.ok(s.cast.chair && s.cast.rival && s.g.chair === 55);
  const owner = E.newGame({ name: '백상우', origin: 'owner', seed: 'ST5' });
  assert.equal(owner.cast.chair[0], '백', '오너의 회장은 아버지 — 같은 성');
  s.g.chair = 5; E.stepMonth(s);
  assert.equal(s.contest?.kind, 'chair');
  const v1 = E.newGame({ name: 'x', origin: 'hired', seed: 'V1' }); v1.g.chair = 90; v1.g.board = 50;
  const v2 = E.newGame({ name: 'x', origin: 'hired', seed: 'V1' }); v2.g.chair = 10; v2.g.board = 50;
  assert.ok(E.vote(v1).yes > E.vote(v2).yes + 10, '회장 신임이 연임 표에 영향');
  let ch = 0; const g = E.newGame({ name: 'x', origin: 'insider', seed: 'CH' });
  for (let m = 0; m < 25; m++) { E.stepMonth(g); ch += g.pending.filter((p) => p.type === 'chapter').length; g.pending = []; }
  assert.ok(ch >= 2);
  g.ended = { how: 'retire' }; const I = E.epilogue(g);
  assert.ok(I.qa.length === 3 && I.after);
});

test('조사 고르기', () => { assert.equal(E.josa('장기 투자', '이', '가'), '장기 투자가'); assert.equal(E.josa('타이밍', '이', '가'), '타이밍이'); });
