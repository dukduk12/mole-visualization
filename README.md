# Mole Studio

분자 구조를 그리거나 SMILES로 불러오고 물성값을 확인하는 웹 앱입니다. Reaction SMARTS 규칙을 입력하면 반응식을 편집기에 표시합니다.

## 실행

Docker Desktop을 켠 뒤 저장소 루트에서 `docker compose up --build`를 실행하고 http://localhost:8081 으로 접속합니다. API 문서는 http://localhost:8000/docs 에서 볼 수 있습니다.

로컬 개발은 프론트엔드에서 `npm ci && npm run dev`, 백엔드에서 `pip install -r requirements.txt && uvicorn app.main:app --reload`로 실행합니다. 개발 서버는 `/api`를 `localhost:8000`으로 프록시합니다. DB 저장 API는 `DATABASE_URL`이 설정되어 있어야 합니다.

백엔드 테스트는 `pip install -r backend/requirements-dev.txt` 후 `cd backend && python -m unittest discover -s tests`로 실행합니다. Quantum 탭의 GFN2-xTB 계산은 Docker 백엔드에 설치된 xTB를 사용합니다.

## 구조

- `frontend/src/pages`: 페이지 조립
- `frontend/src/features`: Ketcher 편집기
- `frontend/src/shared`: API 클라이언트
- `backend/app/domain`: 모델과 포트
- `backend/app/application`: 유스케이스
- `backend/app/infrastructure`: RDKit 계산과 PostgreSQL 저장소
- `backend/app/api`: HTTP 입출력
- `sql`: 독립 SQL 스키마 파일

SQL 파일은 새 PostgreSQL 볼륨을 만들 때 실행됩니다. 기존 볼륨의 스키마 변경은 별도 마이그레이션 절차가 필요합니다.

## 범위

SMILES는 분자 연결 정보, KET는 Ketcher의 편집 상태와 배치를 보존하는 형식으로 사용합니다. 반응 입력은 RDKit의 Reaction SMARTS 문법을 사용하며, 지원 가능한 규칙을 RXN으로 변환해 Ketcher에 불러옵니다. 복잡한 SMARTS 질의는 그림에서 모든 조건이 표현되지 않을 수 있습니다.

Reaction 모드에서는 atom map 번호(`[C:1]`)로 반응물과 생성물의 원자를 대응시켜 반응 중심을 색으로 표시합니다. 빨강은 반응물에서 끊어지는 결합, 초록은 생성물에서 새로 생기는 결합, 노랑은 결합 차수가 바뀌는 결합입니다. map 번호가 없는 원자는 떨어져 나가거나 새로 들어오는 원자로 처리합니다.

SMIRKS 아래 반응 라이브러리는 가수분해, 산화, 환원, 치환, 제거, 첨가, 축합, 재배열 범주로 규칙을 정리합니다. 각 규칙에는 변환, 조건, 예제 반응물과 생성물, 결합 변화가 같은 형식으로 표시되고, 예제는 테스트에서 RDKit으로 실행해 검증합니다. 직접 만든 규칙은 이름을 붙여 브라우저(localStorage)에 저장하고 삭제할 수 있습니다.

Reaction 모드를 열면 SMIRKS가 비어 있을 때 첫 라이브러리 규칙을 불러오고, 규칙마다 실제 분자로 만든 예시 반응을 그립니다. 라이브러리 규칙은 그 규칙의 예제 분자를, 직접 입력한 규칙은 Molecule 모드에서 그린 분자를 예시로 씁니다. 맞는 분자가 없으면 규칙 템플릿을 보여 줍니다. `Rule template` 탭으로 템플릿 그림을 따로 볼 수 있습니다.

`Apply to drawn molecule`은 Molecule 모드에서 그린 분자에 라이브러리 규칙을 모두 적용해, 맞는 규칙과 예상 생성물을 규칙당 최대 4개까지 보여 줍니다. 생성물을 누르면 실제 분자로 반응식을 그리고 반응 중심을 표시합니다. 반응물이 둘인 규칙은 `CC(=O)O.CCO`처럼 두 분자를 함께 그려야 적용됩니다. 규칙 기반 예측이므로 반응성, 선택성, 조건은 고려하지 않습니다.

Quantum 탭은 한 개의 연결된 비금속 분자 또는 이온(최대 중원자 50개, 전체 원자 100개)에 대해 RDKit으로 3D 시작 구조를 만들고 GFN2-xTB로 최적화합니다. SMILES에서 순전하를 가져오며, 짝짓지 않은 전자 수는 사용자가 지정합니다. HOMO/LUMO 에너지와 간격, 쌍극자 모멘트, 전체 에너지, 원자별 부분전하를 표시합니다. 결과는 기체상 반경험적 계산값이며, 고체의 밴드갭이나 실험 광학 갭을 뜻하지 않습니다. 금속 배위 화합물과 고체는 이 계산의 입력 범위에서 제외합니다.
