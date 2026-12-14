import { useSession } from '../../contexts/SessionContext'

export default function SessionUserTable() {
  const { user } = useSession()

  return (
    <table aria-label="Your account">
      <thead>
        <tr>
          <th scope="col">Email</th>
          <th scope="col">Created</th>
        </tr>
      </thead>
      <tbody>
        <tr>
          <td>
            {user.email}
          </td>
          <td>
            {user.created}
          </td>
        </tr>
      </tbody>
    </table>
  );
}
