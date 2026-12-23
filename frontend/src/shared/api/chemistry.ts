export interface Properties { canonical_smiles:string;formula:string;molecular_weight:number;exact_mass:number;logp:number;tpsa:number;h_bond_donors:number;h_bond_acceptors:number;rotatable_bonds:number;ring_count:number;heavy_atom_count:number }
export interface ReactionInfo { reactant_templates:number;product_templates:number;warning:string|null }
export interface ReactionPreview extends ReactionInfo { rxn_block:string }
async function post<T>(path:string,body:unknown):Promise<T>{const response=await fetch(`/api${path}`,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});const data=await response.json();if(!response.ok)throw new Error(data.detail??'요청 실패');return data as T}
export const chemistryApi={properties:(smiles:string)=>post<Properties>('/molecules/properties',{smiles}),reactionPreview:(smirks:string)=>post<ReactionPreview>('/reactions/preview',{smirks})}
