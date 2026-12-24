"""Reaction rules, mechanisms and theory notes, loaded from the JSON data files beside this module.

The rules are application content rather than user data, so they live in the
repository: they are versioned with the code and every one of them is checked
against RDKit by the test suite. Nothing here needs a database.
"""
import json
from dataclasses import dataclass
from pathlib import Path

DATA_DIR = Path(__file__).parent


@dataclass(frozen=True)
class MechanismStep:
    element: str
    text: str


@dataclass(frozen=True)
class MechanismElement:
    """One of the few recurring arrow patterns that every mechanism is built from."""
    id: str
    title: str
    summary: str
    use_when: str
    source: str


@dataclass(frozen=True)
class MechanismClass:
    """A named mechanism pattern such as SN2, with what tells it apart from its neighbours."""
    id: str
    title: str
    family: str
    summary: str
    rate: str
    substrate: str
    stereochemistry: str
    recognise: str
    source: str
    steps: tuple[str, ...]
    # Ordered ladders, first item most favoured: leaving groups, carbon types, reactivity.
    priorities: tuple[dict, ...] = ()


@dataclass(frozen=True)
class FunctionalGroup:
    id: str
    label: str
    family: str


@dataclass(frozen=True)
class ReactionRule:
    id: str
    name: str
    category: str
    stress: str
    topic: str
    transformation: str
    conditions: str
    description: str
    smirks: str
    example: str
    caveat: str
    source_title: str
    source_url: str
    concepts: tuple[str, ...]
    textbook: str
    from_group: str
    to_group: str
    mechanism: tuple[MechanismStep, ...]
    mechanism_class: str


@dataclass(frozen=True)
class Concept:
    id: str
    title: str
    summary: str
    body: tuple[str, ...]
    examples: tuple[str, ...]


def _load(name: str) -> dict:
    return json.loads((DATA_DIR / name).read_text(encoding='utf-8'))


_reactions = _load('reactions.json')
_concepts = _load('concepts.json')
_mechanisms = _load('mechanisms.json')

CATEGORIES: tuple[str, ...] = tuple(_reactions['categories'])
STRESSES: tuple[str, ...] = tuple(_reactions['stresses'])

MECHANISM_SOURCE: str = _mechanisms['source']
MECHANISM_ELEMENTS: tuple[MechanismElement, ...] = tuple(MechanismElement(**e) for e in _mechanisms['elements'])
FAMILIES: tuple[dict, ...] = tuple(_mechanisms['families'])
FUNCTIONAL_GROUPS: tuple[FunctionalGroup, ...] = tuple(FunctionalGroup(**g) for g in _mechanisms['groups'])
MECHANISM_CLASSES: tuple[MechanismClass, ...] = tuple(
    MechanismClass(**{**c, 'steps': tuple(c['steps']), 'priorities': tuple(c.get('priorities', ()))}) for c in _mechanisms['classes'])
CLASS_FAMILIES: tuple[str, ...] = tuple(_mechanisms['class_families'])


def _rule(rule: dict) -> ReactionRule:
    extra = _mechanisms['rules'][rule['id']]
    return ReactionRule(**{**rule, 'concepts': tuple(rule['concepts']),
                           'textbook': extra['textbook'], 'from_group': extra['from_group'],
                           'to_group': extra['to_group'], 'mechanism_class': extra['mechanism_class'],
                           'mechanism': tuple(MechanismStep(**step) for step in extra['mechanism'])})


REACTION_LIBRARY: tuple[ReactionRule, ...] = tuple(_rule(rule) for rule in _reactions['reactions'])

CONCEPTS: tuple[Concept, ...] = tuple(
    Concept(**{**concept, 'body': tuple(concept['body']), 'examples': tuple(concept['examples'])})
    for concept in _concepts['concepts'])

TOPICS: tuple[str, ...] = tuple(dict.fromkeys(rule.topic for rule in REACTION_LIBRARY))
