"""Classify a metal's first coordination shell from supplied 3D XYZ coordinates."""

from math import acos, cos, degrees, isfinite, pi, sin, sqrt

from rdkit import Chem

from app.infrastructure.inorganic_profile import is_coordination_metal, is_metal


def _angles(points):
    lengths = [sqrt(sum(value * value for value in point)) for point in points]
    return sorted(degrees(acos(max(-1.0, min(1.0,
        sum(a * b for a, b in zip(points[i], points[j])) / (lengths[i] * lengths[j])))))
        for i in range(len(points)) for j in range(i + 1, len(points)))


def _ring(count, height=0.0, offset=0.0):
    return [(cos(2 * pi * i / count + offset), sin(2 * pi * i / count + offset), height)
            for i in range(count)]


TEMPLATES = {
    2: {'Linear': [(0, 0, 1), (0, 0, -1)]},
    3: {'Trigonal planar': _ring(3), 'T-shaped': [(1, 0, 0), (-1, 0, 0), (0, 1, 0)]},
    4: {'Tetrahedral': [(1, 1, 1), (1, -1, -1), (-1, 1, -1), (-1, -1, 1)],
        'Square planar': [(1, 0, 0), (-1, 0, 0), (0, 1, 0), (0, -1, 0)]},
    5: {'Trigonal bipyramidal': _ring(3) + [(0, 0, 1), (0, 0, -1)],
        'Square pyramidal': [(1, 0, 0), (-1, 0, 0), (0, 1, 0), (0, -1, 0), (0, 0, 1)]},
    6: {'Octahedral': [(1, 0, 0), (-1, 0, 0), (0, 1, 0), (0, -1, 0), (0, 0, 1), (0, 0, -1)],
        'Trigonal prismatic': _ring(3, sqrt(3) / 2) + _ring(3, -sqrt(3) / 2)},
}
TEMPLATE_ANGLES = {count: {name: _angles(points) for name, points in shapes.items()}
                   for count, shapes in TEMPLATES.items()}
ELEMENT_NUMBERS = {Chem.GetPeriodicTable().GetElementSymbol(number): number
                   for number in range(1, 119)}


def coordination_geometry(xyz: str) -> dict:
    lines = xyz.strip().splitlines()
    try:
        atom_count = int(lines[0].strip())
    except (IndexError, ValueError) as exc:
        raise ValueError('XYZ must start with an atom count.') from exc
    if not 2 <= atom_count <= 300 or len(lines) != atom_count + 2:
        raise ValueError('XYZ needs a comment line and exactly 2–300 atom rows.')

    periodic = Chem.GetPeriodicTable()
    atoms = []
    for line in lines[2:]:
        parts = line.split()
        if len(parts) != 4:
            raise ValueError('Each XYZ atom row needs an element and three coordinates.')
        symbol = parts[0].capitalize()
        atomic_number = ELEMENT_NUMBERS.get(symbol)
        if atomic_number is None:
            raise ValueError(f'Unknown XYZ element: {symbol}')
        try:
            position = tuple(float(value) for value in parts[1:])
        except ValueError as exc:
            raise ValueError('XYZ coordinates must be numbers in ångströms.') from exc
        if not all(isfinite(value) and abs(value) < 10000 for value in position):
            raise ValueError('XYZ coordinates must be finite.')
        atoms.append((symbol, atomic_number, position))

    centers = []
    for metal_index, (symbol, atomic_number, center) in enumerate(atoms):
        if not is_coordination_metal(atomic_number):
            continue
        donors = []
        for index, (_, donor_number, position) in enumerate(atoms):
            if index == metal_index or donor_number == 1 or is_metal(donor_number):
                continue
            vector = tuple(position[axis] - center[axis] for axis in range(3))
            distance = sqrt(sum(value * value for value in vector))
            cutoff = min(3.5, 1.3 * (periodic.GetRcovalent(atomic_number)
                                       + periodic.GetRcovalent(donor_number)))
            if 0.6 < distance <= cutoff:
                donors.append((index, vector))

        count = len(donors)
        geometry = 'Unassigned'
        deviation = None
        if count in TEMPLATE_ANGLES:
            observed = _angles([vector for _, vector in donors])
            fits = sorted((sqrt(sum((a - b) ** 2 for a, b in zip(observed, ideal))
                                / len(observed)), name)
                          for name, ideal in TEMPLATE_ANGLES[count].items())
            deviation = round(fits[0][0], 1)
            if deviation <= 18 and (len(fits) == 1 or fits[1][0] - fits[0][0] >= 4):
                geometry = f'{fits[0][1]}-like'
        centers.append({'atom': metal_index + 1, 'element': symbol,
                        'coordination_number': count,
                        'donor_atoms': [index + 1 for index, _ in donors],
                        'geometry': geometry, 'angular_deviation_deg': deviation})
    return {'centers': centers}
