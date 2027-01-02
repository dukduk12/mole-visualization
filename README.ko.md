<div align="center">

# Mole Studio

**화학 구조를 그리고 작용기를 찾으며 반응 전후의 결합 변화를 살펴보세요.**

[English](README.md) · [한국어](README.ko.md) · [최신 릴리스](https://github.com/dukduk12/molecule-visualization/releases/latest) · [MIT 라이선스](LICENSE)

[![편집기 열기](https://img.shields.io/badge/편집기_열기-006E72?style=for-the-badge)](https://mole-visualization.vercel.app)
[![반응 지도](https://img.shields.io/badge/반응_지도-19334A?style=for-the-badge)](https://mole-visualization.vercel.app/reaction-map)
[![시연 영상 다운로드, MP4, 39초](https://img.shields.io/badge/시연_MP4_·_39초-475D70?style=for-the-badge)](https://github.com/dukduk12/mole-visualization/releases/download/v1.0.0/Mole-Studio-v1.0.0.mp4)

[![아스피린 작용기, 물의 분자 궤도, 반응 중심과 반응 지도 시연](assets/mole-studio-demo.gif)](https://mole-visualization.vercel.app)

[따라 해보기](#따라-해보기) · [계산 방법](#계산-방법) · [기술 구성](#기술-구성) · [로컬 실행](#로컬-실행) · [테스트](#테스트) · [라이선스](#라이선스)

</div>

## 따라 해보기

**아스피린의 카보닐기 두 곳 중 어디가 에스터일까요?** [편집기](https://mole-visualization.vercel.app)에서 **Mol → Structure**를 열고 **Ester**와 **Carboxylic acid**를 번갈아 선택하세요. 두 곳 모두 C=O가 있습니다. 카보닐 탄소에 단일 결합한 산소를 따라가면 차이가 보입니다. 에스터에서는 그 산소가 방향족 고리와 이어지고, 카복실산에서는 수소와 결합합니다.

**Rxn**의 라이브러리에서 **Ester hydrolysis** 예시를 불러와 끊어지는 결합을 찾아보세요. [반응 지도](https://mole-visualization.vercel.app/reaction-map)에서 작용기별로 다른 변환과 전자 이동 기전도 볼 수 있습니다.

| 분자 | SMILES | 관찰할 점 |
| --- | --- | --- |
| Aspirin | `CC(=O)Oc1ccccc1C(=O)O` | 카보닐기 두 곳과 에스터·카복실산의 위치 |
| Acetaminophen | `CC(=O)Nc1ccc(O)cc1` | 아마이드의 질소와 아스피린의 에스터 산소 비교 |
| Water | `O` | **Quantum** → 3D 궤도 계산 후 HOMO와 LUMO 모양 비교 |
| Sodium chloride | `[Na+].[Cl-]` | **Inorganic** → 별도의 CoN₆ 예시를 열어 팔면체 배위 확인 |

## 계산 방법

| 분석 | 도구 | 결과와 해석 |
| --- | --- | --- |
| 분자 물성 | [RDKit](https://www.rdkit.org/docs/) · SMARTS | 분자식, 질량, DBE, LogP, TPSA, 고리, 입체화학, 골격을 분석합니다. 상위 작용기 개수에는 하위 유형이 포함됩니다. |
| 반응 | Reaction SMARTS | 반응 중심을 표시하고 유사 규칙과 개별 반응의 참고 문헌을 찾습니다. |
| 배위 구조 | XYZ·SDF·MOL2·CIF 좌표 및 [Gemmi](https://gemmi.readthedocs.io/) | 배위수, 각도, 거리를 확인합니다. 형상 판정은 입력 좌표와 배위 원자에 따라 달라집니다. |
| 분자 궤도 | 기체상 [GFN2-xTB](https://xtb-docs.readthedocs.io/) · PySCF | 지원하는 단일 비금속 분자의 HOMO/LUMO 표면, 원자 전하, Fukui 지수를 계산합니다. 궤도 에너지 차이는 실험 광학 갭과 구별해야 합니다. |

[반응 규칙 168개](backend/app/domain/reactions.json)는 반응 전후의 결합 변화를 기록합니다. [기전 도식](backend/app/domain/mechanisms.json)은 대표적인 경로를 보여 줍니다. 수율이나 선택성을 예측하지 않습니다.

## 기술 구성

[![Python](https://img.shields.io/badge/Python-3.12-3776AB?style=flat-square&logo=python&logoColor=white)](https://www.python.org/)
[![FastAPI](https://img.shields.io/badge/FastAPI-009688?style=flat-square&logo=fastapi&logoColor=white)](https://fastapi.tiangolo.com/)
[![RDKit](https://img.shields.io/badge/RDKit-285568?style=flat-square)](https://www.rdkit.org/)
[![React](https://img.shields.io/badge/React-19-20232a?style=flat-square&logo=react&logoColor=white)](https://react.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-3178C6?style=flat-square&logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Vite](https://img.shields.io/badge/Vite-646CFF?style=flat-square&logo=vite&logoColor=white)](https://vite.dev/)
[![Docker](https://img.shields.io/badge/Docker-2496ED?style=flat-square&logo=docker&logoColor=white)](https://www.docker.com/)

```mermaid
flowchart TD
    UI["React · Ketcher · 3Dmol.js"] --> Router["Vercel / Local Nginx"]
    Router -->|/api/molecules/quantum*| Q["Quantum API · FastAPI"]
    Router -->|Other API routes| C["Chemistry API · FastAPI"]
    Q --> X["GFN2-xTB · PySCF"]
    C --> R["RDKit · Gemmi"]
    C --> P["PubChem PUG REST"]
```

[편집기](frontend/src)에서 KET·RXN 파일을 저장할 수 있습니다. 언어 설정과 사용자 규칙은 브라우저에 저장합니다. [일반 API](backend/app)와 [양자 계산 API](backend/app/quantum)는 각각 별도 컨테이너로 실행합니다. IUPAC 이름을 자동 조회할 때 표준화한 SMILES를 [PubChem](https://pubchem.ncbi.nlm.nih.gov/docs/pug-rest)에 전송합니다.

## 로컬 실행

Docker를 실행한 뒤 저장소 루트에서 다음 명령을 실행하세요.

```bash
docker compose up -d --build
docker compose ps
```

[Editor · 8081](http://localhost:8081) · [Chemistry API · 8000](http://localhost:8000/docs) · [Quantum API · 8001](http://localhost:8001/docs)

전체 서비스를 종료하려면 `docker compose down`을 실행하세요.

## 테스트

저장소 루트에서 각 블록을 별도 터미널로 실행하세요. 백엔드는 Python 가상 환경을 권장합니다.

```bash
cd frontend
npm ci
npm run lint
npm run build
```

```bash
cd backend
python -m pip install -r requirements-dev.txt
python -m unittest discover -s tests
```

xTB 실행 파일이 없으면 실제 양자 계산 테스트는 건너뜁니다. Quantum Docker 이미지에는 xTB가 포함됩니다.

## 라이선스

Mole Studio 자체 코드에는 [MIT 라이선스](LICENSE)가 적용됩니다. 외부 라이브러리와 글꼴의 사용 조건은 [오픈소스 라이선스 및 저작권 고지](https://mole-visualization.vercel.app/open-source)에서 확인할 수 있습니다.

---

<div align="center">

[편집기](https://mole-visualization.vercel.app) · [CI](https://github.com/dukduk12/mole-visualization/actions/workflows/ci.yml) · [이슈](https://github.com/dukduk12/mole-visualization/issues) · [↑ 맨 위로](#mole-studio)

</div>
