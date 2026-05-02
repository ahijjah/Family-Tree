'use client'
import { useEffect, useState, useCallback } from 'react'
import Spinner from '@/components/ui/Spinner'
import ErrorMessage from '@/components/ui/ErrorMessage'
import PersonNode from './PersonNode'
import AddPersonModal from './AddPersonModal'
import type { TreeState, Person, ParentLink, SpouseLink, ChildSpouseAssociation, PendingChange } from './types'

interface TreeViewClientProps {
  treeId: string
  role: string
  lineageMode: string
}

function buildState(data: {
  persons: Person[]
  parentLinks: ParentLink[]
  spouseLinks: SpouseLink[]
  childSpouseAssociations: ChildSpouseAssociation[]
  pendingChanges: PendingChange[]
}): TreeState {
  const persons: Record<string, Person> = {}
  const childrenOf: Record<string, string[]> = {}
  const parentOf: Record<string, string> = {}
  const spousesOf: Record<string, string[]> = {}
  const assocOf: Record<string, ChildSpouseAssociation[]> = {}
  const pendingOf: Record<string, PendingChange[]> = {}

  for (const p of data.persons) {
    persons[p.id] = p
    childrenOf[p.id] = []
    spousesOf[p.id] = []
  }
  for (const l of data.parentLinks) {
    childrenOf[l.primary_parent_person_id] = [...(childrenOf[l.primary_parent_person_id] ?? []), l.child_person_id]
    parentOf[l.child_person_id] = l.primary_parent_person_id
  }
  for (const s of data.spouseLinks) {
    spousesOf[s.person_id] = [...(spousesOf[s.person_id] ?? []), s.spouse_person_id]
    spousesOf[s.spouse_person_id] = [...(spousesOf[s.spouse_person_id] ?? []), s.person_id]
  }
  for (const a of data.childSpouseAssociations) {
    assocOf[a.child_person_id] = [...(assocOf[a.child_person_id] ?? []), a]
  }
  for (const pc of data.pendingChanges) {
    const key = pc.affected_person_id
    if (key) {
      pendingOf[key] = [...(pendingOf[key] ?? []), pc]
    }
  }
  return { persons, childrenOf, parentOf, spousesOf, assocOf, spouseLinks: data.spouseLinks, pendingOf }
}

export default function TreeViewClient({ treeId, role, lineageMode }: TreeViewClientProps) {
  const [state, setState] = useState<TreeState | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [addRootOpen, setAddRootOpen] = useState(false)

  const load = useCallback(async () => {
    try {
      const res = await fetch(`/api/trees/${treeId}/persons`)
      if (!res.ok) { setError('Failed to load tree'); return }
      const data = await res.json()
      setState(buildState(data))
    } catch {
      setError('Network error loading tree')
    } finally {
      setLoading(false)
    }
  }, [treeId])

  useEffect(() => { load() }, [load])

  function onPersonAdded(person: Person, parentLink?: ParentLink, childSpouseAssociation?: ChildSpouseAssociation) {
    setState(prev => {
      if (!prev) return prev
      const newPersons = { ...prev.persons, [person.id]: person }
      const newChildrenOf = { ...prev.childrenOf, [person.id]: [] }
      const newSpousesOf = { ...prev.spousesOf, [person.id]: [] }
      const newParentOf = { ...prev.parentOf }
      const newAssocOf = { ...prev.assocOf }
      if (parentLink) {
        const parentId = parentLink.primary_parent_person_id
        newChildrenOf[parentId] = [...(prev.childrenOf[parentId] ?? []), person.id]
        newParentOf[person.id] = parentId
      }
      if (childSpouseAssociation) {
        newAssocOf[person.id] = [childSpouseAssociation]
      }
      return { ...prev, persons: newPersons, childrenOf: newChildrenOf, parentOf: newParentOf, spousesOf: newSpousesOf, assocOf: newAssocOf }
    })
  }

  function onPersonDeleted(personId: string) {
    setState(prev => {
      if (!prev) return prev
      const newPersons = { ...prev.persons }
      delete newPersons[personId]
      const newChildrenOf = { ...prev.childrenOf }
      const parentId = prev.parentOf[personId]
      if (parentId) {
        newChildrenOf[parentId] = (prev.childrenOf[parentId] ?? []).filter(id => id !== personId)
      }
      delete newChildrenOf[personId]
      const newParentOf = { ...prev.parentOf }
      delete newParentOf[personId]
      const newSpousesOf = { ...prev.spousesOf }
      for (const sid of (prev.spousesOf[personId] ?? [])) {
        newSpousesOf[sid] = (newSpousesOf[sid] ?? []).filter(id => id !== personId)
      }
      delete newSpousesOf[personId]
      const newAssocOf = { ...prev.assocOf }
      delete newAssocOf[personId]
      const newSpouseLinks = prev.spouseLinks.filter(l => l.person_id !== personId && l.spouse_person_id !== personId)
      return { ...prev, persons: newPersons, childrenOf: newChildrenOf, parentOf: newParentOf, spousesOf: newSpousesOf, assocOf: newAssocOf, spouseLinks: newSpouseLinks }
    })
  }

  function onAssocUpdated(personId: string, assoc: ChildSpouseAssociation | null) {
    setState(prev => {
      if (!prev) return prev
      const newAssocOf = { ...prev.assocOf }
      if (assoc) {
        newAssocOf[personId] = [assoc]
      } else {
        delete newAssocOf[personId]
      }
      return { ...prev, assocOf: newAssocOf }
    })
  }

  function onSpouseAdded(spouseLink: SpouseLink, newPerson?: Person) {
    setState(prev => {
      if (!prev) return prev
      const newPersons = newPerson ? { ...prev.persons, [newPerson.id]: newPerson } : prev.persons
      const newSpousesOf = { ...prev.spousesOf }
      newSpousesOf[spouseLink.person_id] = [...(prev.spousesOf[spouseLink.person_id] ?? []), spouseLink.spouse_person_id]
      newSpousesOf[spouseLink.spouse_person_id] = [...(prev.spousesOf[spouseLink.spouse_person_id] ?? []), spouseLink.person_id]
      const newChildren = newPerson ? { ...prev.childrenOf, [newPerson.id]: [] } : prev.childrenOf
      return { ...prev, persons: newPersons, childrenOf: newChildren, spousesOf: newSpousesOf, spouseLinks: [...prev.spouseLinks, spouseLink] }
    })
  }

  if (loading) return <div className="flex items-center justify-center py-24"><Spinner /></div>
  if (error) return <div className="p-6"><ErrorMessage message={error} /></div>
  if (!state) return null

  const roots = Object.keys(state.persons).filter(
    id => !state.parentOf[id] && state.persons[id].is_spine_member
  )
  const canEdit = ['super_admin', 'admin', 'editor', 'contributor'].includes(role)

  return (
    <div className="p-4 sm:p-8 overflow-x-auto min-h-full">
      {roots.length === 0 && (
        <div className="flex flex-col items-center py-16 gap-4">
          <p className="text-gray-500 text-sm">This tree is empty. Add the first person to get started.</p>
          {canEdit && (
            <button
              onClick={() => setAddRootOpen(true)}
              className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-indigo-600 hover:bg-indigo-700 rounded-lg transition-colors"
            >
              Add first person
            </button>
          )}
        </div>
      )}

      {roots.length > 0 && (
        <div className="flex flex-col items-start gap-8">
          {roots.map(rootId => (
            <SubTree
              key={rootId}
              personId={rootId}
              state={state}
              treeId={treeId}
              role={role}
              lineageMode={lineageMode}
              onPersonAdded={onPersonAdded}
              onPersonDeleted={onPersonDeleted}
              onSpouseAdded={onSpouseAdded}
              onAssocUpdated={onAssocUpdated}
              onRefreshNeeded={load}
              depth={0}
            />
          ))}
          {canEdit && (
            <button
              onClick={() => setAddRootOpen(true)}
              className="text-xs text-indigo-600 hover:text-indigo-800 border border-dashed border-indigo-300 px-3 py-2 rounded-lg hover:border-indigo-500 transition-colors mt-4"
            >
              + Add another root person
            </button>
          )}
        </div>
      )}

      <AddPersonModal
        open={addRootOpen}
        onClose={() => setAddRootOpen(false)}
        treeId={treeId}
        mode="root"
        role={role}
        onSuccess={(person, parentLink) => {
          setAddRootOpen(false)
          onPersonAdded(person, parentLink, undefined)
        }}
      />
    </div>
  )
}

