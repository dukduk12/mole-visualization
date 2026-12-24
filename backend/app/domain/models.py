from dataclasses import dataclass
from typing import Protocol


@dataclass(frozen=True)
class MoleculeRecord:
    id: str
    name: str
    smiles: str
    ket: str


class ChemistryPort(Protocol):
    def properties(self, smiles: str) -> dict: ...
    def highlight(self, molfile: str, feature: str) -> dict: ...
    def atom_mapping(self, molfile: str, smiles: str) -> dict: ...
    def reaction(self, smirks: str) -> dict: ...
    def reaction_preview(self, smirks: str) -> dict: ...


class NameLookupPort(Protocol):
    def iupac_name(self, smiles: str) -> dict | None: ...


class MoleculeRepository(Protocol):
    def save(self, name: str, smiles: str, ket: str) -> MoleculeRecord: ...
    def list(self) -> list[MoleculeRecord]: ...
