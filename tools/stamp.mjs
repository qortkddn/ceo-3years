// 배포 전 실행: 모든 파일 주소에 같은 버전 번호를 붙여, 휴대폰이 예전 파일을 쓰지 않게 한다
// 사용: node tools/stamp.mjs 20261220b
import { readFileSync, writeFileSync } from 'node:fs';
const v = process.argv[2];
if (!v) { console.error('버전을 적어 주세요'); process.exit(1); }
const files = ['index.html', 'js/ui.js', 'js/engine.js'];
for (const f of files) {
  const s = readFileSync(f, 'utf8')
    .replace(/((?:src|href)="(?:js|css)\/[\w-]+\.(?:js|css))(?:\?v=[\w-]+)?"/g, `$1?v=${v}"`)
    .replace(/(from '\.{1,2}\/[\w/-]+\.js)(?:\?v=[\w-]+)?'/g, `$1?v=${v}'`);
  writeFileSync(f, s);
}
console.log('버전', v);
