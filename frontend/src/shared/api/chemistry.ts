export interface InorganicProfile { category:'ion'|'coordination'|'molecular'|'organic';net_charge:number;charged_atom_count:number;ionic_component_count:number;fragment_count:number;metal_symbols:string[];coordination_center_count:number;coordination_bond_count:number;solid_state:'unknown' }
export interface CoordinationCenter { atom:number;element:string;coordination_number:number;donor_atoms:number[];geometry:string;angular_deviation_deg:number|null }
export interface CoordinationGeometry { centers:CoordinationCenter[] }
export type InorganicFormat = 'xyz'|'sdf'|'mol2'|'cif'
export interface InorganicStructure {
 format:InorganicFormat
 atoms:{index:number;element:string;position:[number,number,number];label:string;ligand?:string}[]
 bonds:{a:number;b:number;kind:'covalent'|'coordination'}[]
 centers:(CoordinationCenter&{runner_up:{geometry:string;angular_deviation_deg:number}|null;distances:{atom:number;angstrom:number}[];isomer:{label:string;ligand:string}|null;donor_source:'manual'|'explicit'|'proximity'})[]
 ligands:{id:number;formula:string;atoms:number[];sites:{metal:number;donors:number[]}[];binding:'monodentate'|'chelating'|'bridging'|'chelating + bridging'}[]
 cell:{parameters:[number,number,number,number,number,number];vectors:[number,number,number][];space_group:string}|null
 bond_source:'explicit'|'proximity'
 note:string
}
export interface Properties { canonical_smiles:string;formula:string;molecular_weight:number;exact_mass:number;dbe:number|null;isotope_pattern:{m:number;m1:number;m2:number}|null;logp:number;tpsa:number;qed:number;qed_applicable:boolean;inorganic_profile:InorganicProfile;h_bond_donors:number;h_bond_acceptors:number;rotatable_bonds:number;amide_bond_count:number;ring_count:number;saturated_ring_count:number;aliphatic_ring_count:number;heterocycle_count:number;aromatic_ring_count:number;spiro_atom_count:number;bridgehead_atom_count:number;aromatic_atom_count:number;formal_charge:number;heteroatom_count:number;fraction_csp3:number;functional_groups:Record<FunctionalGroup,number>;stereocenters:{r:number;s:number;unassigned:number};double_bond_stereo:{e:number;z:number};scaffold_smiles:string }
export interface IupacName { name:string;cid:number;url:string }
export interface QuantumResult { smiles:string;method:string;xtb_version:string;geometry:string;charge:number;unpaired_electrons:number;homo_ev:number;lumo_ev:number;gap_ev:number;total_energy_hartree:number;dipole_debye:number;atom_charges:{atom:number;element:string;charge:number}[];fukui_indices:{atom:number;element:string;f_plus:number;f_minus:number}[];orbital_cubes:{homo:string;lumo:string};optimized_xyz:string }
export interface ReactionChanges { broken:string[];formed:string[];changed:string[] }
export interface ReactionInfo { reactant_templates:number;product_templates:number;changes:ReactionChanges;warning:string|null }
export interface ReactionCenter { reactant_atoms:number[];reactant_bonds:number[];product_atoms:number[];product_bonds:number[];changed_bonds:number[];atom_symbols:string[] }
export interface ReactionPreview extends ReactionInfo { rxn_block:string;center:ReactionCenter }
export interface ApplyOutcome { products:string;rxn_block:string;center:ReactionCenter }
export interface ApplyResult { rule_id:string|null;name:string;category:string;smirks:string;outcomes:ApplyOutcome[] }
export interface MechanismStep { element:string;text:string }
export interface MechanismElement { id:string;title:string;summary:string;use_when:string;source:string }
export interface MapGroup { id:string;label:string;family:string }
export interface MapNode { id:string;label:string;family:string;x:number;y:number;out:number;fill:string }
export interface MapEdgeRule { id:string;name:string;category:string;conditions:string;mechanism_class:string }
export interface MapEdge { from:string;to:string;path:string;color:string;category:string;width:number;rules:MapEdgeRule[] }
export interface ReactionMapData { nodes:MapNode[];edges:MapEdge[];columns:string[];column_x:number[];node_width:number;node_height:number;width:number;height:number;label_y:number;categories:{name:string;color:string}[];foundations:MapFoundations }
export interface PriorityLadder { label:string;kind:'order'|'sequence'|'cases';order:string[];note:string }
export interface MapFoundations { families:string[];elements:Record<string,string>;classes:(MechanismClass&{rules:string[]})[] }
export interface SimilarReaction { id:string;name:string;category:string;mechanism_class:string;transformation:string;smirks:string;score:number;shared:string[] }
export interface MechanismClass { id:string;title:string;family:string;summary:string;rate:string;substrate:string;stereochemistry:string;recognise:string;source:string;steps:string[];priorities:PriorityLadder[] }
export interface ReactionRule { id:string;name:string;category:string;stress:string;topic:string;transformation:string;conditions:string;description:string;smirks:string;example:string;caveat:string;source_title:string;source_url:string;example_products:string;changes:ReactionChanges;concepts:string[];textbook:string;from_group:string;to_group:string;mechanism:MechanismStep[];mechanism_class:string }
export interface ReactionLibrary { categories:string[];stresses:string[];topics:string[];elements:MechanismElement[];groups:MapGroup[];families:{id:string;title:string}[];classes:MechanismClass[];class_families:string[];mechanism_source:string;reactions:ReactionRule[] }
export interface Concept { id:string;title:string;summary:string;body:string[];examples:string[] }
export type FunctionalGroup = 'fg_hydroxyl'|'fg_phenol'|'fg_ether'|'fg_carbonyl'|'fg_aldehyde'|'fg_ketone'|'fg_amine'|'fg_amide'|'fg_carbonyl_nitrogen'|'fg_carbamic_acid'|'fg_carboxylic_acid'|'fg_carboxylate'|'fg_ester'|'fg_carbamate'|'fg_carbonate'|'fg_anhydride'|'fg_acyl_halide'|'fg_thioester'|'fg_other_carbonyl'|'fg_nitrile'|'fg_imine'|'fg_nitro'|'fg_halide'|'fg_thiol'|'fg_thioether'|'fg_sulfoxide'|'fg_sulfonamide'|'fg_sulfone'|'fg_phosphate'|'fg_phosphonate'|'fg_alkene'|'fg_alkyne'
export type StructureFeature = 'aromatic_rings'|'aromatic_atoms'|'rings'|'saturated_rings'|'aliphatic_rings'|'heterocycles'|'spiro_atoms'|'bridgehead_atoms'|'amide_bonds'|'formal_charge'|'heteroatoms'|'rotatable_bonds'|'sp3_carbons'|'stereo_r'|'stereo_s'|'stereo_unassigned'|'stereo_e'|'stereo_z'|'core_scaffold'|FunctionalGroup
export interface HighlightResult { atom_indices:number[];bond_indices:number[] }
export interface AtomMapping { drawing_indices:number[] }
async function get<T>(path:string):Promise<T>{const response=await fetch(`/api${path}`);const data=await response.json();if(!response.ok)throw new Error(data.detail??'Request failed');return data as T}
async function post<T>(path:string,body:unknown):Promise<T>{const response=await fetch(`/api${path}`,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});const data=await response.json();if(!response.ok)throw new Error(data.detail??'Request failed');return data as T}
export const chemistryApi={properties:(smiles:string)=>post<Properties>('/molecules/properties',{smiles}),coordinationGeometry:(xyz:string)=>post<CoordinationGeometry>('/molecules/coordination-geometry',{xyz}),inorganicStructure:(content:string,format:InorganicFormat,donor_overrides?:Record<string,number[]>)=>post<InorganicStructure>('/molecules/inorganic-structure',{content,format,donor_overrides}),iupacName:(smiles:string)=>post<IupacName|null>('/molecules/iupac-name',{smiles}),quantum:(smiles:string,unpaired_electrons:number)=>post<QuantumResult>('/molecules/quantum',{smiles,unpaired_electrons}),highlight:(molfile:string,feature:StructureFeature)=>post<HighlightResult>('/molecules/highlight',{molfile,feature}),atomMapping:(molfile:string,smiles:string)=>post<AtomMapping>('/molecules/atom-mapping',{molfile,smiles}),reactionPreview:(smirks:string)=>post<ReactionPreview>('/reactions/preview',{smirks}),applyReaction:(reactants:string,smirks?:string)=>post<ApplyResult[]>('/reactions/apply',{reactants,smirks:smirks??null}),reactionLibrary:()=>get<ReactionLibrary>('/reactions/library'),concepts:()=>get<Concept[]>('/reactions/concepts'),reactionMap:()=>get<ReactionMapData>('/reactions/map-data'),similarReactions:(smirks:string)=>post<SimilarReaction[]>('/reactions/similar',{smirks})}
