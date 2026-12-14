import Loader from '../Loader'
import usePaginatedList from '../../hooks/usePaginatedList'
import { getAllLogs } from '../../api'

export default function LogsTable() {
  const {
    items: logs,
    remaining,
    loading,
    loadingMore,
    error,
    loadMore
  } = usePaginatedList(getAllLogs, 'You no longer have permission to view logs.')

  if (loading) return <Loader />
  if (error) return <p>{error}</p>
  if (!logs.length) return <p>No logs found.</p>

  return (
    <>
      <table>
        <thead>
          <tr>
            <th>Email</th>
            <th>Success</th>
            <th>Message</th>
            <th>Timestamp</th>
          </tr>
        </thead>
        <tbody>
          {logs.map(log => (
            <tr key={log.id}>
              <td>
                {log.email}
              </td>
              <td>
                {log.success ? '✅' : '❌'}
              </td>
              <td>
                {log.message}
              </td>
              <td>
                {log.timestamp}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      {remaining > 0 && (
        <button type="button" onClick={loadMore} disabled={loadingMore}>
          {loadingMore ? 'Loading…' : `Load more (${remaining} remaining)`}
        </button>
      )}
    </>
  );
}
