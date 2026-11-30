import { expect,it } from 'vitest';
import { alternatePage } from '../apps/portal/src/alternate-page';
it('preserves only review context while changing the interface language',()=>{
  expect(alternatePage('/da/account/reviewer','language=kl&queue=control&after=intro_001&token=private','en')).toBe('/en/account/reviewer?language=kl&queue=control&after=intro_001');
  expect(alternatePage('/en/account/review/ar','item=intro_001&queue=proposals','da')).toBe('/da/account/review/ar?item=intro_001&queue=proposals');
  expect(alternatePage('/da/auth/sign-in','token=private&item=intro_001','en')).toBe('/en/auth/sign-in');
});
