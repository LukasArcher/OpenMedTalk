import Link from 'next/link';
import { notFound } from 'next/navigation';
import source from '../../../../docs/clinical/source-library-v0.2.draft.json';
import { content, isLocale } from '../../src/content';
import { PhrasePreview } from '../../src/components/phrase-preview';
import { repositoryUrl } from '../../src/components/site-shell';

export default async function HomePage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const t = content[locale];
  const example = source.items.find(item => item.id === 'intro_001');
  return <main id="main">
    <section className="opening wrap">
      <div className="opening-copy">
        <h1>{t.headline}</h1><p className="lead">{t.intro}</p>
        <div className="actions"><Link href={`/${locale}/join`} className="button primary">{t.contribute}</Link><a href={repositoryUrl} className="text-link">{t.viewSource}</a></div>
      </div>
      {example && <PhrasePreview locale={locale} danish={example.source.da.text} english={example.source.en.text} />}
    </section>
    <section id="about" className="principles-section">
      <div className="wrap"><h2>{t.principlesTitle}</h2>
        <dl className="principles">{t.principles.map(([title, description]) => <div key={title}><dt>{title}</dt><dd>{description}</dd></div>)}</dl>
      </div>
    </section>
    <section className="contribution-section wrap">
      <div><h2>{t.contributionTitle}</h2><p>{t.contributionText}</p><Link href={`/${locale}/join`} className="button primary">{t.contribute}</Link></div>
      <ol className="workflow">{t.workflow.map(([title, description]) => <li key={title}><h3>{title}</h3><p>{description}</p></li>)}</ol>
    </section>
    <aside className="limitation wrap"><p>{t.limitation}</p></aside>
  </main>;
}
