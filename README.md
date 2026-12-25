# Mole Studio

SMILES로 분자를 불러오거나 2D 구조를 그리고, 분자 정보·반응 규칙·무기 3D 구조·분자 궤도를 살펴보는 로컬 화학 워크스페이스입니다. React/Ketcher 프론트엔드, RDKit 기반 FastAPI, GFN2-xTB 계산 서비스로 구성됩니다.

## 시작하기

```bash
docker compose up --build
```

- 앱: http://localhost:8081
- 일반 API 문서: http://localhost:8000/docs
- Quantum API 문서: http://localhost:8001/docs

브라우저 요청은 8081의 Nginx를 통해 각 API로 전달됩니다. Docker Desktop이 필요합니다. 종료는 `docker compose down`입니다. 서버 DB와 DB 볼륨은 없습니다.

## 현재 기능

| 영역 | 할 수 있는 일 | 해석할 때 주의할 점 |
| --- | --- | --- |
| Molecule / Editor | Ketcher로 2D 구조 편집, SMILES Load·복사, 원자 번호 대응, KET 파일 저장, 유기 분자 3D 보기 | 3D 보기는 RDKit이 예측한 컨포머 하나입니다. SMILES는 3D 구조나 결정 격자를 담지 않습니다. |
| Basic | 분자식, 분자량, 정확 질량, DBE, LogP, TPSA, 수소결합 공여체·수용체, PubChem IUPAC 이름 자동 조회 | 이름은 네트워크 조회 결과이며 구조 식별자가 맞을 때만 표시합니다. LogP·TPSA는 계산 지표입니다. |
| Structure | 고리·입체화학·작용기·Murcko 골격을 분류하고 해당 원자/결합을 강조. 유기 분자에는 QED 표시 | SMARTS 기반 작용기 분류는 선택한 정의에 따른 결과입니다. 상위 그룹과 하위 그룹은 별도 합산 대상이 아닙니다. QED는 약물성의 보증이 아닙니다. |
| Reaction | Reaction SMARTS/SMIRKS 입력과 2D 표시, 반응 중심 강조, 168개 규칙 탐색·검색·필터, 비슷한 규칙 로드, RXN 저장 | 규칙 적용은 그래프 변환입니다. 시약, 수율, 주생성물, 선택성을 실험적으로 예측하지 않습니다. |
| Rxn map | 작용기 49개와 연결 117개를 보여 주는 별도 지도. 선이나 작용기를 선택해 관련 규칙으로 이동. 인쇄용 SVG 제공 | 지도는 라이브러리 규칙의 관계를 요약합니다. 합성 가능성이나 경로 검증을 뜻하지 않습니다. |
| Inorganic | SMILES에서 이온 성분·금속·배위 결합 요약. XYZ/SDF/MOL2/CIF 파일로 3D 배위 형상, 배위수, 결합 거리·각도, 일부 이성질체·리간드 정보 표시 | XYZ와 CIF의 결합/이웃은 거리 기반으로 추정할 수 있습니다. 형상 적합도는 각도 비교이며 통계적 신뢰도가 아닙니다. SMILES만으로 고체 상이나 산화수를 확정하지 않습니다. |
| Quantum | 연결된 비금속 종의 GFN2-xTB 계산: 최적화 구조, HOMO/LUMO와 간격, 3D 궤도 표면, 원자별 Fukui 지수, 전하, 쌍극자·총에너지 | 기체상 반경험적 결과입니다. HOMO–LUMO 간격은 실험 광학 갭이나 고체 밴드갭이 아닙니다. 금속 착물·고체는 대상에서 제외합니다. |

편집기 상단 **Save**는 Molecule 모드에서 `.ket`, Reaction 모드에서 `.rxn` 파일을 다운로드합니다. SMIRKS 카드의 **Save**는 현재 규칙을 브라우저 `localStorage`에 저장합니다. Similar reactions의 행을 누르면 해당 규칙을 바로 로드합니다. `Rxn map` 링크를 누를 때 지도 페이지와 데이터를 불러옵니다.

반응 라이브러리의 168개 예시는 테스트에서 RDKit 규칙으로 실행합니다. 반응 설명과 참고 링크는 **유형과 예시를 이해하는 자료**이며 임의의 기질에 대한 생성물·조건의 보증은 아닙니다. 맞지 않는 기질에도 규칙이 적용될 수 있어 카드의 제한 설명을 함께 봐야 합니다.

QED 표시 여부는 유기 탄소와 금속·분리된 조각을 기준으로 한 UI 필터입니다. 용매나 쯔비터이온에도 값이 보일 수 있으므로 약물 후보 판정으로 해석하지 마세요.

