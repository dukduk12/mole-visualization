# Reaction mechanism diagram audit

The Reaction Map diagrams are hand-authored teaching examples. A mechanism class can contain rules with different reagents and pathways; the diagram describes its selected representative, not every rule in that class. The reaction image is generated from a net SMIRKS transformation and does not establish the intermediate or a unique experimental mechanism.

| Class | Diagram example | Electron-flow check |
| --- | --- | --- |
| Alcohol activation | TsCl/pyridine tosylation | Alcohol O attacks S; S–Cl electrons go to Cl; base removes O–H. C–O stays intact. |
| SN1 | Generic carbocation substitution | C–X electrons go to X before Nu attacks the planar cation. No representative reaction image is shown because the grouped acetal rules proceed through oxocarbenium chemistry. |
| E2 | Dehydrohalogenation | Base→β-H, C–H→C=C, C–X→X occur together; anti-periplanar requirement is stated. |
| E1 | Acid-catalysed alcohol dehydration | OH protonation precedes water departure; β-H removal makes C=C. |
| Electrophilic addition | Alkene + HX | Alkene π→H and H–X→X precede X⁻ attack on the cation. Other rules in the class can form bridged ions instead. |
| Concerted addition | Peracid epoxidation | Both C–O bonds form in the same step as O–O cleavage. Dashed bonds are a transition-state aid, not an intermediate. |
| EAS | Aromatic nitration | Ring π electrons attack nitronium N; loss of H restores aromaticity. |
| SNAr | Methoxide + p-nitroaryl halide | Nu attacks the ipso carbon; ring π electrons shift; the anionic σ-complex then expels halide. Nitro stabilisation is resonance, not a separate reaction step. |
| Acyl substitution | Base-promoted ester saponification | OH⁻→acyl C, C=O→O, then O⁻→C=O and C–OR′→OR′; acid-base step gives carboxylate and alcohol. Acid hydrolysis and amidation need different proton-transfer details. |
| Carbonyl addition | Grignard addition | Carbon nucleophile→C=O carbon, π→O, then work-up protonates alkoxide. |
| Enolate chemistry | Michael addition | Donor deprotonation yields an enolate; Cα attacks acceptor Cβ while the conjugated π system shifts to oxygen; protonation/tautomerisation gives the adduct. |
| Radical chain | NBS allylic bromination | Fishhooks account for both electrons of C–H and Br–Br during H abstraction and Br atom transfer. NBS replenishes low-concentration Br₂. |
| Pericyclic | Diels–Alder | Three pairs move around one six-electron cyclic path; two σ bonds form and the central diene π bond remains. |
| Catalytic cycle | Suzuki coupling | Pd oxidative addition, base-assisted transmetallation and reductive elimination are shown as formal bond changes. Curved arrows here do not specify the metal-orbital mechanism or ligand-dependent intermediates. |
| Rearrangement | Pinacol rearrangement | The OH that remains becomes C=O on C₂; a group on C₂ migrates to the neighbouring C₁ after water leaves. Oxygen donation can accompany migration. |
| Redox transfer | Primary alcohol + PCC | Chromate ester formation precedes an E2-like C–H removal, C=O formation and O–Cr cleavage. Other oxidants in this class have different steps. |
| Photochemical | Norrish type I | Excitation precedes α-C–C homolysis into an acyl and an alkyl radical. The selected net rule shows one possible decarbonylation/recombination route; it is not a unique product prediction. |

The existing SN2 diagram is separate from `mechanismScenes.ts` and was not changed in this audit.

## References used for the corrections

- [LibreTexts: allylic bromination with NBS](https://chem.libretexts.org/Workbench/LCDS_Organic_Chemistry_OER_Textbook_-_Todd_Trout/10%3A_Organohalides/10.04%3A_Preparing_Alkyl_Halides_from_Alkenes_-_Allylic_Bromination)
- [LibreTexts: peracid epoxidation](https://chem.libretexts.org/Courses/can/CHEM_231%3A_Organic_Chemistry_I_Textbook/08%3A_Alkenes-_Reactions_and_Synthesis/8.09%3A_Oxidation_of_Alkenes_-_Epoxidation_and_Hydroxylation)
- [LibreTexts: nucleophilic aromatic substitution](https://chem.libretexts.org/Courses/SUNY_Potsdam/Book%3A_Organic_Chemistry_II_%28Walker%29/17%3A_Other_Reactions_of_Aromatics/17.01%3A_Nucleophilic_aromatic_substitution)
- [LibreTexts: conjugate addition of enolates](https://chem.libretexts.org/Bookshelves/Organic_Chemistry/Map%3A_Organic_Chemistry_%28Vollhardt_and_Schore%29/18%3A_Enols_Enolates_and_the_Aldol_Condensation%3A_ab-Unsaturated_Aldehydes_and_Ketones/18.11%3A_Conjugate_Additions_of_Enolate__Ions%3A__Michael__Addition_and__Robinson_Annulation)
- [LibreTexts: pinacol rearrangement](https://chem.libretexts.org/Bookshelves/General_Chemistry/Book%3A_Structure_and_Reactivity_in_Organic_Biological_and_Inorganic_Chemistry_%28Schaller%29/V%3A__Reactivity_in_Organic_Biological_and_Inorganic_Chemistry_3/11%3A_Electrophilic_Rearrangement/11.02%3A_Pinacol_Rearrangement)
- [LibreTexts: PCC oxidation](https://chem.libretexts.org/Courses/Westminster_College/CHE_261_-_Organic_Chemistry_I/12%3A_Oxidation_and_Reduction_of_Carbonyls/12.1%3A_The_Oxidation_of_Alcohols/Oxidation_by_PCC_%28pyridinium_chlorochromate%29)
- [Harvard Myers notes: Suzuki mechanism](https://myers.faculty.chemistry.harvard.edu/file_url/135)
- [Princeton MacMillan notes: Norrish type I fragmentation](https://macmillan.princeton.edu/wp-content/uploads/unnamed-file.pdf)

For general substitution, elimination, carbonyl addition and aromatic mechanisms, the class references in `backend/app/domain/mechanisms.json` cite Brown, Iverson, Anslyn and Foote, *Organic Chemistry*, 9th ed. The linked sources above support the class-specific corrections; none is used as a copied drawing.
