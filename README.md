# Mole Studio

**v1.0.0** · 분자 구조를 그리고, 그 구조에서 바로 화학 정보를 탐색하는 웹 워크스페이스

Mole Studio는 2D 분자 편집기와 화학 분석 도구를 한 화면에 연결한 개인 프로젝트입니다. 구조를 그리거나 SMILES를 불러오면 물성·작용기·입체화학을 확인하고, 반응 규칙과 기전을 탐색할 수 있습니다. 무기 구조 파일의 배위 형상과 비금속 분자의 양자 계산 결과도 시각화합니다. 분자 구조를 **입력 → 계산 → 그림에서 확인**하는 흐름으로 살펴보는 것이 목적입니다.

## 주요 기능

| 영역 | 할 수 있는 일 |
| --- | --- |
| Editor | Ketcher로 2D 구조를 그리고 SMILES로 불러오기, SMILES 순서에 맞춘 원자 번호 보기, KET·RXN 저장 |
| Molecule information | RDKit으로 분자식·질량·DBE·LogP·TPSA, 고리·입체화학·작용기·골격 분석. 항목을 누르면 해당 원자나 결합 강조 |
| Reaction | SMIRKS 규칙을 그리기와 연결하고 반응 중심 표시. 168개 규칙을 검색·필터하고 비슷한 규칙 탐색 |
| Rxn map | 작용기 사이의 변화와 대표 기전의 전자 이동을 지도·애니메이션으로 탐색 |
| Inorganic | XYZ·SDF·MOL2·CIF 파일의 3D 구조를 보고 금속의 배위수·형상·결합 거리와 각도 확인 |
| Quantum | GFN2-xTB로 비금속 분자의 HOMO/LUMO, 궤도 표면, Fukui 지수·전하·쌍극자 계산 |

Basic의 IUPAC 이름은 PubChem에서 자동 조회합니다. 화면 언어는 한국어와 영어를 전환할 수 있고 선택값은 브라우저에 저장됩니다.

![Mole Studio의 분자 편집기와 정보 패널](assets/mole-studio-v1.png)

## 사용 흐름

1. `Mol`에서 구조를 그리거나 SMILES를 입력하고 **Load**를 누릅니다.
2. `Basic`에서 물성을 보고, `Structure`에서 작용기나 고리를 선택해 편집기의 원자·결합과 연결해 봅니다.
3. `Rxn`에서 SMIRKS를 입력하거나 라이브러리 규칙을 선택합니다. `Rxn map`에서는 작용기 변화와 기전을 살펴봅니다.
4. 구조 파일이 있다면 `Inorganic`에서 3D 배위를 확인하고, 지원되는 비금속 분자는 `Quantum` 계산을 실행합니다.

빠르게 시험할 입력: 아스피린 `CC(=O)Oc1ccccc1C(=O)O`, 아세트아미노펜 `CC(=O)Nc1ccc(O)cc1`, 염화나트륨 `[Na+].[Cl-]`, Quantum의 물 `O`. 무기 3D 파일 예시는 Inorganic 탭에서 불러올 수 있습니다.

## 기술 구성

| 계층 | 기술과 역할 |
| --- | --- |
| 프론트엔드 | React, TypeScript, Vite, Ketcher, 3Dmol.js. `pages`·`widgets`·`features`·`entities`로 UI 구성 |
| 일반 API | FastAPI, RDKit, Gemmi. 분자 물성·반응 규칙·무기 구조를 처리하며 `domain`·`application`·`infrastructure`·`api`로 분리 |
| Quantum API | 별도 FastAPI 서비스에서 xTB와 PySCF로 궤도 계산 및 3D 표시용 데이터 생성 |
| 실행·데이터 | Docker Compose와 Nginx. 반응 규칙은 버전 관리되는 JSON, 사용자 규칙과 언어 설정은 브라우저 `localStorage`에 저장. 서버 DB는 없음 |

일반 API와 Quantum API는 별도 컨테이너입니다. 브라우저의 `/api` 요청은 Nginx가 해당 서비스로 전달합니다.

## 로컬 실행

Docker Desktop을 켠 뒤 저장소 루트에서 실행합니다.

```bash
docker compose up -d --build
```

- 앱: http://localhost:8081
- 일반 API 문서: http://localhost:8000/docs
- Quantum API 문서: http://localhost:8001/docs

호스트의 8000 포트를 다른 앱이 사용 중이면 Compose override로 백엔드의 **호스트 포트만** 변경할 수 있습니다. 종료 명령은 `docker compose down`입니다.

## 개발·검증

```bash
# frontend/
npm ci
npm run lint
npm run build

# backend/
pip install -r requirements-dev.txt
python -m unittest discover -s tests
```

로컬에서 Quantum 실계산을 하려면 xTB 실행 파일이 필요합니다. Docker Quantum 이미지에는 xTB가 포함됩니다. 테스트의 실계산 사례는 xTB가 없으면 건너뜁니다.

작업은 `develop`에서 기능 브랜치를 만들어 진행하고, CI가 통과한 PR을 `develop`에 병합합니다. `main`은 배포용 브랜치로 둡니다.

## 해석 범위

- 반응 규칙과 기전 애니메이션은 학습용 구조 변화입니다. 수율, 주생성물, 반응 조건별 선택성을 예측하지 않습니다.
- 배위 형상은 입력 구조의 결합·거리·각도에 의존합니다. SMILES만으로 결정 구조나 산화수를 확정하지 않습니다.
- Quantum 결과는 기체상 GFN2-xTB 계산입니다. HOMO–LUMO 간격을 실험 광학 갭이나 고체 밴드갭으로 해석하면 안 됩니다.

계산과 데이터에 사용한 도구: [RDKit](https://www.rdkit.org/docs/), [Ketcher](https://lifescience.opensource.epam.com/ketcher/), [Gemmi](https://gemmi.readthedocs.io/), [xTB](https://xtb-docs.readthedocs.io/), [PubChem PUG REST](https://pubchem.ncbi.nlm.nih.gov/docs/pug-rest).
