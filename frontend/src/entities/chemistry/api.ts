import type { Properties, CoordinationGeometry, InorganicFormat, InorganicStructure, IupacName, QuantumEligibility, QuantumResult, StructureFeature, HighlightResult, AtomMapping, ReactionPreview, ApplyResult, ReactionLibrary, Concept, ReactionMapData, SimilarReaction } from './model'

export * from './model'

async function get<T>(path:string):Promise<T>{const response=await fetch(`/api${path}`);const data=await response.json();if(!response.ok)throw new Error(data.detail??'Request failed');return data as T}
export class ChemistryRequestError extends Error {
  readonly status: number
  readonly retryAfter: string | null

  constructor(message: string, status: number, retryAfter: string | null) {
    super(message)
    this.status = status
    this.retryAfter = retryAfter
  }
}

async function post<T>(path: string, body: unknown, signal?: AbortSignal): Promise<T> {
  const response = await fetch(`/api${path}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
    signal,
  })
  if (!response.ok) {
    const data = await response.json().catch(() => null)
    throw new ChemistryRequestError(
      typeof data?.detail === 'string' ? data.detail : 'Request failed',
      response.status,
      response.headers.get('Retry-After'),
    )
  }
  return response.json()
}
export const chemistryApi={properties:(smiles:string,signal?:AbortSignal)=>post<Properties>('/molecules/properties',{smiles},signal),coordinationGeometry:(xyz:string)=>post<CoordinationGeometry>('/molecules/coordination-geometry',{xyz}),inorganicStructure:(content:string,format:InorganicFormat,donor_overrides?:Record<string,number[]>)=>post<InorganicStructure>('/molecules/inorganic-structure',{content,format,donor_overrides}),iupacName:(smiles:string)=>post<IupacName|null>('/molecules/iupac-name',{smiles}),quantumEligibility:(smiles:string,unpaired_electrons:number)=>post<QuantumEligibility>('/molecules/quantum/eligibility',{smiles,unpaired_electrons}),quantum:(smiles:string,unpaired_electrons:number)=>post<QuantumResult>('/molecules/quantum',{smiles,unpaired_electrons}),highlight:(molfile:string,feature:StructureFeature)=>post<HighlightResult>('/molecules/highlight',{molfile,feature}),atomMapping:(molfile:string,smiles:string)=>post<AtomMapping>('/molecules/atom-mapping',{molfile,smiles}),reactionPreview:(smirks:string)=>post<ReactionPreview>('/reactions/preview',{smirks}),applyReaction:(reactants:string,smirks?:string)=>post<ApplyResult[]>('/reactions/apply',{reactants,smirks:smirks??null}),reactionLibrary:()=>get<ReactionLibrary>('/reactions/library'),concepts:()=>get<Concept[]>('/reactions/concepts'),reactionMap:()=>get<ReactionMapData>('/reactions/map-data'),similarReactions:(smirks:string)=>post<SimilarReaction[]>('/reactions/similar',{smirks})}