function SubTree({
  personId, state, treeId, role, lineageMode,
  onPersonAdded, onPersonDeleted, onSpouseAdded, onAssocUpdated, onRefreshNeeded, depth,
}: {
  personId: string
  state: TreeState
  treeId: string
  role: string
  lineageMode: string
  onPersonAdded: (p: Person, link?: ParentLink, childSpouseAssociation?: ChildSpouseAssociation) => void
  onPersonDeleted: (personId: string) => void
  onSpouseAdded: (l: SpouseLink, p?: Person) => void
  onAssocUpdated: (personId: string, assoc: ChildSpouseAssociation | null) => void
  onRefreshNeeded: () => void
  depth: number
}) {
  const person = state.persons[personId]
  if (!person) return null
  const children = state.childrenOf[personId] ?? []
  const spouseIds = state.spousesOf[personId] ?? []
  const childAssoc = state.assocOf[personId]?.[0]
  const pendingChanges = state.pendingOf[personId] ?? []

  const primaryParentId = state.parentOf[personId]
  const parentSpouseIds = primaryParentId ? (state.spousesOf[primaryParentId] ?? []) : []

  return (
    <div className="flex flex-col items-start">
      <PersonNode
        person={person}
        spouseIds={spouseIds}
        persons={state.persons}
        childAssoc={childAssoc}
        primaryParentId={primaryParentId}
        parentSpouseIds={parentSpouseIds}
        pendingChanges={pendingChanges}
        treeId={treeId}
        role={role}
        lineageMode={lineageMode}
        onPersonAdded={onPersonAdded}
        onPersonDeleted={onPersonDeleted}
        onSpouseAdded={onSpouseAdded}
        onAssocUpdated={onAssocUpdated}
        onRefreshNeeded={onRefreshNeeded}
      />

      {children.length > 0 && (
        <div className="ml-8 mt-0 pl-6 border-l-2 border-gray-200 flex flex-col gap-6 pt-4">
          {children.map(childId => (
            <SubTree
              key={childId}
              personId={childId}
              state={state}
              treeId={treeId}
              role={role}
              lineageMode={lineageMode}
              onPersonAdded={onPersonAdded}
              onPersonDeleted={onPersonDeleted}
              onSpouseAdded={onSpouseAdded}
              onAssocUpdated={onAssocUpdated}
              onRefreshNeeded={onRefreshNeeded}
              depth={depth + 1}
            />
          ))}
        </div>
      )}
    </div>
  )
}
