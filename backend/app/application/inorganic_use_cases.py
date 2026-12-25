from collections.abc import Callable


class InorganicUseCases:
    def __init__(self, geometry: Callable[[str], dict],
                 structure: Callable[[str, str, dict[str, list[int]] | None], dict]):
        self.geometry = geometry
        self.structure = structure

    def coordination_geometry(self, xyz: str) -> dict:
        return self.geometry(xyz)

    def analyze_structure(self, content: str, format: str,
                          donor_overrides: dict[str, list[int]] | None = None) -> dict:
        return self.structure(content, format.lower(), donor_overrides)
