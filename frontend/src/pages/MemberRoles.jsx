import { useEffect, useRef, useState } from "react";
import AdminBar from "../components/AdminBar";
import { useAuthContext } from "../context/AuthContext";
import { TIMEZONE, zonedMidnight } from "../utils/calendar/calendar";

const ROLES = "/api/v1/roles";
const MANAGE_ACCESS = "users.roles.manage";
const dateLabel = new Intl.DateTimeFormat("en-US", {
  dateStyle: "medium",
  timeZone: TIMEZONE,
});
const expirationLabel = new Intl.DateTimeFormat("en-US", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: TIMEZONE,
});

class AccessError extends Error {}

async function roleRequest(path, options) {
  const response = await fetch(`${ROLES}${path}`, {
    signal: AbortSignal.timeout(15000),
    ...options,
  });
  if (response.status === 401 || response.status === 403)
    throw new AccessError(
      "You no longer have access. Refresh the page to check your permissions.",
    );
  const result = await response.json();
  if (!response.ok) throw new Error(result.message || "The request failed.");
  return result;
}

function memberName(member) {
  return member.uDisplayName || member.uEmail;
}

function Assignments({ member }) {
  const path = `/users/${member._id}/assignments`;
  const [roles, setRoles] = useState(null);
  const [assignments, setAssignments] = useState(null);
  const [roleId, setRoleId] = useState("");
  const [termEnd, setTermEnd] = useState("");
  const [loading, setLoading] = useState(true);
  const [reload, setReload] = useState(0);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  useEffect(() => {
    let current = true;
    Promise.all([roleRequest(""), roleRequest(path)])
      .then(([catalog, result]) => {
        if (!current) return;
        setRoles(catalog.roles.filter((role) => role.isActive));
        setAssignments(result.assignments);
      })
      .catch((err) => {
        if (current) setError(`Could not load roles: ${err.message}`);
      })
      .finally(() => {
        if (current) setLoading(false);
      });
    return () => {
      current = false;
    };
  }, [path, reload]);

  function refresh() {
    setError("");
    setLoading(true);
    setReload((value) => value + 1);
  }

  async function save(path, options, success) {
    setPending(true);
    setError("");
    setNotice("");
    try {
      await roleRequest(path, options);
    } catch (err) {
      setError(
        err.name === "TimeoutError" || err instanceof TypeError
          ? "Could not confirm the change. Refresh roles before trying again."
          : err.message,
      );
      if (
        err.name === "TimeoutError" ||
        err instanceof TypeError ||
        err instanceof AccessError
      )
        setAssignments(null);
      setPending(false);
      return false;
    }
    try {
      const result = await roleRequest(`/users/${member._id}/assignments`);
      setAssignments(result.assignments);
      setNotice(success);
    } catch {
      setAssignments(null);
      setNotice(`${success} Refresh roles to see the latest assignments.`);
    } finally {
      setPending(false);
    }
    return true;
  }

  async function assign(event) {
    event.preventDefault();
    const role = roles.find((item) => item._id === roleId);
    if (!role || !termEnd || pending) return;
    const [year, month, day] = termEnd.split("-").map(Number);
    const expiration = zonedMidnight(year, month - 1, day + 1);
    if (Number.isNaN(expiration.getTime()) || expiration <= new Date()) {
      setError("Choose a term end date that has not passed (Pacific time).");
      return;
    }
    const through = dateLabel.format(expiration.getTime() - 1);
    const warning = role.permissions.includes(MANAGE_ACCESS)
      ? "\n\nThis role can grant and revoke access for other members."
      : "";
    if (
      !window.confirm(
        `Assign ${role.roleName} to ${memberName(member)} (${member.uEmail}) through ${through}, Pacific time?${warning}`,
      )
    )
      return;
    if (
      await save(
        path,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ roleId, expiresAt: expiration.toISOString() }),
        },
        `${role.roleName} assigned.`,
      )
    ) {
      setRoleId("");
      setTermEnd("");
    }
  }

  function revoke(assignment) {
    const name = assignment.roleId?.roleName || "Unknown role";
    if (
      !pending &&
      window.confirm(
        `Remove ${name} from ${memberName(member)} (${member.uEmail})?`,
      )
    ) {
      void save(
        `${path}/${assignment._id}`,
        { method: "DELETE" },
        `${name} removed.`,
      );
    }
  }

  const assignedIds = new Set(
    assignments?.map((assignment) => assignment.roleId?._id),
  );
  const availableRoles = roles?.filter((role) => !assignedIds.has(role._id));

  return (
    <section
      aria-labelledby="member-roles-heading"
      className="shopAdmin__panel"
    >
      <h2 id="member-roles-heading">Roles for {memberName(member)}</h2>
      <p>{member.uEmail}</p>
      {loading && <p role="status">Loading roles…</p>}
      {notice && <p role="status">{notice}</p>}
      {error && <p role="alert">{error}</p>}
      {!loading && (!assignments || error) && (
        <button
          type="button"
          className="shopAdmin__button"
          disabled={pending}
          onClick={refresh}
        >
          Refresh roles
        </button>
      )}
      {assignments && (
        <>
          {!assignments.length && <p>No role assignments.</p>}
          {!!assignments.length && (
            <ul>
              {assignments.map((assignment) => {
                const expiration =
                  assignment.expiresAt && new Date(assignment.expiresAt);
                const expired = expiration && expiration <= new Date();
                const name = assignment.roleId?.roleName || "Unknown role";
                return (
                  <li key={assignment._id}>
                    <strong>{name}</strong>
                    {" — "}
                    {expired
                      ? "Expired (remove to assign again)"
                      : expiration
                        ? `Expires ${expirationLabel.format(expiration)}, Pacific time`
                        : "No expiration"}{" "}
                    <button
                      type="button"
                      className="shopAdmin__button"
                      aria-label={`Remove ${name}`}
                      disabled={pending || loading}
                      onClick={() => revoke(assignment)}
                    >
                      Remove
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
          {availableRoles?.length ? (
            <form onSubmit={assign}>
              <fieldset disabled={pending || loading}>
                <legend>Assign a role</legend>
                <p>
                  <label htmlFor="member-role">Role</label>{" "}
                  <select
                    id="member-role"
                    value={roleId}
                    onChange={(event) => setRoleId(event.target.value)}
                    required
                  >
                    <option value="">Choose a role</option>
                    {availableRoles.map((role) => (
                      <option key={role._id} value={role._id}>
                        {role.roleName}
                      </option>
                    ))}
                  </select>
                </p>
                <p>
                  <label htmlFor="member-term-end">
                    Term end date (Pacific time)
                  </label>{" "}
                  <input
                    id="member-term-end"
                    type="date"
                    value={termEnd}
                    onChange={(event) => setTermEnd(event.target.value)}
                    required
                  />
                </p>
                <button
                  type="submit"
                  className="shopAdmin__button shopAdmin__button--primary"
                >
                  Review assignment
                </button>
              </fieldset>
            </form>
          ) : (
            <p>No active roles available to assign.</p>
          )}
        </>
      )}
    </section>
  );
}

function MemberSearch() {
  const [query, setQuery] = useState("");
  const [result, setResult] = useState(null);
  const [member, setMember] = useState(null);
  const searchVersion = useRef(0);

  async function search(event) {
    event.preventDefault();
    const version = ++searchVersion.current;
    setMember(null);
    const term = query.trim();
    if (term.length < 2) {
      setResult({ error: "Enter at least two characters." });
      return;
    }
    setResult({ loading: true });
    try {
      const { users, truncated } = await roleRequest(
        `/users?${new URLSearchParams({ search: term })}`,
      );
      if (version === searchVersion.current) setResult({ users, truncated });
    } catch (err) {
      if (version === searchVersion.current)
        setResult({ error: `Search failed: ${err.message}` });
    }
  }

  return (
    <>
      <section className="shopAdmin__panel">
        <form onSubmit={search}>
          <label htmlFor="member-search">Name, UW email, or NetID</label>{" "}
          <input
            id="member-search"
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            required
          />{" "}
          <button
            type="submit"
            className="shopAdmin__button shopAdmin__button--primary"
          >
            Search
          </button>
        </form>
        {result?.loading && <p role="status">Searching…</p>}
        {result?.error && <p role="alert">{result.error}</p>}
        {result?.users?.length === 0 && (
          <p role="status">
            No matching members. They may need to sign in with UW first.
          </p>
        )}
        {!!result?.users?.length && (
          <ul aria-label="Matching members">
            {result.users.map((item) => (
              <li key={item._id}>
                <button
                  type="button"
                  className="shopAdmin__button"
                  aria-pressed={member?._id === item._id}
                  onClick={() => setMember(item)}
                >
                  {item.uDisplayName
                    ? `${item.uDisplayName} (${item.uEmail})`
                    : item.uEmail}
                </button>
              </li>
            ))}
          </ul>
        )}
        {result?.truncated && (
          <p>Narrow your search if you don’t see the right member.</p>
        )}
      </section>
      {member && <Assignments key={member._id} member={member} />}
    </>
  );
}

export default function MemberRolesPage() {
  const { authLoading, permissionsLoading, isAuthenticated, can, signIn } =
    useAuthContext();
  return (
    <>
      <AdminBar />
      <main className="shopAdmin__main">
        <div className="shopAdmin__heading">
          <h1 className="shopAdmin__title">Roles</h1>
          <p className="shopAdmin__muted">
            Give members access to IUGA admin tools by assigning roles.
          </p>
        </div>
        {authLoading || permissionsLoading ? (
          <p role="status">Checking admin access…</p>
        ) : !isAuthenticated ? (
          <button
            type="button"
            className="shopAdmin__button shopAdmin__button--primary"
            onClick={signIn}
          >
            Sign in with UW
          </button>
        ) : !can(MANAGE_ACCESS) ? (
          <p>You don’t have permission to manage member roles.</p>
        ) : (
          <MemberSearch />
        )}
      </main>
    </>
  );
}
