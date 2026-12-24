from dataclasses import asdict
from app.domain.reaction_library import REACTION_LIBRARY
from app.domain.models import ChemistryPort, MoleculeRepository, MoleculeRecord


class MoleculeUseCases:
    def __init__(self, chemistry: ChemistryPort, repository: MoleculeRepository | None = None):
        self.chemistry = chemistry
        self.repository = repository

    def properties(self, smiles: str) -> dict:
        return self.chemistry.properties(smiles)

    def highlight(self, molfile: str, feature: str) -> dict:
        return self.chemistry.highlight(molfile, feature)

    def atom_mapping(self, molfile: str, smiles: str) -> dict:
        return self.chemistry.atom_mapping(molfile, smiles)

    def validate_reaction(self, smirks: str) -> dict:
        return self.chemistry.reaction(smirks)

    def preview_reaction(self, smirks: str) -> dict:
        return self.chemistry.reaction_preview(smirks)

    def reaction_library(self) -> list[dict]:
        entries = []
        for rule in REACTION_LIBRARY:
            outcomes = self.chemistry.apply_reaction(rule.smirks, rule.example)
            entries.append({**asdict(rule), 'example_products': outcomes[0]['products'] if outcomes else '',
                            'changes': self.chemistry.reaction(rule.smirks)['changes']})
        return entries

    def apply_reaction(self, reactants: str, smirks: str | None = None) -> list[dict]:
        """Apply one rule, or every library rule, to the given reactants."""
        if smirks:
            rule = next((rule for rule in REACTION_LIBRARY if rule.smirks == smirks), None)
            return [{'rule_id': rule.id if rule else None, 'name': rule.name if rule else 'Current rule',
                     'category': rule.category if rule else '', 'smirks': smirks,
                     'outcomes': self.chemistry.apply_reaction(smirks, reactants)}]
        results = []
        for rule in REACTION_LIBRARY:
            outcomes = self.chemistry.apply_reaction(rule.smirks, reactants)
            if outcomes:
                results.append({'rule_id': rule.id, 'name': rule.name, 'category': rule.category,
                                'smirks': rule.smirks, 'outcomes': outcomes})
        return results

    def save(self, name: str, smiles: str, ket: str) -> MoleculeRecord:
        canonical_smiles = self.chemistry.properties(smiles)['canonical_smiles']
        if self.repository is None:
            raise RuntimeError('Database is not configured')
        return self.repository.save(name, canonical_smiles, ket)

    def list(self) -> list[MoleculeRecord]:
        if self.repository is None:
            raise RuntimeError('Database is not configured')
        return self.repository.list()
