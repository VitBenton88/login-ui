import { useRef } from 'react'
import Loader from '../Loader'
import LoadMoreButton from './LoadMoreButton'
import TableRegion from './TableRegion'
import usePaginatedList from '../../hooks/usePaginatedList'
import { getAllLogs } from '../../api'

export default function LogsTable() {
  const regionRef = useRef(null)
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
      <TableRegion label="Logs" ref={regionRef}>
        <table>
          <thead>
            <tr>
              <th scope="col">Email</th>
              <th scope="col">Success</th>
              <th scope="col">Message</th>
              <th scope="col">Timestamp</th>
            </tr>
          </thead>
          <tbody>
            {logs.map(log => (
              <tr key={log.id}>
                <td>
                  {log.email}
                </td>
                <td>
                  <span role="img" aria-label={log.success ? 'Succeeded' : 'Failed'}>
                    {log.success ? '✅' : '❌'}
                  </span>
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
