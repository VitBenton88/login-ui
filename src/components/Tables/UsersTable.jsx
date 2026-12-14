import { useRef, useState } from "react"
import Loader from '../Loader'
import LoadMoreButton from './LoadMoreButton'
import TableRegion from './TableRegion'
import usePaginatedList from '../../hooks/usePaginatedList'
import { useSession } from '../../contexts/SessionContext'
import { useNotification } from '../../contexts/NotificationContext'
import { deleteUserById, getAllUsers } from '../../api'

export default function UsersTable() {
  const { userId } = useSession()
  const { notify } = useNotification()
  const regionRef = useRef(null)
  const {
    items: users,
    remaining,
    loading,
    loadingMore,
    error,
    loadMore,
    removeItem
  } = usePaginatedList(getAllUsers, 'You no longer have permission to view users.')

  // Ids with a delete in flight: their buttons are disabled, and the ref
  // (which updates before that re-render does) drops a second click, so a
  // double click can't send a second DELETE that would 404 and toast.
  const [deletingIds, setDeletingIds] = useState(() => new Set())
  const deletingRef = useRef(new Set())

  const handleDelete = async id => {
    if (deletingRef.current.has(id)) return
    deletingRef.current.add(id)
    setDeletingIds(prev => new Set(prev).add(id))

    try {
      await deleteUserById(id);
      removeItem(id)
      // The focused Delete button is about to disappear with its row.
      regionRef.current?.focus()
      notify('Successfully deleted user.', 'success')
    } catch (err) {
      console.error(err)
      if (!err.cause?.sessionExpired) notify(err.message, 'error')
    } finally {
      deletingRef.current.delete(id)
      setDeletingIds(prev => {
        const next = new Set(prev)
        next.delete(id)
        return next
      })
    }
  }

  if (loading) return <Loader />
  if (error) return <p>{error}</p>

  return (
    <>
      <TableRegion label="Users" ref={regionRef}>
        <table>
          <thead>
            <tr>
              <th scope="col">Email</th>
              <th scope="col">Actions</th>
            </tr>
          </thead>
          <tbody>
            {users.map(user => (
              <tr key={user.id}>
                <td>
                  {user.email}
                </td>
                <td>
                  <button
                    type="button"
                    aria-label={`Delete ${user.email}`}
                    disabled={userId === user.id || deletingIds.has(user.id)}
                    onClick={() => handleDelete(user.id)}
                  >
                    Delete
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </TableRegion>
      {remaining > 0 && (
        <LoadMoreButton
          remaining={remaining}
          loadingMore={loadingMore}
          onLoadMore={loadMore}
          returnFocusRef={regionRef}
        />
      )}
    </>
  );
}
