export interface Properties { canonical_smiles:string;formula:string;molecular_weight:number;exact_mass:number;logp:number;tpsa:number;h_bond_donors:number;h_bond_acceptors:number;rotatable_bonds:number;ring_count:number;heavy_atom_count:number;aromatic_ring_count:number;aromatic_atom_count:number;formal_charge:number;heteroatom_count:number;fraction_csp3:number }
export interface ReactionInfo { reactant_templates:number;product_templates:number;warning:string|null }
export interface ReactionPreview extends ReactionInfo { rxn_block:string }
export type StructureFeature = 'aromatic_rings'|'aromatic_atoms'|'rings'|'formal_charge'|'heteroatoms'|'rotatable_bonds'|'heavy_atoms'|'sp3_carbons'
export interface HighlightResult { atom_indices:number[];bond_indices:number[] }
async function post<T>(path:string,body:unknown):Promise<T>{const response=await fetch(`/api${path}`,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});const data=await response.json();if(!response.ok)throw new Error(data.detail??'Request failed');return data as T}
export const chemistryApi={properties:(smiles:string)=>post<Properties>('/molecules/properties',{smiles}),highlight:(molfile:string,feature:StructureFeature)=>post<HighlightResult>('/molecules/highlight',{molfile,feature}),reactionPreview:(smirks:string)=>post<ReactionPreview>('/reactions/preview',{smirks})}
