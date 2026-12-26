import type { MechanismClass, ReactionChanges, ReactionRule } from '../../entities/chemistry/api'
import koreanRules from '../../entities/chemistry/reactionRules.ko.json'
import { useLanguage, useT } from '../../shared/i18n/language'
import './ReactionLibraryDetail.css'

type Props = { rule: ReactionRule; mechanism?: MechanismClass; onLoad: () => void }

export function ReactionLibraryDetail({ rule, mechanism, onLoad }: Props) {
  const { language } = useLanguage()
  const t = useT()
  const korean = (koreanRules as Record<string, Record<string, string>>)[rule.id]
  const localized = (field: string, english: string) => language === 'ko' ? korean?.[field] ?? english : english
  return <div className="reaction-library-detail">
    <img src={`/api/reactions/${encodeURIComponent(rule.id)}/image`} alt={`${rule.name}: ${rule.example} gives ${rule.example_products}`} loading="lazy" />
    <div className="reaction-library-meta" aria-label="Reaction classification"><span>{rule.category}</span><span aria-hidden="true">·</span><span>{rule.stress}</span></div>
    <p className="reaction-library-description">{localized('description', rule.description)}</p>
    <div className="reaction-library-conditions"><strong>{t('Conditions','조건')}</strong><span>{localized('conditions', rule.conditions)}</span></div>
    <ChangeList changes={rule.changes} />
    {rule.caveat && <p className="reaction-caveat"><strong>{t('Limit','주의')}</strong> {localized('caveat', rule.caveat)}</p>}
    {mechanism && <div className="reaction-library-mechanism"><details className="reaction-knowledge"><summary>{t('Mechanism steps','기전 단계')}</summary><ol>{rule.mechanism.map((step, index) => <li key={index}>{localized(`step_${index}`,step.text)}</li>)}</ol></details><a href={`/reaction-map?mechanism=${encodeURIComponent(mechanism.id)}`} aria-label={`Open ${mechanism.title} guide`}>{t('Guide','기전 보기')} <svg viewBox="0 0 16 16" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M4 12 12 4M6 4h6v6" /></svg></a></div>}
    <div className="reaction-library-actions"><References rule={rule} /><button type="button" onClick={onLoad}>{t('Load reaction','반응 불러오기')}</button></div>
  </div>
}

function ChangeList({ changes }: { changes: ReactionChanges }) {
  const t = useT()
  const items = [...changes.broken.map(label => ['broken', 'Broken', label]), ...changes.formed.map(label => ['formed', 'Formed', label]), ...changes.changed.map(label => ['changed', 'Changed', label])]
  return items.length ? <div className="change-list">{items.map(([kind, title, label], index) => <span key={index} className={`change change-${kind}`}>{t(title,kind === 'broken' ? '끊어짐' : kind === 'formed' ? '생성됨' : '변화')} {label}</span>)}</div> : null
}

function References({ rule }: { rule: ReactionRule }) {
  const t = useT()
  const external = rule.source_url && !rule.source_url.includes('wikipedia.org')
  return <div className="reaction-references"><span>{t('References','참고 자료')}</span><div>{rule.textbook && <a href="https://www.cengage.com/c/organic-chemistry-9e-brown-iverson-anslyn-foote/9780357451861/" target="_blank" rel="noopener noreferrer" title="Publisher page; section citation is from the textbook">Brown 9e, §{rule.textbook} ↗</a>}{external && <a href={rule.source_url} target="_blank" rel="noopener noreferrer">{rule.source_title} ↗</a>}</div></div>
}
