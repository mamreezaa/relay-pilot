import EditForm from './EditForm'
import type { Group } from './grouping'
import PencilButton from './PencilButton'
import type { ItemEditing } from './useItemEdit'

export default function GroupHeading({ group, editing }: { group: Group; editing: ItemEditing }) {
  const { edit } = editing
  return (
    <div className="group-heading">
      {edit?.kind === 'group' && edit.id === group.id ? (
        <EditForm label="Group name" edit={edit} editing={editing} />
      ) : (
        <>
          <h2>{group.name}</h2>
          <PencilButton kind="group" id={group.id} text={group.name} editing={editing} />
        </>
      )}
    </div>
  )
}
