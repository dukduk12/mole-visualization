<div align="center">

# Mole Studio

**Draw chemical structures, identify functional groups and trace how bonds change during a reaction.**

[English](README.md) · [한국어](README.ko.md) · [Latest release](https://github.com/dukduk12/molecule-visualization/releases/latest) · [MIT License](LICENSE)

[![Open editor](https://img.shields.io/badge/Open_Editor-006E72?style=for-the-badge)](https://mole-visualization.vercel.app)
[![Reaction map](https://img.shields.io/badge/Reaction_Map-19334A?style=for-the-badge)](https://mole-visualization.vercel.app/reaction-map)
[![Download demo video, MP4, 39 seconds](https://img.shields.io/badge/Demo_MP4_·_39s-475D70?style=for-the-badge)](https://github.com/dukduk12/mole-visualization/releases/download/v1.0.0/Mole-Studio-v1.0.0.mp4)

[![Aspirin functional groups, water orbitals, reaction center and reaction map](assets/mole-studio-demo.gif)](https://mole-visualization.vercel.app)

[Try it](#try-it) · [Methods](#methods) · [Architecture](#architecture) · [Local setup](#local-setup) · [Tests](#tests) · [License](#license)

</div>

## Try it

**Which of aspirin’s two carbonyls belongs to the ester?** Open [the editor](https://mole-visualization.vercel.app) and select **Mol → Structure**. Toggle between **Ester** and **Carboxylic acid**. Both sites contain C=O. Follow the adjacent oxygen to see what distinguishes them. In the ester, it connects to the aromatic ring. In the acid, it bears a hydrogen.

In **Rxn**, load **Ester hydrolysis** from the library and trace the bond that breaks. The [reaction map](https://mole-visualization.vercel.app/reaction-map) connects functional groups to related transformations and illustrated mechanisms.

| Molecule | SMILES | What to look for |
| --- | --- | --- |
| Aspirin | `CC(=O)Oc1ccccc1C(=O)O` | Two carbonyls, one ester and one carboxylic acid |
| Acetaminophen | `CC(=O)Nc1ccc(O)cc1` | Compare the amide nitrogen with the ester oxygen in aspirin |
| Water | `O` | **Quantum** → Calculate 3D orbitals and switch between HOMO and LUMO |
| Sodium chloride | `[Na+].[Cl-]` | **Inorganic** → Open the separate CoN₆ example to inspect octahedral geometry |

## Methods

| Analysis | Method | Interpretation |
| --- | --- | --- |
| Molecular descriptors | [RDKit](https://www.rdkit.org/docs/) and SMARTS matching | Formula, mass, DBE, LogP, TPSA, rings, stereochemistry and scaffolds. Subtypes contribute to their parent counts. |
| Reaction analysis | 168 Reaction SMARTS rules with example substrates | Compare reaction centers, search similar rules and inspect references for individual transformations. |
| Coordination geometry | Bond connectivity and interatomic distances from XYZ, SDF, MOL2 or CIF, with [Gemmi](https://gemmi.readthedocs.io/) for crystallographic data | Inspect coordination numbers, angles and distances. Geometry assignments depend on the supplied coordinates and choice of donor atoms. |
| Frontier orbitals | Gas-phase [GFN2-xTB](https://xtb-docs.readthedocs.io/) geometry optimization and orbital calculation, with PySCF for volumetric grids | View HOMO/LUMO surfaces, atomic charges and Fukui indices for supported, connected nonmetal species. The orbital gap is distinct from an experimental optical gap. |

The [168 rules](backend/app/domain/reactions.json) encode net structural changes. [Mechanism diagrams](backend/app/domain/mechanisms.json) illustrate representative pathways. Neither predicts yield or selectivity.

## Architecture

[![Python](https://img.shields.io/badge/Python-3.12-3776AB?style=flat-square&logo=python&logoColor=white)](https://www.python.org/)
[![FastAPI](https://img.shields.io/badge/FastAPI-009688?style=flat-square&logo=fastapi&logoColor=white)](https://fastapi.tiangolo.com/)
[![RDKit](https://img.shields.io/badge/RDKit-285568?style=flat-square)](https://www.rdkit.org/)
[![React](https://img.shields.io/badge/React-19-20232a?style=flat-square&logo=react&logoColor=white)](https://react.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-3178C6?style=flat-square&logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Vite](https://img.shields.io/badge/Vite-646CFF?style=flat-square&logo=vite&logoColor=white)](https://vite.dev/)
[![Docker](https://img.shields.io/badge/Docker-2496ED?style=flat-square&logo=docker&logoColor=white)](https://www.docker.com/)

```mermaid
flowchart TD
    UI["React · Ketcher · 3Dmol.js"] --> Router["Vercel / Local Nginx"]
    Router -->|/api/molecules/quantum*| Q["Quantum API · FastAPI"]
    Router -->|Other API routes| C["Chemistry API · FastAPI"]
    Q --> X["GFN2-xTB · PySCF"]
    C --> R["RDKit · Gemmi"]
    C --> P["PubChem PUG REST"]
```

The [editor](frontend/src) exports KET and RXN files. Language preferences and custom rules stay in browser storage. The [chemistry service](backend/app) and [quantum service](backend/app/quantum) run in separate containers. Automatic IUPAC name lookup sends canonical SMILES to [PubChem](https://pubchem.ncbi.nlm.nih.gov/docs/pug-rest).

## Local setup

Start Docker and run these commands from the repository root.

```bash
docker compose up -d --build
docker compose ps
```

[Editor · 8081](http://localhost:8081) · [Chemistry API · 8000](http://localhost:8000/docs) · [Quantum API · 8001](http://localhost:8001/docs)

Stop all three services with `docker compose down`.

## Tests

Run each block from the repository root in a separate terminal. Use a Python virtual environment for the backend.

```bash
cd frontend
npm ci
npm run lint
npm run build
```

```bash
cd backend
python -m pip install -r requirements-dev.txt
python -m unittest discover -s tests
```

Tests that run xTB are skipped when the executable is unavailable. The Quantum Docker image includes xTB.

## License

Original Mole Studio code is available under the [MIT License](LICENSE). Libraries and fonts retain their own licenses. See [third-party licenses and notices](https://mole-visualization.vercel.app/open-source).

---

<div align="center">

[Live app](https://mole-visualization.vercel.app) · [CI](https://github.com/dukduk12/mole-visualization/actions/workflows/ci.yml) · [Issues](https://github.com/dukduk12/mole-visualization/issues) · [↑ Back to top](#mole-studio)

</div>
