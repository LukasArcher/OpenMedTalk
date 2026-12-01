import { mkdirSync, writeFileSync } from 'node:fs';
import { ui } from '../../packages/translations/ui';
import { patientText } from '../../packages/translations/patient';

mkdirSync('artifacts/ios-capture-flows', { recursive: true });
for (const locale of ['en', 'da'] as const) {
  const t = ui[locale];
  const autonym = locale === 'en' ? 'English' : 'Dansk';
  const question = patientText('thorax_001', 1, locale);
  const exact = (text: string) => '^' + text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '$';
  const tap = (text: string) => ({ tapOn: { text: exact(text) } });
  const capture = (name: string) => ({ takeScreenshot: { path: name } });
  const flow = [
    { launchApp: { clearState: true } },
    { extendedWaitUntil: { visible: { text: exact(ui.en.appLanguage) }, timeout: 30000 } },
    { scrollUntilVisible: {
      element: { text: exact(autonym) }, direction: 'UP',
      visibilityPercentage: 80, waitToSettleTimeoutMs: 500, timeout: 30000,
    } },
    tap(autonym), tap(t.continue), tap(t.light), tap(t.continue), tap(t.done),
    { assertVisible: t.patientLanguage }, capture('01-languages'),
    tap(t.settings), { assertVisible: t.privacyPolicy }, capture('02-settings'),
    tap(t.privacyPolicy), capture('03-privacy'), tap(t.back), tap(t.back),
    tap(t.search), { inputText: autonym }, { hideKeyboard: {} },
    { tapOn: { text: '.* — ' + autonym } },
    tap(t.yes), tap(t.continue),
    { assertVisible: t.categories }, capture('04-topics'),
    tap(t.search), { tapOn: { text: exact(t.search), index: 1 } }, { inputText: question },
    { hideKeyboard: {} }, tap(question),
    { assertVisible: { id: 'patient-question' } }, capture('05-question'),
    tap(t.no), tap(t.log), tap(t.all), capture('06-log'),
  ];
  writeFileSync(`artifacts/ios-capture-flows/${locale}.yaml`,
    'appId: org.openmedtalk.app\n---\n' + JSON.stringify(flow, null, 2) + '\n');
}
