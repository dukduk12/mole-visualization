"""Prepare molecular complexes and small-molecule crystals for 3D inspection.

XYZ has coordinates only. SDF/MOL2 provide explicit molecular bonds. CIF provides
the unit cell and symmetry; periodic neighbors are included around metal sites.
"""

from collections import Counter, defaultdict, deque
from math import acos, degrees, isfinite, sqrt

import gemmi
from rdkit import Chem

from app.infrastructure.coordination_geometry import ELEMENT_NUMBERS, TEMPLATE_ANGLES, _angles
from app.infrastructure.inorganic_profile import is_metal


def _distance(first, second):
    return sqrt(sum((a - b) ** 2 for a, b in zip(first, second)))


def _angle(first, center, second):
    a = [x - y for x, y in zip(first, center)]
    b = [x - y for x, y in zip(second, center)]
    return degrees(acos(max(-1.0, min(1.0, sum(x * y for x, y in zip(a, b)) /
                                  (sqrt(sum(x * x for x in a)) * sqrt(sum(x * x for x in b)))))))


def _atom(symbol, position, label=''):
    if symbol not in ELEMENT_NUMBERS or len(position) != 3 or not all(isfinite(x) and abs(x) < 10000 for x in position):
        raise ValueError('Invalid element or 3D coordinates.')
    return {'element': symbol, 'position': [round(float(x), 5) for x in position], 'label': label or symbol}


def _xyz(content):
    lines = content.strip().splitlines()
    try:
        count = int(lines[0])
    except (IndexError, ValueError) as exc:
        raise ValueError('XYZ must start with an atom count.') from exc
    if not 2 <= count <= 300 or len(lines) != count + 2:
        raise ValueError('XYZ needs a comment line and exactly 2–300 atom rows.')
    atoms = []
    for line in lines[2:]:
        parts = line.split()
        if len(parts) != 4:
            raise ValueError('Each XYZ row needs an element and three coordinates.')
        try:
            atoms.append(_atom(parts[0].capitalize(), [float(x) for x in parts[1:]]))
        except ValueError as exc:
            raise ValueError('Invalid XYZ atom row.') from exc
    return atoms, [], None


def _molecule(content, fmt):
    mol = Chem.MolFromMolBlock(content, sanitize=False, removeHs=False) if fmt == 'sdf' else Chem.MolFromMol2Block(content, sanitize=False, removeHs=False)
    if mol is None or not mol.GetNumConformers() or not 2 <= mol.GetNumAtoms() <= 300:
        raise ValueError('Could not read a 3D SDF/MOL2 structure (2–300 atoms).')
    conf = mol.GetConformer()
    if not conf.Is3D():
        raise ValueError('This file needs 3D atom coordinates.')
    atoms = [_atom(atom.GetSymbol(), tuple(conf.GetAtomPosition(atom.GetIdx())), atom.GetSymbol()) for atom in mol.GetAtoms()]
    bonds = []
    for bond in mol.GetBonds():
        a, b = bond.GetBeginAtomIdx(), bond.GetEndAtomIdx()
        bonds.append({'a': a + 1, 'b': b + 1, 'kind': 'coordination' if is_metal(mol.GetAtomWithIdx(a).GetAtomicNum()) ^ is_metal(mol.GetAtomWithIdx(b).GetAtomicNum()) else 'covalent'})
    return atoms, bonds, mol


def _cif(content):
    try:
        doc = gemmi.cif.read_string(content)
        small = gemmi.make_small_structure_from_block(doc.sole_block())
        small.determine_and_set_spacegroup('1')
        sites = small.get_all_unit_cell_sites()
        cell = small.cell
        if not sites or not cell.is_crystal() or len(sites) > 240:
            raise ValueError('CIF needs a valid unit cell with 1–240 sites.')
        atoms = []
        fractions = []
        for site in sites:
            frac = site.fract.wrap_to_unit()
            pos = cell.orthogonalize(frac)
            atoms.append(_atom(site.element.name, [pos.x, pos.y, pos.z], site.label))
            fractions.append(frac)
        vectors = []
        for dx, dy, dz in [(1, 0, 0), (0, 1, 0), (0, 0, 1)]:
            vector = cell.orthogonalize(gemmi.Fractional(dx, dy, dz))
            vectors.append([vector.x, vector.y, vector.z])
        return atoms, [], {'parameters': [cell.a, cell.b, cell.c, cell.alpha, cell.beta, cell.gamma],
                           'vectors': vectors, 'fractions': fractions, 'space_group': small.spacegroup_hm}
    except (RuntimeError, ValueError, IndexError) as exc:
        raise ValueError(f'Could not read CIF crystal structure: {exc}') from exc


