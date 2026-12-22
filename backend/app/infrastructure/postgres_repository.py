import os
import psycopg
from psycopg.rows import dict_row
from app.domain.models import MoleculeRecord


class PostgresMoleculeRepository:
    def __init__(self, dsn: str | None = None):
        self.dsn = dsn or os.environ['DATABASE_URL']

    def save(self, name: str, smiles: str, ket: str) -> MoleculeRecord:
        with psycopg.connect(self.dsn, row_factory=dict_row) as connection:
            row = connection.execute(
                'INSERT INTO molecules (name, smiles, ket) VALUES (%s, %s, %s) RETURNING id, name, smiles, ket',
                (name, smiles, ket),
            ).fetchone()
            return MoleculeRecord(**{**row, 'id': str(row['id'])})

    def list(self) -> list[MoleculeRecord]:
        with psycopg.connect(self.dsn, row_factory=dict_row) as connection:
            rows = connection.execute('SELECT id, name, smiles, ket FROM molecules ORDER BY created_at DESC LIMIT 100').fetchall()
            return [MoleculeRecord(**{**row, 'id': str(row['id'])}) for row in rows]
