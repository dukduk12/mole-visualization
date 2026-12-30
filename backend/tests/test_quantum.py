import subprocess
import shutil
import unittest
from concurrent.futures import ThreadPoolExecutor
from threading import Event
from unittest.mock import patch

from fastapi.testclient import TestClient

from app.quantum.api import service
from app.infrastructure.xtb_quantum import XtbQuantumCalculator
from app.quantum.main import app


class FakeXtb(XtbQuantumCalculator):
    def _run_xtb(self, xyz, charge, unpaired_electrons):
        atom_count = int(xyz.splitlines()[0])
        if unpaired_electrons:
            energies, occupations = [-20.0, -10.0, -10.0, 1.0], [2, 1, 1, 0]
        else:
            energies, occupations = [-10.0, 1.0], [2, 0]
        return {
            'method': 'GFN2-xTB', 'xtb version': 'test',
            'number of unpaired electrons': unpaired_electrons,
            'orbital energies / eV': energies,
            'fractional occupation': occupations,
            'HOMO-LUMO gap / eV': 11.0,
            'total energy': -5.0,
            'dipole / a.u.': [0.0, 1.0, 0.0],
            'partial charges': [0.0] * atom_count,
            'fukui_indices': [{'atom': index + 1, 'element': line.split()[0],
                               'f_plus': 0.1, 'f_minus': 0.2}
                              for index, line in enumerate(xyz.splitlines()[2:])],
            'orbital_cubes': {'homo': 'HOMO cube', 'lumo': 'LUMO cube'},
            'optimized_xyz': xyz,
        }