def _ligand_groups(atoms, bonds, molecular):
    graph = defaultdict(set)
    for bond in bonds:
        if bond['kind'] == 'covalent':
            a, b = bond['a'], bond['b']
            if not is_metal(ELEMENT_NUMBERS[atoms[a - 1]['element']]) and not is_metal(ELEMENT_NUMBERS[atoms[b - 1]['element']]):
                graph[a].add(b)
                graph[b].add(a)
    groups = {}
    for start, atom in enumerate(atoms, 1):
        if start in groups or is_metal(ELEMENT_NUMBERS[atom['element']]):
            continue
        queue = deque([start])
        members = set()
        while queue:
            current = queue.popleft()
            if current in members:
                continue
            members.add(current)
            queue.extend(graph[current] - members)
        counts = Counter(atoms[index - 1]['element'] for index in members)
        formula = ''.join(f'{symbol}{count if count > 1 else ""}' for symbol, count in sorted(counts.items()))
        if counts == {'N': 1, 'H': 3}:
            formula = 'NH3'
        elif counts == {'O': 1, 'H': 2}:
            formula = 'H2O'
        try:
            signature = Chem.MolFragmentToSmiles(molecular, atomsToUse=sorted(index - 1 for index in members), canonical=True)
        except (RuntimeError, ValueError):
            signature = f'unknown-{start}'
        for index in members:
            groups[index] = (frozenset(members), signature, formula)
    return groups


def _isomer(center_index, donor_ids, atoms, groups):
    count = len(donor_ids)
    if count not in (4, 6) or not groups:
        return None
    entries = [groups.get(index) for index in donor_ids]
    if any(entry is None for entry in entries) or len({entry[0] for entry in entries}) != count:
        return None  # chelation/bridging needs a separate stereochemistry model
    by_type = defaultdict(list)
    for index, entry in zip(donor_ids, entries):
        by_type[entry[1]].append(index)
    sizes = sorted(len(indices) for indices in by_type.values())
    if sizes not in ([2, 2], [2, 4], [3, 3]):
        return None
    selected = min(by_type.values(), key=len)
    center = atoms[center_index - 1]['position']
    angles = [_angle(atoms[a - 1]['position'], center, atoms[b - 1]['position'])
              for i, a in enumerate(selected) for b in selected[i + 1:]]
    if sizes == [3, 3]:
        name = 'fac' if max(angles) < 120 else 'mer' if max(angles) > 150 else None
    else:
        name = 'cis' if angles[0] < 120 else 'trans' if angles[0] > 150 else None
    return {'label': name, 'ligand': entries[donor_ids.index(selected[0])][2]} if name else None


