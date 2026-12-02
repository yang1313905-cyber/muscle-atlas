import { BookMarked, ExternalLink, ShieldAlert } from 'lucide-react';
import { getDataSourcesInfo } from '../core/engine';

export function SourcesDisclaimerSection() {
  const info = getDataSourcesInfo();

  return (
    <section
      id="sources-disclaimer"
      className="sources-section"
      aria-labelledby="sources-disclaimer-title"
    >
      <div className="sources-card">
        <div className="sources-header">
          <div className="sources-title-wrap">
            <BookMarked size={18} color="var(--accent-primary)" />
            <h2 id="sources-disclaimer-title" className="sources-title">
              {info.moduleTitle}
            </h2>
          </div>
          <span className="meta-pill">{info.updatedNote}</span>
        </div>

        <p className="sources-intro">{info.intro}</p>

        <div className="sources-grid">
          {info.sources.map((src) => (
            <article key={src.id} className="source-item-card">
              <div className="source-item-top">
                <span className="source-badge">{src.badge}</span>
                <span className="source-coverage">{src.coverage}</span>
              </div>
              <h3 className="source-item-title">{src.title}</h3>
              <p className="source-item-detail">{src.detail}</p>
              {src.url && (
                <a
                  href={src.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="source-link"
                >
                  <ExternalLink size={13} />
                  <span>访问参考空间：{src.url}</span>
                </a>
              )}
            </article>
          ))}
        </div>

        <div className="disclaimer-panel" role="note" aria-label={info.disclaimerTitle}>
          <div className="disclaimer-head">
            <ShieldAlert size={16} color="var(--accent-secondary)" />
            <h3>{info.disclaimerTitle}</h3>
          </div>
          <ul className="disclaimer-list">
            {info.disclaimers.map((line, idx) => (
              <li key={idx}>{line}</li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}
