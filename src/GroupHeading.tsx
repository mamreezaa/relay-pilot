import EditForm from './EditForm'
import type { Group } from './grouping'
import PencilButton from './PencilButton'
import TrashButton from './TrashButton'
import { trashId } from './useGroupDelete'
import type { ItemEditing } from './useItemEdit'

export default function GroupHeading({
  group,
  editing,
  onDelete,
}: {
  group: Group
  editing: ItemEditing
  onDelete: () => void
}) {
  const { edit } = editing
  return (
    <div className="group-heading">
      {edit?.kind === 'group' && edit.id === group.id ? (
        <EditForm label="Group name" edit={edit} editing={editing} />
      ) : (
        <>
          <h2>{group.name}</h2>
          <PencilButton kind="group" id={group.id} text={group.name} editing={editing} />
          <TrashButton id={trashId(group.id)} text={group.name} onDelete={onDelete} />
        </>
      )}
    </div>
  )
}