def analyze_structure(content: str, fmt: str, donor_overrides: dict[str, list[int]] | None = None) -> dict:
    if fmt == 'xyz':
        atoms, bonds, molecular = _xyz(content)
        cell = None
    elif fmt in ('sdf', 'mol2'):
        atoms, bonds, molecular = _molecule(content, fmt)
        cell = None
    elif fmt == 'cif':
        atoms, bonds, cell = _cif(content)
        molecular = None
    else:
        raise ValueError('Supported formats: XYZ, SDF, MOL2, CIF.')
    periodic = cell is not None
    base_count = len(atoms)
    groups = _ligand_groups(atoms, bonds, molecular) if molecular is not None else {}
    for atom_index, (_, _, formula) in groups.items():
        atoms[atom_index - 1]['ligand'] = formula
    centers = []
    # Include periodic images near metal sites so coordination at cell edges is complete.
    if periodic:
        vectors = cell['vectors']
        for index in range(base_count):
            base = atoms[index]
            if is_metal(ELEMENT_NUMBERS[base['element']]):
                for other in atoms[:base_count]:
                    if other['element'] == 'H' or is_metal(ELEMENT_NUMBERS[other['element']]):
                        continue
                    for dx in (-1, 0, 1):
                        for dy in (-1, 0, 1):
                            for dz in (-1, 0, 1):
                                if dx == dy == dz == 0:
                                    continue
                                pos = [other['position'][axis] + dx * vectors[0][axis] + dy * vectors[1][axis] + dz * vectors[2][axis] for axis in range(3)]
                                if _distance(base['position'], pos) <= 3.6:
                                    key = (other['element'], *(round(x, 3) for x in pos))
                                    if not any((candidate['element'], *(round(x, 3) for x in candidate['position'])) == key for candidate in atoms):
                                        atoms.append(_atom(other['element'], pos, other['label'] + ' · image'))
        if len(atoms) > 500:
            raise ValueError('Too many nearby periodic atoms to display (limit 500).')
    overrides = {}
    for key, selected in (donor_overrides or {}).items():
        try:
            metal_id = int(key)
        except ValueError as exc:
            raise ValueError('A donor selection needs a metal atom number.') from exc
        if not 1 <= metal_id <= base_count or not is_metal(ELEMENT_NUMBERS[atoms[metal_id - 1]['element']]):
            raise ValueError('Select a metal atom from this structure.')
        if len(selected) > 12 or len(selected) != len(set(selected)):
            raise ValueError('Choose at most 12 distinct donor atoms.')
        for donor_id in selected:
            if not 1 <= donor_id <= len(atoms):
                raise ValueError('A donor atom number is outside this structure.')
            donor = atoms[donor_id - 1]
            if donor['element'] == 'H' or is_metal(ELEMENT_NUMBERS[donor['element']]):
                raise ValueError('Choose non-hydrogen, non-metal donor atoms.')
            distance = _distance(atoms[metal_id - 1]['position'], donor['position'])
            if not 0.6 < distance <= 5.0:
                raise ValueError('Selected donor atoms must be 0.6–5.0 Å from the metal.')
        overrides[metal_id] = set(selected)
    periodic_table = Chem.GetPeriodicTable()
    for metal_index in range(base_count):
        metal = atoms[metal_index]
        metal_number = ELEMENT_NUMBERS[metal['element']]
        if not is_metal(metal_number):
            continue
        donors = []
        explicit_donors = {bond['b'] if bond['a'] == metal_index + 1 else bond['a']
                           for bond in bonds if bond['kind'] == 'coordination' and metal_index + 1 in (bond['a'], bond['b'])}
        manual_donors = overrides.get(metal_index + 1)
        for donor_index, donor in enumerate(atoms):
            donor_number = ELEMENT_NUMBERS[donor['element']]
            if donor_index == metal_index or donor_number == 1 or is_metal(donor_number):
                continue
            distance = _distance(metal['position'], donor['position'])
            cutoff = min(3.5, 1.3 * (periodic_table.GetRcovalent(metal_number) + periodic_table.GetRcovalent(donor_number)))
            selected = donor_index + 1 in manual_donors if manual_donors is not None else (donor_index + 1 in explicit_donors if explicit_donors else distance <= cutoff)
            if 0.6 < distance and selected:
                donors.append((donor_index + 1, distance))
        if len(donors) > 12:
            donors = sorted(donors, key=lambda pair: pair[1])[:12]
        donor_ids = [index for index, _ in donors]
        if manual_donors is not None:
            bonds = [bond for bond in bonds if not (bond['kind'] == 'coordination' and metal_index + 1 in (bond['a'], bond['b']))]
        for donor_id in donor_ids:
            pair = {metal_index + 1, donor_id}
            if not any({bond['a'], bond['b']} == pair for bond in bonds):
                bonds.append({'a': metal_index + 1, 'b': donor_id, 'kind': 'coordination'})
        count = len(donors)
        geometry = 'Unassigned'
        deviation = runner_up = None
        if count in TEMPLATE_ANGLES:
            origin = metal['position']
            points = [[atoms[index - 1]['position'][axis] - origin[axis] for axis in range(3)] for index in donor_ids]
            observed = _angles(points)
            fits = sorted((sqrt(sum((a - b) ** 2 for a, b in zip(observed, ideal)) / len(observed)), name)
                          for name, ideal in TEMPLATE_ANGLES[count].items())
            deviation = round(fits[0][0], 1)
            runner_up = {'geometry': fits[1][1], 'angular_deviation_deg': round(fits[1][0], 1)} if len(fits) > 1 else None
            if fits[0][0] <= 18 and (len(fits) == 1 or fits[1][0] - fits[0][0] >= 4):
                geometry = fits[0][1] + '-like'
        isomer = _isomer(metal_index + 1, donor_ids, atoms, groups) if (geometry == 'Square planar-like' and count == 4) or (geometry == 'Octahedral-like' and count == 6) else None
        centers.append({'atom': metal_index + 1, 'element': metal['element'], 'donor_atoms': donor_ids,
                        'coordination_number': count, 'geometry': geometry, 'angular_deviation_deg': deviation,
                        'runner_up': runner_up, 'distances': [{'atom': index, 'angstrom': round(distance, 3)} for index, distance in donors],
                        'isomer': isomer, 'donor_source': 'manual' if manual_donors is not None else 'explicit' if explicit_donors else 'proximity'})
    ligand_records = {}
    for center in centers:
        for donor_id in center['donor_atoms']:
            entry = groups.get(donor_id)
            if entry is None:
                continue
            members, _, formula = entry
            ligand_id = min(members)
            record = ligand_records.setdefault(ligand_id, {'id': ligand_id, 'formula': formula,
                                                            'atoms': sorted(members), 'sites': []})
            site = next((site for site in record['sites'] if site['metal'] == center['atom']), None)
            if site is None:
                site = {'metal': center['atom'], 'donors': []}
                record['sites'].append(site)
            site['donors'].append(donor_id)
    ligands = []
    for record in ligand_records.values():
        chelating = any(len(site['donors']) > 1 for site in record['sites'])
        bridging = len(record['sites']) > 1
        record['binding'] = 'chelating + bridging' if chelating and bridging else 'chelating' if chelating else 'bridging' if bridging else 'monodentate'
        ligands.append(record)
    for index, atom in enumerate(atoms, 1):
        atom['index'] = index
    if periodic:
        cell.pop('fractions')
    return {'format': fmt, 'atoms': atoms, 'bonds': bonds, 'centers': centers, 'ligands': ligands, 'cell': cell,
            'bond_source': 'explicit' if fmt in ('sdf', 'mol2') else 'proximity',
            'note': 'CIF neighbors include periodic images; coordination is distance-based.' if periodic else
                    'XYZ has no bond connectivity; coordination is distance-based.' if fmt == 'xyz' else
                    'Ligand bonds come from the file; metal contacts use explicit bonds when present, otherwise distance.'}
