# Reaction map learning roadmap

The current map connects functional groups through reaction rules. Its diagrams show representative electron flow, but they are teaching examples, not a prediction of the selected molecule's mechanism or yield. Brown, *Organic Chemistry*, 9th ed., Appendix 10 organizes reaction roadmaps by functional group and marks carbon–carbon bond changes. The following additions build on that approach and the existing app data.

| Priority | Feature | Learning value | Existing building block | Main constraint |
| --- | --- | --- | --- | --- |
| 1 | **Path practice**: choose starting and target functional groups; show two or three reaction steps with reagents above each arrow | Turns the map into a synthesis planning exercise | `map.edges`, rule conditions, reaction images | A shortest graph path is a study prompt, not a feasible synthesis; check chemoselectivity and protecting groups |
| 2 | **C–C bond change filter**: formation, cleavage, or neither | Separates skeleton construction from functional group conversion | Atom mapped SMIRKS and RDKit bond changes | Validate each tag against actual rule examples and atom mapping |
| 3 | **SN1/SN2/E1/E2 decision practice**: substrate, nucleophile/base, solvent, temperature | Trains the most common competing-pathway judgment | Substitution competition matrix and its explanations | Show tendencies, never a guaranteed product ratio |
| 4 | **Curved-arrow exercise**: choose the electron source and destination | Connects the animation to the electron movement students must draw | `mechanismScenes.ts` arrow data | Grade electron flow, not proximity of screen coordinates |
| 5 | **pKa ladder and equilibrium direction** | Unifies leaving-group, enolate, and acid–base reasoning | Existing trend cards | Use sourced pKa ranges; solvent affects values |
| 6 | **EAS directing comparison**: draw the ortho/meta/para σ-complexes | Makes directing effects visible instead of a rule list | EAS mechanism card and Ketcher drawing | Avoid predicting selectivity from resonance alone |
| 7 | **Stereochemistry practice**: SN2 inversion versus R/S label | Distinguishes spatial inversion from a CIP-letter change | RDKit CIP tools and SN2 scene | Recalculate CIP priority for each product |

Start with 1–2 as read-only learning tools. Add 3–4 as interactive exercises after the map and rule chemistry are validated. Reagent flashcards and spaced repetition can follow once the rule examples are stable.

## Chemistry review before new mechanism scenes

The Claude consultation also found rules whose current mechanism class can teach the wrong general pathway. `nitrile_to_acid` and `nitrile_reduction` now use the nitrile-addition class. The remaining cases need their own representative electron-flow scenes and conditions before reclassification:

- `diazotization`: nitrosation and dehydration, not a general oxidation/reduction transfer.
- `sandmeyer`: copper-mediated electron transfer and aryl-radical capture, not the Pd catalytic cycle shown in that class.
- `ozonolysis`, `singlet_oxygen_ene`, `singlet_oxygen_endoperoxide`, and `dihydroxylation`: the first bond-forming steps may be concerted, but their full reactions require later steps and should not inherit the epoxidation scene without a caveat.
- `amide_reduction`: iminium formation and further hydride addition should be taught separately from the ordinary acyl-substitution scene.

## Reading

- Brown, *Organic Chemistry*, 9th ed., Appendix 10, “Organic Chemistry Reaction Roadmaps” (local user-provided PDF, table of contents checked).
- [OpenStax: Curved arrows in polar mechanisms](https://openstax.org/books/organic-chemistry/pages/6-5-using-curved-arrows-in-polar-reaction-mechanisms)
- [OpenStax: SN1/SN2/E1/E1cB/E2 reactivity summary](https://openstax.org/books/organic-chemistry/pages/11-12-a-summary-of-reactivity-sn1-sn2-e1-e1cb-and-e2)
- [OpenStax: Electrophilic aromatic substitution and substituent effects](https://openstax.org/books/organic-chemistry/pages/16-4-substituent-effects-in-electrophilic-substitutions)
