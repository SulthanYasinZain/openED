import { render, screen } from "@testing-library/react";
import AdminSidebar from "@/components/admin-sidebar";
import { SidebarProvider } from "@/components/ui/sidebar";
import { TooltipProvider } from "@/components/ui/tooltip";

const mockUsePathname = jest.fn();

jest.mock("next/navigation", () => ({
  usePathname: () => mockUsePathname(),
}));

jest.mock("@/app/actions/auth", () => ({
  logoutAction: jest.fn(),
}));

beforeAll(() => {
  Object.defineProperty(window, "matchMedia", {
    writable: true,
    value: jest.fn().mockImplementation((query: string) => ({
      matches: false,
      media: query,
      onchange: null,
      addListener: jest.fn(),
      removeListener: jest.fn(),
      addEventListener: jest.fn(),
      removeEventListener: jest.fn(),
      dispatchEvent: jest.fn(),
    })),
  });
});

function renderSidebar(
  pathname: string,
  user = { name: "Jane Doe", email: "jane@opened.test" },
) {
  mockUsePathname.mockReturnValue(pathname);
  return render(
    <TooltipProvider>
      <SidebarProvider>
        <AdminSidebar user={user} />
      </SidebarProvider>
    </TooltipProvider>,
  );
}

describe("AdminSidebar", () => {
  it("renders navigation links, admin identity, and sign out button", () => {
    renderSidebar("/dashboard");

    expect(screen.getByRole("link", { name: /Opened/i })).toHaveAttribute(
      "href",
      "/dashboard",
    );
    expect(screen.getByRole("link", { name: "Dashboard" })).toHaveAttribute(
      "aria-current",
      "page",
    );
    expect(screen.getByRole("link", { name: "Users" })).toHaveAttribute(
      "href",
      "/dashboard/users",
    );
    expect(screen.getByRole("link", { name: "Organizations" })).toHaveAttribute(
      "href",
      "/dashboard/organizations",
    );
    expect(screen.getByRole("link", { name: "Activity logs" })).toHaveAttribute(
      "href",
      "/dashboard/logs",
    );
    expect(screen.getByText("Jane Doe")).toBeInTheDocument();
    expect(screen.getByText("jane@opened.test")).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Sign out" }),
    ).toBeInTheDocument();
  });

  it("highlights Dashboard when visiting nested class routes", () => {
    renderSidebar("/dashboard/class/ABC123");

    expect(screen.getByRole("link", { name: "Dashboard" })).toHaveAttribute(
      "aria-current",
      "page",
    );
    expect(screen.getByRole("link", { name: "Users" })).not.toHaveAttribute(
      "aria-current",
    );
  });

  it("highlights Activity logs when visiting /dashboard/logs", () => {
    renderSidebar("/dashboard/logs");

    expect(screen.getByRole("link", { name: "Activity logs" })).toHaveAttribute(
      "aria-current",
      "page",
    );
    expect(screen.getByRole("link", { name: "Dashboard" })).not.toHaveAttribute(
      "aria-current",
    );
  });
});
