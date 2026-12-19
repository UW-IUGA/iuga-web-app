import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
} from "@testing-library/react";
import MemberRolesPage from "./MemberRoles";

const auth = vi.hoisted(() => ({
  isAuthenticated: true,
  permissionsLoading: false,
  can: () => true,
}));
vi.mock("../context/AuthContext", () => ({ useAuthContext: () => auth }));
vi.mock("../components/AdminBar", () => ({ default: () => null }));

const member = {
  _id: "member",
  name: { display: "Demo Student" },
  email: "demo@uw.edu",
};
const role = {
  _id: "finance",
  roleName: "Finance",
  isActive: true,
  permissions: ["shop.purchases.review"],
};
const path = "/api/v1/roles/users/member/assignments";
const response = (data, status = 200) => ({
  ok: status < 400,
  status,
  json: async () => data,
});
let assignments;
let fetchMock;

beforeEach(() => {
  auth.can = () => true;
  auth.permissionsLoading = false;
  assignments = [];
  fetchMock = vi
    .spyOn(globalThis, "fetch")
    .mockImplementation(async (url, options) => {
      if (url.startsWith("/api/v1/roles/users?"))
        return response({ users: [member], page: 1, pageSize: 25, total: 1 });
      if (url === "/api/v1/roles") return response({ roles: [role] });
      if (url === path && options.method === "POST") {
        assignments = [
          {
            _id: "assignment",
            roleId: role,
            expiresAt: JSON.parse(options.body).expiresAt,
          },
        ];
        return response({}, 201);
      }
      if (url === `${path}/assignment` && options.method === "DELETE") {
        assignments = [];
        return response({});
      }
      if (url === path) return response({ assignments });
      throw new Error(`Unexpected request: ${url}`);
    });
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

function search(query) {
  fireEvent.change(screen.getByRole("searchbox"), { target: { value: query } });
  fireEvent.click(screen.getByRole("button", { name: "Search" }));
}

async function openMember() {
  render(<MemberRolesPage />);
  search("demo");
  fireEvent.click(
    await screen.findByRole("button", { name: "Demo Student (demo@uw.edu)" }),
  );
  await screen.findByRole("combobox", { name: "Role" });
}

function submit(date) {
  fireEvent.change(screen.getByRole("combobox", { name: "Role" }), {
    target: { value: role._id },
  });
  fireEvent.change(screen.getByLabelText(/Term end date/), {
    target: { value: date },
  });
  fireEvent.click(screen.getByRole("button", { name: "Review assignment" }));
}

function confirmDialog(label) {
  fireEvent.click(screen.getByRole("button", { name: label, hidden: true }));
}

it("keeps member data inaccessible while checking permissions and after access is denied", () => {
  auth.permissionsLoading = true;
  auth.can = () => false;
  const { rerender } = render(<MemberRolesPage />);
  expect(screen.getByRole("status")).toHaveTextContent("Checking admin access");
  auth.permissionsLoading = false;
  rerender(<MemberRolesPage />);
  expect(screen.getByText(/don’t have permission/)).toBeInTheDocument();
  expect(screen.queryByRole("searchbox")).not.toBeInTheDocument();
  expect(fetchMock).not.toHaveBeenCalled();
});

it.each([
  ["2099-06-14", "2099-06-15T07:00:00.000Z"],
  ["2099-01-14", "2099-01-15T08:00:00.000Z"],
])(
  "assigns through %s in Pacific time and refreshes after revoke",
  async (date, expiresAt) => {
    await openMember();
    submit(date);
    expect(
      screen.getByText(/Demo Student \(demo@uw\.edu\) gets Finance/),
    ).toBeInTheDocument();
    confirmDialog("Assign role");
    expect(fetchMock).toHaveBeenCalledWith(
      path,
      expect.objectContaining({
        method: "POST",
        body: JSON.stringify({ roleId: role._id, expiresAt }),
      }),
    );
    fireEvent.click(
      await screen.findByRole("button", { name: "Remove Finance" }),
    );
    confirmDialog("Remove role");
    expect(await screen.findByText("Finance removed.")).toBeInTheDocument();
    expect(screen.getByText("No role assignments.")).toBeInTheDocument();
  },
);

it("ignores older searches and explains empty results", async () => {
  render(<MemberRolesPage />);
  await screen.findByRole("list", { name: "Members" });
  let finishFirst;
  fetchMock.mockImplementationOnce(
    () =>
      new Promise((resolve) => {
        finishFirst = resolve;
      }),
  );
  fetchMock.mockResolvedValueOnce(response({ users: [], page: 1, pageSize: 25, total: 0 }));
  search("old");
  search("new");
  expect(await screen.findByText(/No matching members/)).toBeInTheDocument();
  await act(async () => finishFirst(response({ users: [member] })));
  expect(screen.getByText(/No matching members/)).toBeInTheDocument();
  expect(screen.queryByText(/Demo Student/)).not.toBeInTheDocument();
});

it("retains the term date if the server rejects the assignment", async () => {
  await openMember();
  fetchMock.mockResolvedValueOnce(
    response({ message: "Role already assigned" }, 409),
  );
  submit("2099-06-14");
  confirmDialog("Assign role");
  expect(await screen.findByRole("alert")).toHaveTextContent(
    "Role already assigned",
  );
  expect(screen.getByLabelText(/Term end date/)).toHaveValue("2099-06-14");
});

it("requires a fresh role list before retrying an uncertain write", async () => {
  await openMember();
  fetchMock.mockRejectedValueOnce(
    new DOMException("Timed out", "TimeoutError"),
  );
  submit("2099-06-14");
  confirmDialog("Assign role");
  expect(await screen.findByRole("alert")).toHaveTextContent(
    "Could not confirm the change",
  );
  expect(
    screen.queryByRole("button", { name: "Review assignment" }),
  ).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "Refresh roles" }));
  expect(await screen.findByLabelText(/Term end date/)).toHaveValue(
    "2099-06-14",
  );
});

