"""Reaction rules and theory notes, loaded from the JSON data files beside this module.

The rules are application content rather than user data, so they live in the
repository: they are versioned with the code and every one of them is checked
against RDKit by the test suite. Nothing here needs a database.
"""
import json
from dataclasses import dataclass
from pathlib import Path

DATA_DIR = Path(__file__).parent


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

CATEGORIES: tuple[str, ...] = tuple(_reactions['categories'])
STRESSES: tuple[str, ...] = tuple(_reactions['stresses'])

REACTION_LIBRARY: tuple[ReactionRule, ...] = tuple(
    ReactionRule(**{**rule, 'concepts': tuple(rule['concepts'])}) for rule in _reactions['reactions'])

CONCEPTS: tuple[Concept, ...] = tuple(
    Concept(**{**concept, 'body': tuple(concept['body']), 'examples': tuple(concept['examples'])})
    for concept in _concepts['concepts'])

TOPICS: tuple[str, ...] = tuple(dict.fromkeys(rule.topic for rule in REACTION_LIBRARY))
