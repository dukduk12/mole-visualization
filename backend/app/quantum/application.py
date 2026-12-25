from typing import Protocol


class QuantumCalculator(Protocol):
    def calculate(self, smiles: str, unpaired_electrons: int) -> dict: ...
    def eligibility(self, smiles: str, unpaired_electrons: int) -> dict: ...


class QuantumUseCase:
    def __init__(self, calculator: QuantumCalculator):
        self.calculator = calculator

    def calculate(self, smiles: str, unpaired_electrons: int) -> dict:
        return self.calculator.calculate(smiles, unpaired_electrons)

    def eligibility(self, smiles: str, unpaired_electrons: int) -> dict:
        return self.calculator.eligibility(smiles, unpaired_electrons)
