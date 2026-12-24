# Mole Studio

분자 구조를 그리거나 SMILES로 불러오고 물성값을 확인하는 웹 앱입니다. Reaction SMARTS 규칙을 입력하면 반응식을 편집기에 표시합니다.

## 실행

Docker Desktop을 켠 뒤 저장소 루트에서 `docker compose up --build`를 실행하고 http://localhost:8081 으로 접속합니다. API 문서는 http://localhost:8000/docs 에서 볼 수 있습니다.

로컬 개발은 프론트엔드에서 `npm ci && npm run dev`, 백엔드에서 `pip install -r requirements.txt && uvicorn app.main:app --reload`로 실행합니다. 개발 서버는 `/api`를 `localhost:8000`으로 프록시합니다. DB 저장 API는 `DATABASE_URL`이 설정되어 있어야 합니다.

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

반응 라이브러리는 규칙 82개를 6개 범주(가수분해, 산화, 환원, 치환, 첨가·제거, 축합·재배열)로 정리하고, 조건(수용액·산화·환원·가열·시약)과 작용기 주제로 추가 분류합니다. 각 규칙에는 변환, 조건, 예제 반응물과 생성물, 결합 변화가 같은 형식으로 표시되고, 예제는 테스트에서 RDKit으로 실행해 검증합니다. 직접 만든 규칙은 이름을 붙여 브라우저(localStorage)에 저장하고 삭제할 수 있습니다.

각 규칙에는 기초 이론 14개(친핵체·친전자체, pKa, 이탈기, 탄소 양이온 안정성, Markovnikov, 치환 대 제거, 카보닐 반응성, 아실 치환, 엔올·엔올레이트, 방향족성, 산화수, 첨가의 입체화학, 고리형 협동 반응, 라디칼)가 연결됩니다. 반응 카드의 개념 칩을 누르면 설명이 펼쳐집니다.

### 반응 데이터

규칙과 이론은 `backend/app/domain/reactions.json`과 `concepts.json`에 있습니다. 사용자 데이터가 아니라 앱 내용물이므로 DB가 아니라 저장소에 두고 코드와 함께 버전을 관리합니다. 덕분에 DB 없이도 동작하고, 테스트가 모든 규칙을 RDKit으로 실행해 검증합니다. 규칙은 표준 유기화학 반응을 직접 SMIRKS로 작성한 것입니다.

테스트는 생성물이 나오는지만 보지 않고, 규칙이 **엉뚱한 작용기에 걸리지 않는지**도 검사합니다. 예를 들어 에터 자동산화는 에스터·카바메이트·당에 걸리면 안 되고, 알파 할로젠화는 케톤과 알데하이드에만 걸려야 하며, Friedel-Crafts는 나이트로벤젠에서 일어나면 안 됩니다. 자리선택성도 검사합니다. 프로펜 수화는 2-프로판올, 수소화붕소화는 1-프로판올이어야 합니다.

SMIRKS로 표현할 수 없는 부분은 각 규칙의 `caveat`에 적고 카드에 표시합니다. 입체화학(syn/anti 첨가, Lindlar의 cis), 방향족 배향 효과, Zaitsev 선택성은 모델에 들어 있지 않습니다.

Reaction 모드를 열면 SMIRKS가 비어 있을 때 첫 라이브러리 규칙을 불러오고, 규칙마다 실제 분자로 만든 예시 반응을 그립니다. 라이브러리 규칙은 그 규칙의 예제 분자를, 직접 입력한 규칙은 Molecule 모드에서 그린 분자를 예시로 씁니다. 맞는 분자가 없으면 규칙 템플릿을 보여 줍니다. `Rule template` 탭으로 템플릿 그림을 따로 볼 수 있습니다.

`Apply to drawn molecule`은 Molecule 모드에서 그린 분자에 라이브러리 규칙을 모두 적용해, 맞는 규칙과 예상 생성물을 규칙당 최대 4개까지 보여 줍니다. 생성물을 누르면 실제 분자로 반응식을 그리고 반응 중심을 표시합니다. 반응물이 둘인 규칙은 `CC(=O)O.CCO`처럼 두 분자를 함께 그려야 적용됩니다. 규칙 기반 예측이므로 반응성, 선택성, 조건은 고려하지 않습니다.