class QuantumTests(unittest.TestCase):
    def setUp(self):
        self.client = TestClient(app, client=(self.id(), 50000))

    def test_eligibility_matches_calculation_input_rules(self):
        cases = [
            ('CCO', 0, True, None),
            ('O', 0, True, None),
            ('O=O', 2, True, None),
            ('CCO', 1, False, 'Unpaired electrons'),
            ('CCO.[Na+]', 0, False, 'One connected molecule'),
            ('[Fe+2]', 0, False, 'Metal atoms'),
            ('C' * 51, 0, False, '50 heavy atoms'),
            ('C' * 40, 0, False, '100 total atoms'),
        ]
        for smiles, spin, expected, reason in cases:
            with self.subTest(smiles=smiles, spin=spin):
                response = self.client.post('/api/molecules/quantum/eligibility',
                                            json={'smiles': smiles, 'unpaired_electrons': spin})
                self.assertEqual(response.status_code, 200)
                self.assertIs(response.json()['eligible'], expected)
                if reason:
                    self.assertIn(reason, response.json()['reason'])
                else:
                    self.assertIsNone(response.json()['reason'])

    def test_closed_shell_result_and_charge_are_returned(self):
        with patch.object(service, 'calculator', FakeXtb()):
            response = self.client.post('/api/molecules/quantum',
                                        json={'smiles': 'CCO', 'unpaired_electrons': 0})
        self.assertEqual(response.status_code, 200)
        result = response.json()
        self.assertEqual(result['method'], 'GFN2-xTB')
        self.assertEqual(result['charge'], 0)
        self.assertEqual((result['homo_ev'], result['lumo_ev'], result['gap_ev']), (-10.0, 1.0, 11.0))
        self.assertEqual(result['dipole_debye'], 2.541746)
        self.assertEqual(len(result['atom_charges']), 3)
        self.assertEqual(len(result['fukui_indices']), 3)
        self.assertEqual(result['fukui_indices'][0]['f_plus'], 0.1)
        self.assertEqual(result['orbital_cubes']['homo'], 'HOMO cube')
        with patch.object(service, 'calculator', FakeXtb()):
            water = self.client.post('/api/molecules/quantum', json={'smiles': 'O'}).json()
            ammonium = self.client.post('/api/molecules/quantum', json={'smiles': '[NH4+]'}).json()
        self.assertEqual(water['charge'], 0)
        self.assertEqual(ammonium['charge'], 1)

    def test_open_shell_uses_selected_unpaired_electrons(self):
        with patch.object(service, 'calculator', FakeXtb()):
            result = self.client.post('/api/molecules/quantum',
                                      json={'smiles': 'O=O', 'unpaired_electrons': 2}).json()
        self.assertEqual(result['unpaired_electrons'], 2)
        self.assertEqual((result['homo_ev'], result['lumo_ev']), (-10.0, 1.0))

    def test_unsupported_structures_and_spin_are_rejected(self):
        with patch.object(service, 'calculator', FakeXtb()):
            cases = [
                ('CCO.[Na+]', 0),
                ('[Fe+2]', 0),
                ('C[O]', 0),
                ('CCO', 1),
                ('CCO', 5),
            ]
            for smiles, spin in cases:
                with self.subTest(smiles=smiles, spin=spin):
                    response = self.client.post('/api/molecules/quantum',
                                                json={'smiles': smiles, 'unpaired_electrons': spin})
                    self.assertEqual(response.status_code, 422)

    def test_parallel_calculation_is_rejected_and_slot_is_released_on_failure(self):
        started = Event()
        release = Event()

        def fail_calculation(smiles, unpaired_electrons):
            started.set()
            if not release.wait(timeout=5):
                raise AssertionError('Test did not release the calculation')
            raise RuntimeError('Calculation failed')

        with self.assertLogs('uvicorn.error.quantum', level='INFO') as logs:
            with patch.object(service, 'calculate', side_effect=fail_calculation) as calculate, \
                 ThreadPoolExecutor(max_workers=1) as executor:
                first = executor.submit(self.client.post, '/api/molecules/quantum', json={'smiles': 'O'})
                try:
                    self.assertTrue(started.wait(timeout=5))
                    second = self.client.post('/api/molecules/quantum', json={'smiles': 'CCO'})
                    self.assertEqual(second.status_code, 429)
                    self.assertEqual(second.headers['Retry-After'], '5')
                    calculate.assert_called_once_with('O', 0)
                finally:
                    release.set()
                self.assertEqual(first.result(timeout=5).status_code, 503)

            with patch.object(service, 'calculator', FakeXtb()):
                retry = self.client.post('/api/molecules/quantum', json={'smiles': 'O'})
                self.assertEqual(retry.status_code, 200)

        self.assertTrue(any('quantum_rejected status=429 reason=busy' in line for line in logs.output))
        self.assertTrue(any('quantum_finished status=503 duration_ms=' in line for line in logs.output))
        self.assertTrue(any('quantum_finished status=200 duration_ms=' in line for line in logs.output))

    def test_timeout_and_missing_output_are_reported(self):
        calculator = XtbQuantumCalculator()
        with patch('app.infrastructure.xtb_quantum.shutil.which', return_value='/usr/bin/xtb'), \
             patch('app.infrastructure.xtb_quantum.subprocess.run',
                   side_effect=subprocess.TimeoutExpired('xtb', 60)):
            with self.assertRaisesRegex(RuntimeError, 'exceeded 60 seconds'):
                calculator._run_xtb('2\ntest\nH 0 0 0\nH 0 0 1\n', 0, 0)
        with self.assertRaisesRegex(RuntimeError, 'incomplete or inconsistent'):
            calculator._parse_output({'method': 'GFN2-xTB', 'number of unpaired electrons': 0},
                                     None, 'CCO', 0, 0)

    def test_fukui_table_parser(self):
        output = 'Fukui functions:\n     #        f(+)     f(-)     f(0)\n     1C       0.032   -0.018    0.007\n     2O       0.223    0.209    0.216\n---\n'
        rows = XtbQuantumCalculator._parse_fukui(output)
        self.assertEqual(rows, [
            {'atom': 1, 'element': 'C', 'f_plus': 0.032, 'f_minus': -0.018},
            {'atom': 2, 'element': 'O', 'f_plus': 0.223, 'f_minus': 0.209},
        ])

    @unittest.skipUnless(shutil.which('xtb'), 'xTB is not installed outside Docker')
    def test_real_xtb_calculates_water(self):
        result = XtbQuantumCalculator().calculate('O', 0)
        self.assertEqual(result['method'], 'GFN2-xTB')
        self.assertLess(result['homo_ev'], result['lumo_ev'])
        self.assertAlmostEqual(result['lumo_ev'] - result['homo_ev'], result['gap_ev'], places=2)
        self.assertEqual(len(result['atom_charges']), 1)
        self.assertEqual(len(result['fukui_indices']), 1)
        self.assertEqual(result['fukui_indices'][0]['element'], 'O')
        self.assertIn('Orbital value in real space', result['orbital_cubes']['homo'])
        self.assertIn('Orbital value in real space', result['orbital_cubes']['lumo'])


if __name__ == '__main__':
    unittest.main()
