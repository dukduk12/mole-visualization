from rdkit import Chem


def is_metal(atomic_number: int) -> bool:
    return (atomic_number in (3, 4, 11, 12, 13, 19, 20, 31, 37, 38, 49, 50,
                              55, 56, 81, 82, 83)
            or 21 <= atomic_number <= 30
            or 39 <= atomic_number <= 48
            or 57 <= atomic_number <= 80
            or 89 <= atomic_number <= 112)


def is_coordination_metal(atomic_number: int) -> bool:
    return (21 <= atomic_number <= 30 or 39 <= atomic_number <= 48
            or 57 <= atomic_number <= 80 or 89 <= atomic_number <= 112)


def inorganic_profile(molecule: Chem.Mol, has_organic_carbon: bool) -> dict:
    atoms = list(molecule.GetAtoms())
    metals = sorted({atom.GetSymbol() for atom in atoms
                     if is_metal(atom.GetAtomicNum())})
    charged_atoms = sum(atom.GetFormalCharge() != 0 for atom in atoms)
    fragments = Chem.GetMolFrags(molecule)
    ionic_components = sum(
        sum(molecule.GetAtomWithIdx(index).GetFormalCharge() for index in fragment) != 0
        for fragment in fragments
    )
    coordination_bonds = 0
    coordination_centers = set()
    for bond in molecule.GetBonds():
        first, second = bond.GetBeginAtom(), bond.GetEndAtom()
        for metal, ligand in ((first, second), (second, first)):
            if (is_coordination_metal(metal.GetAtomicNum())
                    and ligand.GetAtomicNum() > 1
                    and not is_metal(ligand.GetAtomicNum())):
                coordination_bonds += 1
                coordination_centers.add(metal.GetIdx())
                break

    if coordination_centers:
        category = 'coordination'
    elif ionic_components:
        category = 'ion'
    elif has_organic_carbon:
        category = 'organic'
    else:
        category = 'molecular'

    return {
        'category': category,
        'net_charge': Chem.GetFormalCharge(molecule),
        'charged_atom_count': charged_atoms,
        'ionic_component_count': ionic_components,
        'fragment_count': len(fragments),
        'metal_symbols': metals,
        'coordination_center_count': len(coordination_centers),
        'coordination_bond_count': coordination_bonds,
        # A SMILES graph does not encode a unit cell or establish the phase.
        'solid_state': 'unknown',
    }
