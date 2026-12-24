from dataclasses import dataclass

CATEGORIES = ('Hydrolysis', 'Oxidation', 'Reduction', 'Substitution', 'Elimination',
              'Addition', 'Condensation', 'Rearrangement')


@dataclass(frozen=True)
class ReactionRule:
    id: str
    name: str
    category: str
    transformation: str
    conditions: str
    description: str
    smirks: str
    example: str


REACTION_LIBRARY: tuple[ReactionRule, ...] = (
    ReactionRule('ester_hydrolysis', 'Ester hydrolysis', 'Hydrolysis', 'Ester → carboxylic acid + alcohol',
                 'Aqueous acid or base; common drug degradation route',
                 'Water attacks the ester carbonyl and the C(acyl)–O bond breaks.',
                 '[C:1](=[O:2])[OX2:3][#6:4]>>[C:1](=[O:2])[OH].[OH:3][#6:4]', 'CC(=O)Oc1ccccc1C(=O)O'),
    ReactionRule('amide_hydrolysis', 'Amide hydrolysis', 'Hydrolysis', 'Amide → carboxylic acid + amine',
                 'Strong acid or base, heat; slower than ester hydrolysis',
                 'The C(acyl)–N bond breaks and the carbonyl gains an OH.',
                 '[C:1](=[O:2])[NX3:3]>>[C:1](=[O:2])[OH].[N:3]', 'CC(=O)Nc1ccc(O)cc1'),
    ReactionRule('nitrile_hydrolysis', 'Nitrile hydration', 'Hydrolysis', 'Nitrile → primary amide',
                 'Aqueous acid or base',
                 'Water adds across C≡N, giving an amide (which can hydrolyse further to an acid).',
                 '[C:1]#[N:2]>>[C:1](=O)[N:2]', 'CC#N'),
    ReactionRule('imine_hydrolysis', 'Imine hydrolysis', 'Hydrolysis', 'Imine → carbonyl + amine',
                 'Aqueous acid', 'The C=N bond is replaced by C=O, releasing the amine.',
                 '[C:1]=[NX2:2]>>[C:1]=O.[N:2]', 'CC=NC'),
    ReactionRule('primary_alcohol_oxidation', 'Primary alcohol oxidation', 'Oxidation', 'Primary alcohol → aldehyde',
                 'PCC, Swern, or autoxidation', 'The C–O single bond becomes a C=O double bond.',
                 '[CH2:1][OH:2]>>[CH1:1]=[O:2]', 'CCO'),
    ReactionRule('secondary_alcohol_oxidation', 'Secondary alcohol oxidation', 'Oxidation',
                 'Secondary alcohol → ketone', 'PCC, Jones reagent, or Swern',
                 'The carbinol C–O single bond becomes a C=O double bond.',
                 '[CH1:1]([#6:3])([#6:4])[OH:2]>>[C:1]([#6:3])([#6:4])=[O:2]', 'CC(O)C'),
    ReactionRule('aldehyde_oxidation', 'Aldehyde oxidation', 'Oxidation', 'Aldehyde → carboxylic acid',
                 'Air (autoxidation), Pinnick, or Tollens', 'A new C–OH bond forms on the aldehyde carbon.',
                 '[CX3H1:1](=[O:2])[#6:3]>>[C:1](=[O:2])([#6:3])[OH]', 'CC=O'),
    ReactionRule('sulfide_oxidation', 'Sulfide S-oxidation', 'Oxidation', 'Thioether → sulfoxide',
                 'Peroxides, mCPBA; common oxidative degradation', 'An oxygen is added to the sulfur atom.',
                 '[#6:1][SX2:2][#6:3]>>[#6:1][S:2](=O)[#6:3]', 'CSC'),
    ReactionRule('amine_n_oxidation', 'Amine N-oxidation', 'Oxidation', 'Tertiary amine → N-oxide',
                 'Peroxides, mCPBA; common oxidative degradation',
                 'The nitrogen lone pair forms an N–O bond, giving a charge-separated N-oxide.',
                 '[NX3;H0;!$(N[C,S,P]=[O,S,N]);!$(N#*);!$([N+]):1]>>[N+:1][O-]', 'CN(C)C'),
    ReactionRule('epoxidation', 'Alkene epoxidation', 'Oxidation', 'Alkene → epoxide', 'mCPBA or peroxides',
                 'The C=C π bond becomes a C–C σ bond and both carbons bond to one oxygen.',
                 '[C:1]=[C:2]>>[C:1]1[C:2]O1', 'C=CC'),
    ReactionRule('ketone_reduction', 'Carbonyl reduction', 'Reduction', 'Ketone or aldehyde → alcohol',
                 'NaBH4 or LiAlH4', 'The C=O double bond becomes a C–OH single bond.',
                 '[CX3;!$(C-[!#6;!#1]):1]=[O:2]>>[C:1]-[OH:2]', 'CC(=O)C'),
    ReactionRule('nitro_reduction', 'Nitro reduction', 'Reduction', 'Nitro → primary amine',
                 'H2 with Pd/C, or Fe/HCl', 'Both N–O bonds break and the nitrogen becomes a neutral NH2.',
                 '[#6:1][N+:2](=O)[O-]>>[#6:1][NH2+0:2]', 'c1ccccc1[N+](=O)[O-]'),
    ReactionRule('alkene_hydrogenation', 'Alkene hydrogenation', 'Reduction', 'Alkene → alkane', 'H2 with Pd/C',
                 'The C=C double bond becomes a C–C single bond.', '[C:1]=[C:2]>>[C:1]-[C:2]', 'C=CC'),
    ReactionRule('halide_substitution', 'Halide substitution by hydroxide', 'Substitution',
                 'Alkyl halide → alcohol', 'NaOH(aq); SN1 or SN2',
                 'The C–X bond breaks and a new C–O bond forms.', '[CX4:1][Cl,Br,I]>>[C:1][OH]', 'CCBr'),
    ReactionRule('fischer_esterification', 'Fischer esterification', 'Condensation',
                 'Carboxylic acid + alcohol → ester', 'Acid catalyst, heat; water is lost',
                 'The acid OH is lost and the alcohol oxygen bonds to the carbonyl carbon.',
                 '[C:1](=[O:2])[OH].[OH:3][CX4:4]>>[C:1](=[O:2])[O:3][C:4]', 'CC(=O)O.CCO'),
    ReactionRule('amide_coupling', 'Amide coupling', 'Condensation', 'Carboxylic acid + amine → amide',
                 'Coupling reagent (EDC, HATU) and base',
                 'The acid OH is lost and the amine nitrogen bonds to the carbonyl carbon.',
                 '[C:1](=[O:2])[OH].[NX3;H2,H1;!$(NC=O):3]>>[C:1](=[O:2])[N:3]', 'CC(=O)O.CN'),
    ReactionRule('imine_formation', 'Imine formation', 'Condensation', 'Aldehyde or ketone + primary amine → imine',
                 'Mild acid, water removal', 'The C=O oxygen is lost as water and a C=N bond forms.',
                 '[CX3;!$(C-[O,N,S]):1]=O.[NX3;H2;!$(NC=O):2]>>[C:1]=[N:2]', 'CC=O.CN'),
    ReactionRule('alcohol_dehydration', 'Alcohol dehydration', 'Elimination', 'Alcohol → alkene',
                 'Strong acid, heat (E1)', 'The C–OH bond and an adjacent C–H break, forming a C=C bond.',
                 '[C;!H0:1][CX4:2][OH]>>[C:1]=[C:2]', 'CC(C)O'),
    ReactionRule('dehydrohalogenation', 'Dehydrohalogenation', 'Elimination', 'Alkyl halide → alkene',
                 'Strong base such as KOtBu (E2)', 'The C–X bond and an adjacent C–H break, forming a C=C bond.',
                 '[C;!H0:1][CX4:2][Cl,Br,I]>>[C:1]=[C:2]', 'CC(C)Br'),
    ReactionRule('decarboxylation', 'β-Keto acid decarboxylation', 'Elimination', 'β-Keto acid → ketone + CO2',
                 'Gentle heating', 'The C–COOH bond breaks and CO2 is lost.',
                 '[C:1](=[O:2])[CX4:3][C](=O)[OH]>>[C:1](=[O:2])[C:3]', 'CC(=O)CC(=O)O'),
    ReactionRule('diels_alder', 'Diels–Alder cycloaddition', 'Addition', 'Diene + dienophile → cyclohexene',
                 'Heat; concerted [4+2] cycloaddition',
                 'Two new C–C σ bonds form and the diene double bonds shift to the middle.',
                 '[C:1]=[C:2]-[C:3]=[C:4].[C:5]=[C:6]>>[C:1]1-[C:2]=[C:3]-[C:4]-[C:6]-[C:5]-1', 'C=CC=C.C=C'),
    ReactionRule('keto_enol', 'Keto–enol tautomerism', 'Rearrangement', 'Ketone or aldehyde → enol',
                 'Acid or base catalysis; equilibrium favours the keto form',
                 'An α-hydrogen moves to oxygen; C=O becomes C–O and C–C becomes C=C.',
                 '[C;!H0:1][CX3;!$(C-[!#6;!#1]):2]=[O:3]>>[C:1]=[C:2][OH:3]', 'CC(C)=O'),
)
