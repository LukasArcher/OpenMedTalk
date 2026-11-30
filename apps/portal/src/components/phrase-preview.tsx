'use client';

import { useState } from 'react';

export function PhrasePreview({ danish, english, locale }: { danish: string; english: string; locale: 'da' | 'en' }) {
  const [language, setLanguage] = useState<'da' | 'en'>(locale === 'da' ? 'en' : 'da');
  return <section className="phrase-preview" aria-label={locale === 'da' ? 'Eksempel fra appen' : 'Example from the app'}>
    <div className="preview-header"><span>{language === 'da' ? 'Dansk' : 'English'}</span><span>OpenMedTalk</span></div>
    <p className="phrase" lang={language} aria-live="polite">{language === 'da' ? danish : english}</p>
    <button type="button" className="button secondary preview-toggle" onClick={() => setLanguage(language === 'da' ? 'en' : 'da')}>
      {language === 'da' ? 'English' : 'Dansk'}
    </button>
  </section>;
}