it("lists members without a search and pages through them 25 at a time", async () => {
  const pageOf = (page) => ({
    users: [{ ...member, _id: `member-${page}`, name: { display: `Student ${page}` } }],
    page,
    pageSize: 25,
    total: 30,
  });
  fetchMock.mockImplementation(async (url) => {
    const page = Number(new URL(url, "http://localhost").searchParams.get("page"));
    return response(pageOf(page));
  });
  render(<MemberRolesPage />);
  expect(await screen.findByRole("list", { name: "Members" })).toHaveTextContent("Student 1");
  expect(fetchMock).toHaveBeenCalledWith("/api/v1/roles/users?page=1", expect.anything());
  expect(screen.getByRole("button", { name: "Previous" })).toBeDisabled();

  fireEvent.click(screen.getByRole("button", { name: "Next" }));
  expect(await screen.findByText("Student 2")).toBeInTheDocument();
  expect(fetchMock).toHaveBeenLastCalledWith("/api/v1/roles/users?page=2", expect.anything());

  search("demo");
  await screen.findByRole("list", { name: "Matching members" });
  expect(fetchMock).toHaveBeenLastCalledWith(
    "/api/v1/roles/users?search=demo&page=1",
    expect.anything(),
  );
});

it("searches on its own once typing pauses", async () => {
  vi.useFakeTimers();
  try {
    render(<MemberRolesPage />);
    await act(async () => {});
    fireEvent.change(screen.getByRole("searchbox"), { target: { value: "dem" } });
    fireEvent.change(screen.getByRole("searchbox"), { target: { value: "demo" } });
    await act(async () => vi.advanceTimersByTime(300));
    const searches = fetchMock.mock.calls.filter(([url]) => url.includes("search="));
    expect(searches.map(([url]) => url)).toEqual(["/api/v1/roles/users?search=demo&page=1"]);
  } finally {
    vi.useRealTimers();
  }
});

it("hides stale assignments when access is revoked mid-session", async () => {
  assignments = [{ _id: "assignment", roleId: role, expiresAt: null }];
  render(<MemberRolesPage />);
  search("demo");
  fireEvent.click(await screen.findByRole("button", { name: "Demo Student (demo@uw.edu)" }));
  const remove = await screen.findByRole("button", { name: "Remove Finance" });
  fetchMock.mockResolvedValueOnce(response({}, 403));
  fireEvent.click(remove);
  confirmDialog("Remove role");
  expect(await screen.findByRole("alert")).toHaveTextContent("no longer have access");
  expect(screen.queryByRole("button", { name: "Remove Finance" })).not.toBeInTheDocument();
  expect(screen.getByRole("button", { name: "Refresh roles" })).toBeInTheDocument();
});
