<div align="center">

# Mole Studio

![Python](https://img.shields.io/badge/Python-3.12-3776AB?style=flat-square&logo=python&logoColor=white)
![FastAPI](https://img.shields.io/badge/FastAPI-009688?style=flat-square&logo=fastapi&logoColor=white)
![RDKit](https://img.shields.io/badge/RDKit-285568?style=flat-square)
![React](https://img.shields.io/badge/React-19-20232a?style=flat-square&logo=react&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-3178C6?style=flat-square&logo=typescript&logoColor=white)
![Vite](https://img.shields.io/badge/Vite-646CFF?style=flat-square&logo=vite&logoColor=white)
![Docker](https://img.shields.io/badge/Docker-2496ED?style=flat-square&logo=docker&logoColor=white)

**v1.0.0** &nbsp; · &nbsp; [English](README.md) &nbsp; / &nbsp; [한국어](README.ko.md)

[Demo · MP4 · 39 s](https://github.com/dukduk12/mole-visualization/releases/download/v1.0.0/Mole-Studio-v1.0.0.mp4) &nbsp; · &nbsp; [Release notes](https://github.com/dukduk12/mole-visualization/releases/tag/v1.0.0)

</div>

## 아스피린으로 살펴보는 분자 구조와 반응

Mole Studio는 분자 구조와 반응성을 공부하는 웹 애플리케이션입니다. 첫 화면의 아스피린에는 카보닐기가 두 곳 있습니다. **Mol → Structure**에서 **Ester**와 **Carboxylic acid**를 번갈아 선택하면 각각 어느 카보닐기를 포함하는지 그림에서 확인할 수 있습니다. **Rxn**에서 **Ester hydrolysis** 예시를 불러와 가수분해 전후의 결합을 비교해 보세요.

## 주요 기능

| 영역 | 할 수 있는 일 |
| --- | --- |
| Editor | Ketcher로 2D 구조를 그리고 SMILES로 불러오기, SMILES 순서에 맞춘 원자 번호 보기, KET·RXN 저장 |
| Molecule information | RDKit으로 분자식·질량·DBE·LogP·TPSA, 고리·입체화학·작용기·골격 분석. 항목을 누르면 해당 원자나 결합 강조 |
| Reaction | SMIRKS 규칙을 그리기와 연결하고 반응 중심 표시. 168개 규칙을 검색·필터하고 비슷한 규칙 탐색 |
| Rxn map | 작용기 사이의 변화와 대표 기전의 전자 이동을 지도·애니메이션으로 탐색 |
| Inorganic | XYZ·SDF·MOL2·CIF 파일의 3D 구조를 보고 금속의 배위수·형상·결합 거리와 각도 확인 |
| Quantum | GFN2-xTB로 비금속 분자의 HOMO/LUMO, 궤도 표면, Fukui 지수·전하·쌍극자 계산 |

IUPAC 이름을 자동 조회할 때는 표준화한 SMILES를 PubChem에 전송합니다. 첫 방문 시 영어로 열리며 상단에서 한국어를 선택하면 브라우저에 설정이 저장됩니다.

![Mole Studio의 분자 편집기와 정보 패널](assets/mole-studio-v1.png)

## 사용 흐름

1. `Mol`에서 구조를 그리거나 SMILES를 입력하고 **Load**를 누릅니다.
2. `Basic`에서 물성을 보고, `Structure`에서 작용기나 고리를 선택해 편집기의 원자·결합과 연결해 봅니다.
3. `Rxn`에서 SMIRKS를 입력하거나 라이브러리 규칙을 선택합니다. `Rxn map`에서는 작용기 변화와 기전을 살펴봅니다.
4. `[Na+].[Cl-]`를 불러오면 무기 탭이 나타납니다. 여기에서 별도 예시인 CoN₆를 선택해 이상화된 팔면체 배위를 확인하세요. 물(`O`)은 양자 탭에서 분자 궤도를 계산할 수 있습니다.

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

---

<div align="center">

**Mole Studio · v1.0.0** &nbsp; · &nbsp; [Source](https://github.com/dukduk12/mole-visualization/tree/v1.0.0) &nbsp; · &nbsp; [Issues](https://github.com/dukduk12/mole-visualization/issues) &nbsp; · &nbsp; [↑ Mole Studio](#mole-studio)

</div>