편집기 상단 `3D view`는 연결된 유기 분자에서만 활성화되며 RDKit ETKDGv3와 가능한 경우 MMFF94/UFF로 컨포머 하나를 생성합니다. 이는 실험 구조나 최저 에너지 구조의 보증이 아닙니다. **Quantum** 탭의 `Calculate 3D orbitals`는 별도 xTB 계산이며 단일 연결 종·비금속·원자 수·홀전자 수 조건을 먼저 확인합니다. 사전 확인은 계산 수렴을 보장하지 않습니다.

## 직접 확인할 입력

| 이름 | SMILES / 입력 | 확인할 내용 |
| --- | --- | --- |
| 아세트아미노펜 | `CC(=O)Nc1ccc(O)cc1` | Phenol 1, Amide 1, Carbonyl 1, 방향족 고리 1. Phenol을 일반 Hydroxyl로, Amide를 Amine으로 중복 계산하지 않습니다. |
| 에탄올 | `CCO` | 편집기의 `3D view`가 활성화되고 원자·결합을 회전해 볼 수 있습니다. |
| 아세토페논 | `CC(=O)c1ccccc1` | Ketone 1, Carbonyl 1, 방향족 고리 1, DBE 5. |
| DMSO | `CS(C)=O` | Sulfoxide 1, Sulfone/Thioether 0. DBE는 지원 원소 범위 밖이므로 표시하지 않습니다. |
| 글리신 쯔비터이온 | `[NH3+]CC(=O)[O-]` | Carboxylate 1, Carboxylic acid 0. 전체 형식전하 0과 내부 전하의 존재는 구분합니다. |
| 피리딘 | `c1ccncc1` | 방향족 헤테로고리 1, Amine 0. |
| 염화나트륨 | `[Na+].[Cl-]` | Inorganic에서 이온 성분 2개, 순전하 0. SMILES만으로 결정 구조를 표시하지 않습니다. |
| 배위 구조 | Inorganic의 `CoN₆`, `Pt complex`, `NaCl crystal` 예시 | 각각 XYZ, SDF, CIF 입력의 3D 시각화와 형상·거리 정보를 확인합니다. 예시는 이상화된 구조입니다. |
| 물 | `O` | Quantum에서 궤도 계산 흐름 확인. 결과값은 xTB 버전과 설정에 따라 달라질 수 있습니다. |

위 유기 분자 예시는 API 단위 테스트로 분자식, DBE, 분류, 작용기 강조와 3D 좌표 생성을 검사합니다. 염화나트륨과 3D 파일 형식은 별도 무기 테스트에서 검사합니다.

## 로컬 개발과 테스트

```bash
# frontend/
npm ci
npm run dev
npm run build
npm run lint

# backend/ (별도 터미널)
pip install -r requirements-dev.txt
python -m unittest discover -s tests
uvicorn app.main:app --port 8000 --reload

# backend/ (Quantum API, 별도 터미널)
uvicorn app.quantum.main:app --port 8001 --reload
```

로컬 Quantum 실계산에는 별도 xTB 실행 파일이 필요합니다. 테스트의 xTB 실계산 사례는 실행 파일이 없으면 건너뛰며, 나머지 Quantum API 테스트는 가짜 계산기로 입력 검증과 응답 처리를 검사합니다. 프론트엔드 Vite는 Quantum 요청을 8001로, 그 밖의 API를 8000으로 프록시합니다.

## 코드와 데이터

- `frontend/src/pages`: 페이지 조립, `widgets`: 정보 패널, `features`: 편집·입력·필터, `entities/chemistry`: 타입과 API 클라이언트
- `backend/app/domain`: 데이터·포트·오류, `application`: 유스케이스, `infrastructure`: RDKit·구조 분석·외부 조회, `api`: HTTP 라우트
- `backend/app/quantum`: 별도 Quantum API. `backend/Dockerfile.quantum`에만 xTB와 PySCF를 설치
- `backend/app/domain/*.json`: 버전 관리되는 반응 규칙과 교육 자료. 사용자 DB가 아닙니다.

일반 API와 Quantum API는 별도 컨테이너입니다. Quantum 호출은 현재 동기식이며 작업 큐·결과 저장소가 없습니다. 공개 서비스용 인증, 사용량 제한, 작업 관리도 구현되어 있지 않습니다.

## 계산·데이터 출처

- [RDKit 분자 서술자](https://www.rdkit.org/docs/source/rdkit.Chem.Descriptors.html), [RDKit QED](https://www.rdkit.org/docs/source/rdkit.Chem.QED.html)
- [PubChem PUG REST](https://pubchem.ncbi.nlm.nih.gov/docs/pug-rest) — IUPAC 이름 조회
- [xTB 계산 속성](https://xtb-docs.readthedocs.io/en/latest/properties.html), [xTB 단일점 계산](https://xtb-docs.readthedocs.io/en/latest/sp.html)
- [Gemmi CIF 파서](https://gemmi.readthedocs.io/en/latest/cif.html)

앱의 반응별 출처는 Reaction library 상세 카드에서 확인할 수 있습니다.
