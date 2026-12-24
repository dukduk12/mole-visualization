from collections import Counter
from dataclasses import asdict
from app.application.reaction_map import build_map, render_reaction_map
from app.domain.reaction_library import (CATEGORIES, CLASS_FAMILIES, CONCEPTS, FAMILIES, FUNCTIONAL_GROUPS,
                                         MECHANISM_CLASSES, MECHANISM_ELEMENTS, MECHANISM_SOURCE,
                                         REACTION_LIBRARY, STRESSES, TOPICS)
from app.domain.models import ChemistryPort, MoleculeRepository, MoleculeRecord, NameLookupPort, QuantumPort


class MoleculeUseCases:
    def __init__(self, chemistry: ChemistryPort, repository: MoleculeRepository | None = None,
                 name_lookup: NameLookupPort | None = None, quantum_calculator: QuantumPort | None = None):
        self.chemistry = chemistry
        self.repository = repository
        self.name_lookup = name_lookup
        self.quantum_calculator = quantum_calculator
        self._signatures: dict[str, dict] | None = None

    def properties(self, smiles: str) -> dict:
        return self.chemistry.properties(smiles)

    def coordination_geometry(self, xyz: str) -> dict:
        return self.chemistry.coordination_geometry(xyz)

    def iupac_name(self, smiles: str) -> dict | None:
        canonical_smiles = self.chemistry.properties(smiles)['canonical_smiles']
        if self.name_lookup is None:
            raise RuntimeError('Name lookup is not configured')
        return self.name_lookup.iupac_name(canonical_smiles)

    def quantum(self, smiles: str, unpaired_electrons: int) -> dict:
        canonical_smiles = self.chemistry.properties(smiles)['canonical_smiles']
        if self.quantum_calculator is None:
            raise RuntimeError('Quantum calculator is not configured')
        return self.quantum_calculator.calculate(canonical_smiles, unpaired_electrons)

    def highlight(self, molfile: str, feature: str) -> dict:
        return self.chemistry.highlight(molfile, feature)

    def atom_mapping(self, molfile: str, smiles: str) -> dict:
        return self.chemistry.atom_mapping(molfile, smiles)

    def validate_reaction(self, smirks: str) -> dict:
        return self.chemistry.reaction(smirks)

    def preview_reaction(self, smirks: str) -> dict:
        return self.chemistry.reaction_preview(smirks)

    def reaction_library(self) -> dict:
        entries: list[dict] = []
        for rule in REACTION_LIBRARY:
            outcomes = self.chemistry.apply_reaction(rule.smirks, rule.example)
            entries.append({**asdict(rule), 'example_products': outcomes[0]['products'] if outcomes else '',
                            'changes': self.chemistry.reaction(rule.smirks)['changes']})
        return {'categories': list(CATEGORIES), 'stresses': list(STRESSES), 'topics': list(TOPICS),
                'elements': [asdict(element) for element in MECHANISM_ELEMENTS],
                'groups': [asdict(group) for group in FUNCTIONAL_GROUPS],
                'families': [dict(family) for family in FAMILIES],
                'classes': [asdict(item) for item in MECHANISM_CLASSES],
                'class_families': list(CLASS_FAMILIES),
                'mechanism_source': MECHANISM_SOURCE, 'reactions': entries}

    def similar_reactions(self, smirks: str, limit: int = 5) -> list[dict]:
        """Rank library rules by how much of the same chemistry they do.

        Half the score is the bonds both rules break, form or change, a fifth is
        the kind of atoms at the reaction center, and the rest is the overlap of
        their structural fingerprints. Each part is a Jaccard index, so 1.0 means
        identical and 0 means nothing in common.
        """
        query = self.chemistry.reaction_signature(smirks)
        if self._signatures is None:
            self._signatures = {rule.id: self.chemistry.reaction_signature(rule.smirks) for rule in REACTION_LIBRARY}
        ranked = []
        for rule in REACTION_LIBRARY:
            if rule.smirks == smirks.strip():
                continue
            other = self._signatures[rule.id]
            bonds, atoms = _overlap(query['bonds'], other['bonds']), _overlap(query['atoms'], other['atoms'])
            bits = _overlap(query['bits'], other['bits'])
            score = 0.5 * bonds + 0.2 * atoms + 0.3 * bits
            shared = sorted((Counter(query['bonds']) & Counter(other['bonds'])).elements())
            ranked.append({'id': rule.id, 'name': rule.name, 'category': rule.category,
                           'mechanism_class': rule.mechanism_class, 'transformation': rule.transformation,
                           'smirks': rule.smirks, 'score': round(score, 3),
                           'shared': [label[0].upper() + label[1:].replace(':', ' ', 1) for label in shared]})
        ranked.sort(key=lambda item: -item['score'])
        return [item for item in ranked[:limit] if item['score'] > 0]

    def reaction_map_data(self) -> dict:
        """The map's layout and arrows, plus the mechanism types and priority ladders behind them."""
        data = build_map(FAMILIES, FUNCTIONAL_GROUPS, REACTION_LIBRARY)
        data['foundations'] = {
            'families': list(CLASS_FAMILIES),
            'elements': {element.id: element.title for element in MECHANISM_ELEMENTS},
            'classes': [{**asdict(item), 'rules': [rule.id for rule in REACTION_LIBRARY if rule.mechanism_class == item.id]}
                        for item in MECHANISM_CLASSES]}
        return data

    def reaction_map(self) -> str:
        """Draw the whole library as one functional-group map."""
        return render_reaction_map(FAMILIES, FUNCTIONAL_GROUPS, REACTION_LIBRARY, MECHANISM_ELEMENTS, MECHANISM_SOURCE,
                                   MECHANISM_CLASSES, CLASS_FAMILIES)

    def reaction_image(self, rule_id: str) -> str:
        """Draw the worked example for one library rule."""
        rule = next((rule for rule in REACTION_LIBRARY if rule.id == rule_id), None)
        if rule is None:
            raise LookupError('Unknown reaction rule')
        outcomes = self.chemistry.apply_reaction(rule.smirks, rule.example)
        if not outcomes:
            raise LookupError('This rule has no worked example')
        return self.chemistry.reaction_image(rule.example, outcomes[0]['products'])

    def concepts(self) -> list[dict]:
        return [asdict(concept) for concept in CONCEPTS]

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


def _overlap(first: list, second: list) -> float:
    """Jaccard index of two multisets: shared items over all items."""
    a, b = Counter(first), Counter(second)
    union = sum((a | b).values())
    return sum((a & b).values()) / union if union else 0.0
