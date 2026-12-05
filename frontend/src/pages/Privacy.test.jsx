import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import PrivacyPage from "./Privacy";

beforeEach(() => {
  localStorage.clear();
  vi.stubEnv("PROD", true);
  vi.stubEnv("VITE_ENABLE_ANALYTICS", "true");
});

afterEach(() => {
  vi.unstubAllEnvs();
});

test("lets a visitor turn analytics off and back on", async () => {
  render(<PrivacyPage />);

  expect(
    screen.getByText(/Analytics is on in this browser/),
  ).toBeInTheDocument();
  await userEvent.click(
    screen.getByRole("button", { name: "Turn off analytics" }),
  );
  expect(localStorage.getItem("iuga-analytics-consent")).toBe("no");
  expect(
    screen.getByText(/Analytics is off in this browser/),
  ).toBeInTheDocument();

  await userEvent.click(
    screen.getByRole("button", { name: "Turn on analytics" }),
  );
  expect(localStorage.getItem("iuga-analytics-consent")).toBe("yes");
});

test("hides the switch when the build has analytics off", () => {
  vi.stubEnv("VITE_ENABLE_ANALYTICS", "false");
  render(<PrivacyPage />);

  expect(screen.queryByRole("button")).not.toBeInTheDocument();
  expect(
    screen.getByRole("link", { name: /opt-out browser add-on/ }),
  ).toBeInTheDocument();
});
