import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import {
  createAssignmentAction,
  deleteAssignmentAction,
  updateAssignmentAction,
} from "@/app/actions/assignment";
import { resolveAssignmentStatus } from "@/lib/assignment";
import AssignmentsManager, { type AssignmentItem } from "./assignments-manager";

const mockRefresh = jest.fn();

jest.mock("next/navigation", () => ({
  useRouter: () => ({ refresh: mockRefresh }),
}));

jest.mock("react-markdown", () => ({
  __esModule: true,
  default: ({ children }: { children: string }) => <div>{children}</div>,
}));

jest.mock("@/app/actions/assignment", () => ({
  createAssignmentAction: jest.fn(),
  updateAssignmentAction: jest.fn(),
  deleteAssignmentAction: jest.fn(),
}));

jest.mock("sonner", () => ({
  toast: {
    success: jest.fn(),
    error: jest.fn(),
  },
}));

const sampleAssignments: AssignmentItem[] = [
  {
    id: 10,
    title: "Sensor Calibration Report",
    description: "Measure distance errors across 5 surfaces.",
    instructions: "Submit a PDF with raw measurements.",
    dueDate: new Date(2026, 11, 20, 23, 59).toISOString(),
    maxScore: 100,
    submissionCount: 3,
    createdAt: new Date(2026, 11, 10, 9, 0).toISOString(),
  },
  {
    id: 11,
    title: "PID Tuning Reflection",
    description: null,
    instructions: null,
    dueDate: new Date(2026, 11, 15, 18, 0).toISOString(),
    maxScore: 50,
    submissionCount: 4,
    createdAt: new Date(2026, 11, 9, 9, 0).toISOString(),
  },
  {
    id: 12,
    title: "Reading Notes",
    description: null,
    instructions: null,
    dueDate: null,
    maxScore: 20,
    submissionCount: 1,
    createdAt: new Date(2026, 11, 8, 9, 0).toISOString(),
  },
];

const baseProps = {
  classCode: "QDOBAS",
  meetingId: 7,
  topic: "Sensors & Control",
  className: "Robotics",
  scheduledAt: new Date(2026, 11, 18, 9, 0).toISOString(),
  dateLabel: "Friday, 18 December 2026",
  timeLabel: "09:00",
  studentCount: 4,
};

beforeEach(() => {
  jest.useFakeTimers();
  jest.setSystemTime(new Date(2026, 11, 18, 10, 0));
  jest.clearAllMocks();
  (createAssignmentAction as jest.Mock).mockResolvedValue({
    success: true,
    id: 99,
  });
  (updateAssignmentAction as jest.Mock).mockResolvedValue({ success: true });
  (deleteAssignmentAction as jest.Mock).mockResolvedValue({ success: true });
});

afterEach(() => {
  jest.useRealTimers();
});

describe("resolveAssignmentStatus", () => {
  it("resolves OPEN, PAST_DUE, and NO_DUE_DATE based on current time", () => {
    const now = new Date(2026, 11, 18, 10, 0);
    expect(resolveAssignmentStatus(null, now)).toBe("NO_DUE_DATE");
    expect(
      resolveAssignmentStatus(new Date(2026, 11, 18, 11, 0).toISOString(), now),
    ).toBe("OPEN");
    expect(
      resolveAssignmentStatus(new Date(2026, 11, 18, 9, 0).toISOString(), now),
    ).toBe("PAST_DUE");
  });
});

describe("AssignmentsManager", () => {
  it("renders empty state and creates a new assignment", async () => {
    render(<AssignmentsManager {...baseProps} assignments={[]} />);

    expect(screen.getByText("No assignments yet")).toBeInTheDocument();
    fireEvent.click(
      screen.getAllByRole("button", { name: "Add assignment" })[0],
    );

    fireEvent.change(screen.getByLabelText("Title"), {
      target: { value: "Ultrasonic Challenge" },
    });
    fireEvent.change(screen.getByLabelText("Max score"), {
      target: { value: "80" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Create assignment" }));

    await waitFor(() => {
      expect(createAssignmentAction).toHaveBeenCalledWith({
        classCode: "QDOBAS",
        meetingId: 7,
        title: "Ultrasonic Challenge",
        description: null,
        instructions: null,
        dueDate: null,
        maxScore: 80,
      });
    });
    expect(mockRefresh).toHaveBeenCalled();
  });

  it("filters by status and search query and toggles instructions", () => {
    render(
      <AssignmentsManager {...baseProps} assignments={sampleAssignments} />,
    );

    expect(screen.getByText("Sensor Calibration Report")).toBeInTheDocument();
    expect(screen.getByText("3/4 submitted")).toBeInTheDocument();
    expect(screen.getByText("Max 100 pts")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Show instructions" }));
    expect(
      screen.getByText("Submit a PDF with raw measurements."),
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /Past due/ }));
    expect(
      screen.queryByText("Sensor Calibration Report"),
    ).not.toBeInTheDocument();
    expect(screen.getByText("PID Tuning Reflection")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /All/ }));
    fireEvent.change(
      screen.getByRole("searchbox", { name: "Search assignments" }),
      { target: { value: "Reading" } },
    );
    expect(screen.getByText("Reading Notes")).toBeInTheDocument();
    expect(screen.queryByText("PID Tuning Reflection")).not.toBeInTheDocument();
  });

  it("edits an existing assignment", async () => {
    render(
      <AssignmentsManager {...baseProps} assignments={sampleAssignments} />,
    );

    fireEvent.click(screen.getAllByRole("button", { name: "Edit" })[0]);
    fireEvent.change(screen.getByLabelText("Title"), {
      target: { value: "Sensor Calibration Report v2" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Save changes" }));

    await waitFor(() => {
      expect(updateAssignmentAction).toHaveBeenCalledWith(
        expect.objectContaining({
          classCode: "QDOBAS",
          meetingId: 7,
          homeworkId: 10,
          title: "Sensor Calibration Report v2",
          maxScore: 100,
        }),
      );
    });
    expect(mockRefresh).toHaveBeenCalled();
  });

  it("confirms and deletes an assignment", async () => {
    render(
      <AssignmentsManager {...baseProps} assignments={sampleAssignments} />,
    );

    fireEvent.click(
      screen.getByRole("button", {
        name: "More actions for Sensor Calibration Report",
      }),
    );
    fireEvent.click(
      screen.getByRole("menuitem", { name: "Delete assignment" }),
    );

    expect(
      screen.getByText(/Delete “Sensor Calibration Report”\?/),
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Delete assignment" }));

    await waitFor(() => {
      expect(deleteAssignmentAction).toHaveBeenCalledWith({
        classCode: "QDOBAS",
        meetingId: 7,
        homeworkId: 10,
      });
    });
    expect(mockRefresh).toHaveBeenCalled();
  });
});
