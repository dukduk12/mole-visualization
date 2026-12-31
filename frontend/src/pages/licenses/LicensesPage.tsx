import { useEffect, useState } from 'react'
import { LanguageSwitch } from '../../shared/i18n/LanguageSwitch'
import { useT } from '../../shared/i18n/language'
import './LicensesPage.css'

type PackageLicense = {
  name: string
  version: string
  identifier?: string
  text?: string
}

const serverLicenses = [
  ['FastAPI', 'MIT', 'fastapi/fastapi/blob/master/LICENSE'],
  ['Gemmi', 'MPL-2.0', 'project-gemmi/gemmi/blob/master/LICENSE.txt'],
  ['Pydantic', 'MIT', 'pydantic/pydantic/blob/main/LICENSE'],
  ['PySCF', 'Apache-2.0', 'pyscf/pyscf/blob/master/LICENSE'],
  ['RDKit', 'BSD-3-Clause', 'rdkit/rdkit/blob/master/license.txt'],
  ['Uvicorn', 'BSD-3-Clause', 'Kludex/uvicorn/blob/main/LICENSE.md'],
  ['xTB', 'LGPL-3.0', 'grimme-lab/xtb/blob/main/COPYING'],
]

export default function LicensesPage() {
  const t = useT()
  const [packages, setPackages] = useState<PackageLicense[]>()
  const [failed, setFailed] = useState(false)
  const [query, setQuery] = useState('')

  useEffect(() => {
    const controller = new AbortController()
    fetch('/licenses/packages.json', { signal: controller.signal })
      .then(response => {
        if (!response.ok) throw new Error(response.statusText)
        return response.json()
      })
      .then(setPackages)
      .catch(() => { if (!controller.signal.aborted) setFailed(true) })
    return () => controller.abort()
  }, [])

  const matches = packages?.filter(pkg => pkg.name.toLowerCase().includes(query.trim().toLowerCase()))
  return (
    <main className="licenses">
      <header>
        <a href="/">← Mole Studio</a>
        <LanguageSwitch />
      </header>
      <h1>{t('Open Source Licenses', '오픈소스 라이선스')}</h1>
      <p>
        {t('Original Mole Studio code is licensed under MIT. Each third-party component retains its own license.',
          'Mole Studio 자체 코드에는 MIT 라이선스가 적용됩니다. 외부 구성 요소에는 각각의 라이선스가 적용됩니다.')}
      </p>
      <a href="/licenses/mole-studio.txt">{t('Mole Studio MIT License', 'Mole Studio MIT 라이선스')}</a>

      <h2>Ketcher</h2>
      <p>Copyright © 2021 EPAM Systems, Inc.</p>
      <div className="license-links">
        <a href="/licenses/ketcher/LICENSE.txt">Apache License 2.0</a>
        <a href="/licenses/ketcher/NOTICE.txt">Ketcher NOTICE</a>
      </div>

      <h2>{t('Server libraries and tools', '서버 라이브러리 및 도구')}</h2>
      <div className="license-links">
        <a href="/api/licenses">{t('Chemistry server notices', '화학 서버 고지문')}</a>
        <a href="/api/molecules/quantum/licenses">{t('Quantum server notices', '양자 계산 서버 고지문')}</a>
      </div>
      <div className="license-links">
        {serverLicenses.map(([name, license, path]) => (
          <a key={name} href={`https://github.com/${path}`}>{name} · {license} ↗</a>
        ))}
      </div>

      <h2>{t('Browser packages and fonts', '브라우저 패키지 및 글꼴')}</h2>
      {failed && <a href="/licenses/packages.json">{t('Open license data directly', '라이선스 데이터 직접 열기')}</a>}
      {!failed && !packages && <p role="status">{t('Loading…', '불러오는 중…')}</p>}
      {matches && <>
        <input type="search" value={query} onChange={event => setQuery(event.target.value)}
          aria-label={t('Search packages', '패키지 검색')} placeholder={t('Search packages', '패키지 검색')} />
        {matches.length === 0 && <p role="status">{t('No matching packages', '검색 결과가 없습니다.')}</p>}
        {matches.map(pkg => (
          <details key={`${pkg.name}@${pkg.version}`}>
            <summary>{pkg.name} {pkg.version} <small>{pkg.identifier}</small></summary>
            {pkg.text ? <pre>{pkg.text}</pre> : (
              <div className="license-links">
                <a href="/licenses/ketcher/LICENSE.txt">Apache License 2.0</a>
                <a href="/licenses/ketcher/NOTICE.txt">Ketcher NOTICE</a>
              </div>
            )}
          </details>
        ))}
      </>}
    </main>
  )
}
