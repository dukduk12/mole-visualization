# Reaction rule mechanism audit

The 168 library rules were checked against their stated reagent, example, mechanism class, and step text. Each SMIRKS was run on its example, and counterexample substrates were tested for the most consequential overmatches. The rule editor records **net connectivity changes**. Its products do not encode yields, competing products, transition states, or stereochemical assignments.

## Corrections made

| Area | Correction |
| --- | --- |
| Classification | Nitrile hydration, benzylic oxidation, disulfide formation, Sandmeyer substitution, enol ether hydrolysis, aldose oxidation, photochemical [2+2], amide dehydration, and organocuprate coupling now use mechanism classes that match their described paths. |
| Elementary steps | Hofmann rearrangement has one N-bromination; photochemical homolysis is distinguished from heterolysis; Pd/C hydrogenation is described as a surface process; Norrish, photo-Fries, Paternò–Büchi, and photopinacol examples no longer claim a radical chain where no propagation occurs. |
| Scope | Aldose rules exclude formamides and formates; Hofmann elimination requires quaternary ammonium; E1 dehydration excludes primary alcohols; amide dehydration excludes ureas and carbamates; terminal epoxide rules choose the less hindered carbon; Claisen donors require two alpha hydrogens under the stated alkoxide conditions. |
| Conditions and examples | KOtBu is distinguished from a Zaitsev-leaning smaller base; phenol/aniline azo coupling pH is separated; Friedel–Crafts alkylation, Heck, Michael, Diels–Alder, photochemical [2+2], Cope, Peterson, and photopinacol examples were revised where the prior substrate was misleading or unreactive under the stated conditions. |

Many net SMIRKS can correspond to several mechanisms. The library now states its **representative reagent path first**, then its scope limit. For example, acid and base ester hydrolysis, acid and enzyme glycoside cleavage, and chlorite versus air aldehyde oxidation should not be read as the same elementary sequence.

The reaction map's energy and stereochemistry sketches illustrate selected representative mechanisms. Their heights and shapes are qualitative, and the drawn stereochemistry is not generated from an arbitrary input SMIRKS. The playback control supports 0.5×, 1×, 2×, and pause.

## Core references

- [OpenStax: Hofmann rearrangement](https://openstax.org/books/organic-chemistry/pages/24-6-synthesis-of-amines)
- [OpenStax: Friedel–Crafts alkylation and rearrangement](https://openstax.org/books/organic-chemistry/pages/16-3-alkylation-and-acylation-of-aromatic-rings-the-friedel-crafts-reaction)
- [Kwan et al., concerted SNAr mechanisms](https://www.nature.com/articles/s41557-018-0079-7)
- [Poplata et al., photochemical cycloadditions](https://pmc.ncbi.nlm.nih.gov/articles/PMC5025837/)
- [Callahan et al., urea decomposition](https://pubmed.ncbi.nlm.nih.gov/16076178/)
- [Carrow and Hartwig, Suzuki transmetalation](https://pmc.ncbi.nlm.nih.gov/articles/PMC3041853/)
- [Isbell et al., bromine oxidation of aldoses](https://nvlpubs.nist.gov/nistpubs/jres/066/3/V66.N03.A04.pdf)
