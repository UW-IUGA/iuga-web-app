import { useEffect, useRef, useState } from "react";
import AdminBar from "../components/AdminBar";
import { Modal, ModalButtons } from "../components/AdminModal";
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
  const [confirming, setConfirming] = useState(null);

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

  function assign(event) {
    event.preventDefault();
    const role = roles.find((item) => item._id === roleId);
    if (!role || !termEnd || pending) return;
    const [year, month, day] = termEnd.split("-").map(Number);
    const expiration = zonedMidnight(year, month - 1, day + 1);
    if (Number.isNaN(expiration.getTime()) || expiration <= new Date()) {
      setError("Choose a term end date that has not passed (Pacific time).");
      return;
    }
    setError("");
    setConfirming({
      title: `Assign ${role.roleName}?`,
      message: `${memberName(member)} (${member.uEmail}) gets ${role.roleName} through ${dateLabel.format(expiration.getTime() - 1)}, Pacific time.`,
      warning: role.permissions.includes(MANAGE_ACCESS)
        ? "This role can grant and revoke access for other members."
        : "",
      confirmLabel: "Assign role",
      danger: false,
      onConfirm: async () => {
        if (
          await save(
            path,
            {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                roleId,
                expiresAt: expiration.toISOString(),
              }),
            },
            `${role.roleName} assigned.`,
          )
        ) {
          setRoleId("");
          setTermEnd("");
        }
      },
    });
  }

  function revoke(assignment) {
    if (pending) return;
    const name = assignment.roleId?.roleName || "Unknown role";
    setConfirming({
      title: `Remove ${name}?`,
      message: `${memberName(member)} (${member.uEmail}) loses ${name} and the access it gives right away.`,
      warning: "",
      confirmLabel: "Remove role",
      danger: true,
      onConfirm: () =>
        void save(
          `${path}/${assignment._id}`,
          { method: "DELETE" },
          `${name} removed.`,
        ),
    });
  }

  const assignedIds = new Set(
    assignments?.map((assignment) => assignment.roleId?._id),
  );
  const availableRoles = roles?.filter((role) => !assignedIds.has(role._id));

  return (
    <section
      aria-labelledby="member-roles-heading"
      className="shopAdmin__panel memberRoles__detail"
    >
      <header className="memberRoles__detailHeader">
        <span className="memberRoles__avatar" aria-hidden="true">
          {initials(member)}
        </span>
        <div>
          <h2 id="member-roles-heading">Roles for {memberName(member)}</h2>
          <p className="shopAdmin__muted">{member.uEmail}</p>
        </div>
      </header>
      {loading && (
        <p role="status" className="shopAdmin__muted">
          Loading roles…
        </p>
      )}
      {notice && (
        <p role="status" className="memberRoles__notice">
          {notice}
        </p>
      )}
      {error && (
        <p role="alert" className="memberRoles__error">
          {error}
        </p>
      )}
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
          <h3 className="memberRoles__sectionTitle">Current roles</h3>
          {!assignments.length ? (
            <p className="memberRoles__empty">No role assignments.</p>
          ) : (
            <ul className="memberRoles__assignments">
              {assignments.map((assignment) => {
                const expiration =
                  assignment.expiresAt && new Date(assignment.expiresAt);
                const expired = expiration && expiration <= new Date();
                const name = assignment.roleId?.roleName || "Unknown role";
                return (
                  <li key={assignment._id} className="memberRoles__assignment">
                    <div>
                      <strong>{name}</strong>
                      <span
                        className={
                          expired
                            ? "memberRoles__term memberRoles__term--expired"
                            : "memberRoles__term"
                        }
                      >
                        {expired
                          ? "Expired (remove to assign again)"
                          : expiration
                            ? `Expires ${expirationLabel.format(expiration)}, Pacific time`
                            : "No expiration"}
                      </span>
                    </div>
                    <button
                      type="button"
                      className="shopAdmin__button shopAdmin__button--small"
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
            <form onSubmit={assign} className="memberRoles__assign">
              <fieldset disabled={pending || loading}>
                <legend className="memberRoles__sectionTitle">
                  Assign a role
                </legend>
                <div className="memberRoles__fields">
                  <label className="memberRoles__field">
                    <span>Role</span>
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
                  </label>
                  <label className="memberRoles__field">
                    <span>Term end date (Pacific time)</span>
                    <input
                      id="member-term-end"
                      type="date"
                      value={termEnd}
                      onChange={(event) => setTermEnd(event.target.value)}
                      required
                    />
                  </label>
                </div>
                <button
                  type="submit"
                  className="shopAdmin__button shopAdmin__button--primary"
                >
                  Review assignment
                </button>
              </fieldset>
            </form>
          ) : (
            <p className="shopAdmin__muted">
              No active roles available to assign.
            </p>
          )}
        </>
      )}
      <Modal
        open={Boolean(confirming)}
        title={confirming?.title}
        onClose={() => setConfirming(null)}
      >
        {(close) => (
          <>
            <p>{confirming.message}</p>
            {confirming.warning && (
              <p className="memberRoles__warning">{confirming.warning}</p>
            )}
            <ModalButtons
              close={close}
              confirmLabel={confirming.confirmLabel}
              danger={confirming.danger}
              onConfirm={confirming.onConfirm}
            />
          </>
        )}
      </Modal>
    </section>
  );
}

function initials(member) {
  const words = memberName(member).split(/[\s@.]+/).filter(Boolean);
  return words
    .slice(0, 2)
    .map((word) => word[0].toUpperCase())
    .join("");
}

// Typing searches on its own after this pause, so a list isn't fetched for every keystroke.
const SEARCH_PAUSE_MS = 300;

/*
 * @behavior Lists members A to Z as soon as the page opens, 25 at a time with Previous and Next, so an officer
 *           can browse when they don't remember a name. Typing narrows the list after a short pause, or at once
 *           with Search, and goes back to the first page. A slower, older answer never replaces a newer one.
 */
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
    <div className="shopAdmin memberRoles">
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
    </div>
  );
}
