import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { privacyContact, privacyPolicy } from '../packages/legal/privacy';

const output = 'artifacts/privacy-site';
const escape = (text: string) => text.replace(/[&<>"']/g, character =>
  ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[character]!);
mkdirSync(output, { recursive: true });
for (const locale of ['en', 'da'] as const) {
  const policy = privacyPolicy[locale];
  const html = `<!doctype html><html lang="${locale}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${policy.title} | OpenMedTalk</title><style>
*{box-sizing:border-box}body{margin:0;background:#fff;color:#192328;font:17px/1.65 -apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,Arial,sans-serif}a{color:#08766f;text-underline-offset:4px}a:focus-visible{outline:3px solid #08766f;outline-offset:5px}::selection{background:#a9dad2}header,main,footer{width:min(760px,calc(100% - 40px));margin:auto}header{display:flex;justify-content:space-between;align-items:center;gap:24px;padding:32px 0;border-bottom:1px solid #e2e5e7}header img{width:min(240px,50vw);height:auto}nav{display:flex;gap:20px}nav a{display:inline-flex;align-items:center;min-height:48px}main{padding:48px 0 64px}h1{font-size:clamp(2rem,6vw,3rem);line-height:1.15;letter-spacing:-.025em;margin:0 0 24px}h2{font-size:1.4rem;line-height:1.3;margin:40px 0 12px}p{margin:0 0 20px}time{color:#526169}address{font-style:normal;margin-top:40px;overflow-wrap:anywhere}footer{padding:24px 0;border-top:1px solid #e2e5e7;color:#526169;font-size:14px}@media(max-width:480px){header{flex-wrap:wrap;padding:20px 0}main{padding-top:32px}}
</style></head><body><header><img src="/brand.svg" alt="OpenMedTalk"><nav aria-label="${locale === 'da' ? 'Sprog' : 'Language'}"><a href="/da/privacy" lang="da">Dansk</a><a href="/en/privacy" lang="en">English</a></nav></header><main><h1>${policy.title}</h1><p><time datetime="2026-11-30">${policy.updated}</time></p><p>${escape(policy.scope)}</p>${policy.sections.map(section => `<section><h2>${escape(section.title)}</h2><p>${escape(section.text)}</p></section>`).join('')}<address><p>${escape(privacyContact.name)}<br><a href="mailto:${privacyContact.email}">${privacyContact.email}</a></p></address></main><footer>OpenMedTalk · Clinical communication without barriers</footer></body></html>`;
  mkdirSync(`${output}/${locale}/privacy`, { recursive: true });
  writeFileSync(`${output}/${locale}/privacy/index.html`, html);
  if (locale === 'en') writeFileSync(`${output}/index.html`, html);
}
writeFileSync(`${output}/brand.svg`, readFileSync('assets/brand/lockup.svg'));
writeFileSync(`${output}/vercel.json`, JSON.stringify({
  cleanUrls: true,
  headers: [{ source: '/(.*)', headers: [
    { key: 'X-Content-Type-Options', value: 'nosniff' },
    { key: 'X-Frame-Options', value: 'DENY' },
    { key: 'Referrer-Policy', value: 'no-referrer' },
    { key: 'Content-Security-Policy', value: "default-src 'none'; img-src 'self'; style-src 'unsafe-inline'; base-uri 'none'; frame-ancestors 'none'; form-action 'none'" },
  ] }],
}, null, 2));
console.log('Built static Danish/English mobile privacy site; no editorial service or credentials.');
