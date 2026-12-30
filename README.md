<div align="center">

# Mole Studio

![Python](https://img.shields.io/badge/Python-3.12-3776AB?style=flat-square&logo=python&logoColor=white)
![FastAPI](https://img.shields.io/badge/FastAPI-009688?style=flat-square&logo=fastapi&logoColor=white)
![RDKit](https://img.shields.io/badge/RDKit-285568?style=flat-square)
![React](https://img.shields.io/badge/React-19-20232a?style=flat-square&logo=react&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-3178C6?style=flat-square&logo=typescript&logoColor=white)
![Vite](https://img.shields.io/badge/Vite-646CFF?style=flat-square&logo=vite&logoColor=white)
![Docker](https://img.shields.io/badge/Docker-2496ED?style=flat-square&logo=docker&logoColor=white)

**v1.0.0** &nbsp; · &nbsp; [English](README.md) &nbsp; / &nbsp; [한국어](README.ko.md)

[Demo · MP4 · 39 s](https://github.com/dukduk12/mole-visualization/releases/download/v1.0.0/Mole-Studio-v1.0.0.mp4) &nbsp; · &nbsp; [Release notes](https://github.com/dukduk12/mole-visualization/releases/tag/v1.0.0)

</div>

Mole Studio is a web application for studying molecular structure and chemical reactivity. Draw a molecule or enter a SMILES string, then select a functional group to locate its atoms and bonds in the drawing. The reaction library connects structural changes to worked examples and electron-flow diagrams.

[![Aspirin in the 2D editor with its molecular formula, mass and calculated descriptors](assets/mole-studio-v1.png)](https://github.com/dukduk12/mole-visualization/releases/tag/v1.0.0)

## A worked example

The editor opens with aspirin (`CC(=O)Oc1ccccc1C(=O)O`). Its two carbonyl groups belong to different functional groups.

1. Open **Mol → Structure** and use the filter icon to show detected groups. Select **Ester**, then **Carboxylic acid**. Each selection highlights a different carbonyl site.
2. Switch to **Rxn**, search for **Ester hydrolysis** and load the library example. Compare the highlighted bonds in aspirin with those in the products.
3. Open the reaction map to explore other transformations from esters. The arrows illustrate representative mechanisms. A reaction rule describes a net change in connectivity and does not predict yield or selectivity.

## Methods and scope

| Analysis | Method | Interpretation |
| --- | --- | --- |
| Molecular descriptors | [RDKit](https://www.rdkit.org/docs/) and SMARTS matching | Formula, mass, DBE, LogP, TPSA, rings, stereochemistry and scaffolds. Subtypes contribute to their parent counts. |
| Reaction analysis | 168 Reaction SMARTS rules with example substrates | Compare reaction centers, search similar rules and inspect references for individual transformations. |
| Coordination geometry | Bond connectivity and interatomic distances from XYZ, SDF, MOL2 or CIF, with [Gemmi](https://gemmi.readthedocs.io/) for crystallographic data | Inspect coordination numbers, angles and distances. Geometry assignments depend on the supplied coordinates and choice of donor atoms. |
| Frontier orbitals | Gas-phase [GFN2-xTB](https://xtb-docs.readthedocs.io/) geometry optimization and orbital calculation, with PySCF for volumetric grids | View HOMO/LUMO surfaces, atomic charges and Fukui indices for supported, connected nonmetal species. The orbital gap is distinct from an experimental optical gap. |

For a coordination example, load `[Na+].[Cl-]` and choose **Inorganic → CoN₆** to inspect an idealized octahedral model. For an orbital calculation, load water (`O`) and select **Quantum → Calculate 3D orbitals**.

## Run locally

With Docker Compose installed, run the following command from the repository root.

```bash
docker compose up -d --build
```

Open [Mole Studio](http://localhost:8081). The [chemistry API](http://localhost:8000/docs) and [quantum API](http://localhost:8001/docs) expose separate interactive documentation. Stop the services with `docker compose down`.

## Architecture and data

The React and TypeScript client uses Ketcher for 2D editing and 3Dmol.js for 3D rendering. Nginx routes requests to two FastAPI services. Separating quantum calculations keeps the xTB executable and PySCF dependencies out of the general chemistry service.

The editor exports KET and RXN files. Language preferences and custom rules stay in browser storage. Automatic IUPAC lookup sends the canonical SMILES to [PubChem](https://pubchem.ncbi.nlm.nih.gov/docs/pug-rest). Reaction definitions and mechanism data live in [versioned JSON files](backend/app/domain).

## Verification

Run `npm ci`, `npm run lint` and `npm run build` in `frontend/`. In `backend/`, run `pip install -r requirements-dev.txt` and `python -m unittest discover -s tests`. The suite exercises the library examples. Tests that invoke xTB require the executable and are skipped when it is unavailable.

---

<div align="center">

**Mole Studio · v1.0.0** &nbsp; · &nbsp; [Source](https://github.com/dukduk12/mole-visualization/tree/v1.0.0) &nbsp; · &nbsp; [Issues](https://github.com/dukduk12/mole-visualization/issues) &nbsp; · &nbsp; [↑ Mole Studio](#mole-studio)

</div>
