// 전체 기능 시뮬레이션: 이사회 표결·일정·경영 기조·달 중 결재(최대 2건)·주주환원·자금조달 포함
import * as E from '../js/engine.js';
const N = +process.argv[2] || 600;
const INDS = ['semi', 'auto', 'retail', 'it', 'consumer'];
const SCH = ['field', 'analyst', 'director', 'press', 'client', 'rating', 'gov'];
function play(seed, origin, industry, policy) {
  const adv = policy === 'random' ? E.makeCandidates(seed)[0] : { type: policy, name: 'x', age: 50, bio: '', phrase: '' };
  const s = E.newGame({ name: 'x', origin, seed, industry, advisor: adv });
  let first = null, restate = 0;
  const smart = policy !== 'random';
  for (let t = 0; t < 900 && !s.ended; t++) {
    // 경영 기조 (분기마다 검토)
    if (!process.env.NOSTANCE && t % 3 === 0 && (smart || E.rand(s) < 0.3)) E.setStance(s, smart ? E.suggestStance(s) : Math.floor(E.rand(s) * 5) - 2);
    // 이번 달 결재
    const [p1, p2] = s.term === 1 ? [0.6, 0.3] : [0.35, 0.12];
    const n = (E.rand(s) < p1) + (E.rand(s) < p2);
    for (let k = 0; k < n && !s.ended; k++) {
      const ev = E.drawEvent(s); if (!ev || ev.shock) continue;
      const cs = E.visibleChoices(s, ev);
      let idx = smart ? E.recommend(s, ev, cs).index : Math.floor(E.rand(s) * cs.length);
      let c = cs[idx];
      if (E.boardNeed(s, ev, c)) {
        const v = E.boardVote(s, ev, c);
        if (!v.pass) {
          E.boardReject(s, ev);
          const sc = E.scaledChoice(c); const v2 = E.boardNeed(s, ev, sc) ? E.boardVote(s, ev, sc) : { pass: true };
          if (v2.pass) c = sc; else { E.boardReject(s, ev); const alt = cs.filter((x) => !E.boardNeed(s, ev, x)); c = alt[0] || null; }
        }
      }
      if (c) E.choose(s, ev, c);
    }
    // 일정 2칸
    if (!process.env.NOSCH) for (let k = 0; k < 2; k++) { const o = E.scheduleOptions(s).filter((x) => !x.off && x.cost === 1); if (!o.length) break; const pick = smart ? o.find((x) => !x.tired) || o[0] : o[Math.floor(E.rand(s) * o.length)]; E.doSchedule(s, pick.key, smart ? 'low' : (E.rand(s) < 0.5 ? 'low' : 'high')); }
    // 경영활동 (1년 2번)
    if (!process.env.NOPOL && E.policiesLeft(s) > 0 && E.rand(s) < 0.25) {
      const opts = E.policyOptions(s).filter((o) => !o.off);
      let pick = null;
      if (smart) pick = (s.legal > 20 && opts.find((o) => o.id === 'compliance')) || (E.debtRatio(s) > E.ind(s).debtRatio * 1.2 && opts.find((o) => o.id === 'repay')) || opts.find((o) => o.id === 'rnd') || opts[0];
      else pick = opts[Math.floor(E.rand(s) * opts.length)];
      if (pick) { const ev = E.policyEvent(s, pick.id), c = ev.choices[0]; if (!E.boardNeed(s, ev, c) || E.boardVote(s, ev, c).pass) E.choose(s, ev, c); else E.boardReject(s, ev); }
    }
    for (let k = 0; k < 3; k++) E.tick(s); // 달 중간 출렁임
    E.stepMonth(s);
    while (s.pending.length && !s.ended) {
      const p = s.pending.shift();
      if (p.type === 'funding') { const o = E.fundingOptions(s); if (o.length) E.fund(s, smart ? (E.routinePick(s, 'funding', o.map((x) => x.id)) || o[0].id) : o[Math.floor(E.rand(s) * o.length)].id); }
      if (p.type === 'return') E.shareholderReturn(s, smart ? E.routinePick(s, 'return') : ['div', 'divUp', 'buyback', 'none'][Math.floor(E.rand(s) * 4)]);
      if (p.type === 'yearEnd' && p.restated) restate++;
      if (p.type === 'flash' || p.type === 'chapter') {}
      if (p.type === 'followup') E.followupChoose(s, p, smart ? (p.respond ? '0' : p.mode === 'fail' ? 'cut' : 'fix') : E.followupOptions(s, p)[Math.floor(E.rand(s) * E.followupOptions(s, p).length)].k);
      if (p.type === 'contest') E.contestChoose(s, p.stage, smart ? 0 : Math.floor(E.rand(s) * E.contestCard(s, p.stage).choices.length));
      if (p.type === 'legal' && p.stage === 'hearing') { for (let q = 0; q < 3 && s.case; q++) E.hearingAnswer(s, q, smart ? 'admit' : ['admit', 'deny', 'dunno', 'attack'][Math.floor(E.rand(s) * 4)]); continue; }
      if (p.type === 'legal') { const r = E.legalChoose(s, p.stage, smart ? ({ allegation: 0, raid: 0, hearing: 0, warrant: 1 }[p.stage] ?? 0) : Math.floor(E.rand(s) * (E.legalCard(s, p.stage).choices.length))); }
      if (p.type === 'ouster') { const v = E.ousterVote(s); if (v.pass) E.endGame(s, 'fired'); }
      if (p.type === 'vote') { const v = E.vote(s); if (first === null) { first = v.pass; globalThis.PC = (globalThis.PC || []); globalThis.PC.push([v.priceChg, s.g.shareholder, s.g.reputation, s.g.board]); } E.resolveVote(s, v); }
    }
  }
  return { first, how: s.ended?.how, best: s.bestRank, years: s.month / 12, restate };
}
const rows = {};
const add = (key, r) => { const o = rows[key] ||= { n: 0, pass: 0, bank: 0, fired: 0, yrs: 0, best: [] }; o.n++; o.pass += !!r.first; o.bank += r.how === 'bankrupt'; o.oust = (o.oust || 0) + (r.how === 'ousted'); o.jail = (o.jail || 0) + (r.how === 'jailed'); o.fired += r.how === 'fired'; o.yrs += r.years; o.best.push(r.best); };
for (const policy of (process.env.POL || 'random,finance,principle,field').split(',')) for (let i = 0; i < N; i++) {
  const ind = INDS[i % 5], origin = ['owner', 'hired', 'insider'][i % 3];
  const r = play(`F-${policy}-${i}`, origin, ind, policy);
  add('정책:' + policy, r); add('업종:' + ind, r); add('출신:' + origin, r);
}
const t = {};
for (const [k, o] of Object.entries(rows)) { o.best.sort((a, b) => a - b); t[k] = { '1기 연임%': (o.pass / o.n * 100).toFixed(0), '부도%': (o.bank / o.n * 100).toFixed(1), '해임%': (o.fired / o.n * 100).toFixed(1), '수감%': ((o.jail || 0) / o.n * 100).toFixed(1), '분쟁해임%': ((o.oust || 0) / o.n * 100).toFixed(1), '평균 재임(년)': (o.yrs / o.n).toFixed(1), '최고순위 중앙': o.best[o.n >> 1] }; }
console.table(t);

const pcs = (globalThis.PC || []).map((x) => x[0]).sort((a, b) => a - b);
const g = (i) => (globalThis.PC || []).map((x) => x[i]).sort((a, b) => a - b);
const q = (a, f) => a[Math.floor(a.length * f)];
console.log('1기 말 주가 변화(가중) 10/50/90%:', [0.1, 0.5, 0.9].map((f) => (q(pcs, f) * 100).toFixed(0) + '%').join(' / '), '| 주주신뢰 중앙', q(g(1), .5).toFixed(0), '평판', q(g(2), .5).toFixed(0), '이사회', q(g(3), .5).toFixed(0));
