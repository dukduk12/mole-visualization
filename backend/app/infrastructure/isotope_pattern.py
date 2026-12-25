from collections import Counter

from rdkit import Chem


SUPPORTED_ELEMENTS = {1, 6, 7, 8, 9, 15, 16, 17, 35, 53}


def isotope_pattern(molecule: Chem.Mol) -> dict | None:
    """Natural-abundance nominal M, M+1, M+2 peaks relative to M=100.

    This is a neutral-molecule composition pattern, not an ion/adduct m/z
    spectrum. Explicit isotope labels remain fixed at their specified mass.
    """
    if (Chem.GetFormalCharge(molecule) != 0 or len(Chem.GetMolFrags(molecule)) != 1
            or any(atom.GetAtomicNum() not in SUPPORTED_ELEMENTS
                   for atom in molecule.GetAtoms())):
        return None
    counts = Counter((atom.GetAtomicNum(), atom.GetIsotope())
                     for atom in Chem.AddHs(molecule).GetAtoms())
    table = Chem.GetPeriodicTable()
    peaks = [1.0, 0.0, 0.0]
    for (element, fixed_isotope), count in counts.items():
        if fixed_isotope:
            continue
        base = table.GetMostCommonIsotope(element)
        abundances = [table.GetAbundanceForIsotope(element, base + offset) / 100
                      for offset in range(3)]
        for _ in range(count):
            peaks = [sum(peaks[index - offset] * abundance
                         for offset, abundance in enumerate(abundances) if offset <= index)
                     for index in range(3)]
    if peaks[0] == 0:
        return None
    return {label: round(peaks[index] / peaks[0] * 100, 2)
            for index, label in enumerate(('m', 'm1', 'm2'))}
