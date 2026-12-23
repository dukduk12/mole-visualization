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
