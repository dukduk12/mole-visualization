import json
import math
import os
import re
import shutil
import subprocess
from pathlib import Path
from tempfile import TemporaryDirectory

from rdkit import Chem
from rdkit.Chem import AllChem
from pyscf.tools import cubegen, molden
import numpy as np

from app.infrastructure.inorganic_profile import is_metal
from app.domain.errors import InvalidStructure


class XtbQuantumCalculator:
    """Calculate molecular frontier orbitals with GFN2-xTB, not periodic solids."""

    def eligibility(self, smiles: str, unpaired_electrons: int = 0) -> dict:
        try:
            self._prepare_input(smiles, unpaired_electrons)
        except InvalidStructure as exc:
            return {'eligible': False, 'reason': str(exc)}
        return {'eligible': True, 'reason': None}

    def _prepare_input(self, smiles: str, unpaired_electrons: int) -> tuple[Chem.Mol, str, int]:
        molecule = Chem.MolFromSmiles(smiles)
        if molecule is None or not molecule.GetNumAtoms():
            raise InvalidStructure('Invalid SMILES')
        canonical_smiles = Chem.MolToSmiles(molecule, isomericSmiles=True)
        if len(Chem.GetMolFrags(molecule)) != 1:
            raise InvalidStructure('One connected molecule required.')
        if any(is_metal(atom.GetAtomicNum()) for atom in molecule.GetAtoms()):
            raise InvalidStructure('Metal atoms are not supported.')
        if molecule.GetNumHeavyAtoms() > 50:
            raise InvalidStructure('Limit: 50 heavy atoms.')
        if not 0 <= unpaired_electrons <= 4:
            raise InvalidStructure('Choose 0–4 unpaired electrons.')

        molecule = Chem.AddHs(molecule)
        if molecule.GetNumAtoms() < 2:
            raise InvalidStructure('At least two atoms required.')
        if molecule.GetNumAtoms() > 100:
            raise InvalidStructure('Limit: 100 total atoms.')
        charge = Chem.GetFormalCharge(molecule)
        electrons = sum(atom.GetAtomicNum() for atom in molecule.GetAtoms()) - charge
        if unpaired_electrons > electrons or (electrons - unpaired_electrons) % 2:
            raise InvalidStructure('Unpaired electrons do not match this molecule.')
        return molecule, canonical_smiles, charge

    def calculate(self, smiles: str, unpaired_electrons: int = 0) -> dict:
        molecule, canonical_smiles, charge = self._prepare_input(smiles, unpaired_electrons)
        parameters = AllChem.ETKDGv3()
        parameters.randomSeed = 0xC0FFEE
        parameters.maxIterations = 200
        if AllChem.EmbedMolecule(molecule, parameters) != 0:
            parameters.useRandomCoords = True
            if AllChem.EmbedMolecule(molecule, parameters) != 0:
                raise InvalidStructure('Could not generate a 3D geometry for this molecule.')

        output = self._run_xtb(Chem.MolToXYZBlock(molecule), charge, unpaired_electrons)
        return self._parse_output(output, molecule, canonical_smiles, charge, unpaired_electrons)

    def _run_xtb(self, xyz: str, charge: int, unpaired_electrons: int) -> dict:
        binary = shutil.which('xtb')
        if binary is None:
            raise RuntimeError('xTB is not installed in the backend. Run the Docker service.')
        with TemporaryDirectory(prefix='mole-xtb-') as directory:
            Path(directory, 'input.xyz').write_text(xyz, encoding='utf-8')
            environment = {**os.environ, 'OMP_NUM_THREADS': '1', 'OPENBLAS_NUM_THREADS': '1',
                           'MKL_NUM_THREADS': '1'}
            options = ['--gfn', '2', '--chrg', str(charge), '--uhf', str(unpaired_electrons), '-P', '1']
            try:
                optimized = subprocess.run([binary, 'input.xyz', *options, '--opt', 'normal'],
                                           cwd=directory, env=environment, capture_output=True,
                                           text=True, errors='replace', stdin=subprocess.DEVNULL,
                                           timeout=60, check=False)
            except subprocess.TimeoutExpired as exc:
                raise RuntimeError('xTB calculation exceeded 60 seconds.') from exc
            if optimized.returncode != 0 or not Path(directory, 'xtbopt.xyz').is_file():
                raise RuntimeError('xTB could not optimize this structure or converge. Check the 3D geometry and spin.')
            try:
                single_point = subprocess.run([binary, 'xtbopt.xyz', *options, '--json', '--molden'],
                                              cwd=directory, env=environment, capture_output=True,
                                              text=True, errors='replace', stdin=subprocess.DEVNULL,
                                              timeout=30, check=False)
            except subprocess.TimeoutExpired as exc:
                raise RuntimeError('xTB orbital calculation exceeded 30 seconds.') from exc
            if single_point.returncode != 0:
                raise RuntimeError('xTB could not calculate orbitals at the optimized geometry.')
            try:
                with Path(directory, 'xtbout.json').open(encoding='utf-8') as result_file:
                    data = json.load(result_file)
            except (OSError, ValueError) as exc:
                raise RuntimeError('xTB did not return readable orbital data.') from exc
            try:
                orbital_mol, _, coefficients, occupations, _, _ = molden.load(
                    str(Path(directory, 'molden.input')))
                occupied = np.flatnonzero(occupations > 0.5)
                if not len(occupied):
                    raise ValueError('No occupied orbital in Molden output')
                homo_index = int(occupied[-1])
                virtual = np.flatnonzero((np.arange(len(occupations)) > homo_index)
                                             & (occupations < 0.5))
                if not len(virtual):
                    raise ValueError('No unoccupied orbital in Molden output')
                cubes = {}
                for label, index in [('homo', homo_index), ('lumo', int(virtual[0]))]:
                    cube_path = Path(directory, f'{label}.cube')
                    cubegen.orbital(orbital_mol, str(cube_path), coefficients[:, index],
                                    nx=40, ny=40, nz=40)
                    if cube_path.stat().st_size > 2_000_000:
                        raise ValueError('Orbital grid too large')
                    cubes[label] = cube_path.read_text(encoding='utf-8')
                data['orbital_cubes'] = cubes
                data['optimized_xyz'] = Path(directory, 'xtbopt.xyz').read_text(encoding='utf-8')
            except (OSError, ValueError, IndexError) as exc:
                raise RuntimeError('Could not prepare 3D orbital surfaces from xTB output.') from exc
            try:
                fukui = subprocess.run([binary, 'xtbopt.xyz', *options, '--vfukui'],
                                       cwd=directory, env=environment, capture_output=True,
                                       text=True, errors='replace', stdin=subprocess.DEVNULL,
                                       timeout=30, check=False)
            except subprocess.TimeoutExpired as exc:
                raise RuntimeError('xTB Fukui calculation exceeded 30 seconds.') from exc
            if fukui.returncode != 0:
                raise RuntimeError('xTB could not calculate Fukui indices at the optimized geometry.')
            data['fukui_indices'] = self._parse_fukui(fukui.stdout)
            return data

    @staticmethod
    def _parse_fukui(output: str) -> list[dict]:
        section = output.split('Fukui functions:', 1)
        if len(section) != 2:
            raise RuntimeError('xTB did not return Fukui indices.')
        rows = []
        for line in section[1].splitlines()[2:]:
            match = re.fullmatch(r'\s*(\d+)([A-Z][a-z]?)\s+([-+\d.]+)\s+([-+\d.]+)\s+([-+\d.]+)\s*', line)
            if not match:
                break
            rows.append({'atom': int(match[1]), 'element': match[2],
                         'f_plus': float(match[3]), 'f_minus': float(match[4])})
        if not rows:
            raise RuntimeError('xTB did not return Fukui indices.')
        return rows

    @staticmethod
    def _parse_output(data: dict, molecule: Chem.Mol, smiles: str,
                      charge: int, unpaired_electrons: int) -> dict:
        try:
            if data['method'] != 'GFN2-xTB' or data['number of unpaired electrons'] != unpaired_electrons:
                raise ValueError('Unexpected xTB method or spin')
            energies = data['orbital energies / eV']
            occupations = data['fractional occupation']
            if len(energies) != len(occupations) or not energies:
                raise ValueError('Incomplete orbital table')
            occupied = [index for index, value in enumerate(occupations) if value > 0.5]
            if not occupied:
                raise ValueError('No occupied orbital')
            homo_index = occupied[-1]
            lumo_index = next(index for index in range(homo_index + 1, len(occupations))
                              if occupations[index] < 0.5)
            homo, lumo = float(energies[homo_index]), float(energies[lumo_index])
            gap = float(data['HOMO-LUMO gap / eV'])
            total_energy = float(data['total energy'])
            dipole = data['dipole / a.u.']
            charges = data['partial charges']
            fukui = data['fukui_indices']
            if (not all(math.isfinite(value) for value in (homo, lumo, gap, total_energy))
                    or abs(lumo - homo - gap) > 0.05 or gap < 0
                    or len(dipole) != 3 or len(charges) != molecule.GetNumAtoms()
                    or len(fukui) != molecule.GetNumAtoms()):
                raise ValueError('Inconsistent xTB result')
            if any(row['atom'] != atom.GetIdx() + 1 or row['element'] != atom.GetSymbol()
                   or not math.isfinite(row['f_plus']) or not math.isfinite(row['f_minus'])
                   for row, atom in zip(fukui, molecule.GetAtoms())):
                raise ValueError('Inconsistent Fukui atom mapping')
            dipole_debye = math.sqrt(sum(float(component) ** 2 for component in dipole)) * 2.541746
            atom_charges = [{'atom': atom.GetIdx() + 1, 'element': atom.GetSymbol(),
                             'charge': float(charges[atom.GetIdx()])}
                            for atom in molecule.GetAtoms() if atom.GetAtomicNum() > 1]
            if not math.isfinite(dipole_debye) or not all(math.isfinite(item['charge']) for item in atom_charges):
                raise ValueError('Non-finite xTB property')
        except (KeyError, TypeError, ValueError, IndexError, StopIteration) as exc:
            raise RuntimeError('xTB returned incomplete or inconsistent orbital data.') from exc
        return {
            'smiles': smiles,
            'method': 'GFN2-xTB',
            'xtb_version': str(data.get('xtb version', 'unknown')).split(' (', 1)[0],
            'geometry': 'RDKit ETKDGv3 → xTB optimized',
            'charge': charge,
            'unpaired_electrons': unpaired_electrons,
            'homo_ev': homo,
            'lumo_ev': lumo,
            'gap_ev': gap,
            'total_energy_hartree': total_energy,
            'dipole_debye': dipole_debye,
            'atom_charges': atom_charges,
            'fukui_indices': [row for row, atom in zip(fukui, molecule.GetAtoms())
                              if atom.GetAtomicNum() > 1],
            'orbital_cubes': data['orbital_cubes'],
            'optimized_xyz': data['optimized_xyz'],
        }
