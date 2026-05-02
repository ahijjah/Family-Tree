export interface Person {
  id: string
  tree_id: string
  full_name: string
  gender: 'male' | 'female'
  birth_year: number | null
  death_year: number | null
  is_spine_member: boolean
}

export interface ParentLink {
  id: string
  tree_id: string
  child_person_id: string
  primary_parent_person_id: string
}

export interface SpouseLink {
  id: string
  tree_id: string
  person_id: string
  spouse_person_id: string
}

export interface ChildSpouseAssociation {
  id: string
  tree_id: string
  child_person_id: string
  primary_parent_person_id: string
  associated_spouse_person_id: string
}

export interface PendingChange {
  id: string
  action_type: string
  payload_json: Record<string, unknown>
  old_data_json: Record<string, unknown> | null
  submitter_email: string
  affected_person_id: string | null
  created_at: string
  status: string
}

export interface TreeState {
  persons: Record<string, Person>
  childrenOf: Record<string, string[]>
  parentOf: Record<string, string>
  spousesOf: Record<string, string[]>
  assocOf: Record<string, ChildSpouseAssociation[]>
  spouseLinks: SpouseLink[]
  pendingOf: Record<string, PendingChange[]>
}
