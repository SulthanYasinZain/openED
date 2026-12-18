import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import {
  deleteMeetingAction,
  updateMeetingAction,
} from "@/app/actions/meeting";
import MeetingList, {
  type MeetingListItem,
  resolveMeetingStatus,
} from "./meeting-list";

const mockRefresh = jest.fn();

jest.mock("next/navigation", () => ({
  useRouter: () => ({ refresh: mockRefresh }),
}));

jest.mock("react-markdown", () => ({
  __esModule: true,
  default: ({ children }: { children: string }) => <div>{children}</div>,
}));

jest.mock("@/app/actions/meeting", () => ({
  updateMeetingAction: jest.fn(),
  deleteMeetingAction: jest.fn(),
  findFileByHashAction: jest.fn(),
}));

jest.mock("@/lib/compress-pdf", () => ({
  __esModule: true,
  default: jest.fn(),
}));

jest.mock("@/lib/hash-file", () => ({
  __esModule: true,
  default: jest.fn(),
}));

jest.mock("@/lib/upload-to-r2", () => ({
  __esModule: true,
  default: jest.fn(),
}));

jest.mock("sonner", () => ({
  toast: {
    success: jest.fn(),
    error: jest.fn(),
  },
}));

const sampleMeetings: MeetingListItem[] = [
  {
    id: 1,
    topic: "Introduction to Sensors",
    description: "Covered ultrasonic sensors and calibration.",
    fileUrl: "https://files.example.com/sensors.pdf",
    scheduledAt: new Date(2026, 10, 28, 9, 0).toISOString(),
    status: "UPCOMING",
    attendanceCount: 8,
    gradeCount: 5,
    assignmentCount: 2,
    quizCount: 1,
  },
  {
    id: 2,
    topic: "Motor Control Lab",
    description: null,
    fileUrl: null,
    scheduledAt: new Date(2026, 10, 30, 14, 0).toISOString(),
    status: "COMPLETED",
    attendanceCount: 10,
    gradeCount: 10,
  },
];

beforeEach(() => {
  jest.useFakeTimers();
  jest.setSystemTime(new Date(2026, 10, 28, 8, 30));
  jest.clearAllMocks();
  (updateMeetingAction as jest.Mock).mockResolvedValue({});
  (deleteMeetingAction as jest.Mock).mockResolvedValue({});
});

afterEach(() => {
  jest.useRealTimers();
});

describe("resolveMeetingStatus", () => {
  const scheduled = new Date(2026, 10, 28, 9, 0).toISOString();

  it("marks meetings on future dates as UPCOMING", () => {
    expect(
      resolveMeetingStatus(
        "UPCOMING",
        scheduled,
        new Date(2026, 10, 27, 23, 0),
      ),
    ).toBe("UPCOMING");
  });

  it("marks meetings on past dates as COMPLETED", () => {
    expect(
      resolveMeetingStatus("UPCOMING", scheduled, new Date(2026, 10, 29, 8, 0)),
    ).toBe("COMPLETED");
  });

  it("checks hours on the same day: before, during, and after the session", () => {
    expect(
      resolveMeetingStatus(
        "UPCOMING",
        scheduled,
        new Date(2026, 10, 28, 8, 59),
      ),
    ).toBe("UPCOMING");
    expect(
      resolveMeetingStatus(
        "UPCOMING",
        scheduled,
        new Date(2026, 10, 28, 9, 15),
      ),
    ).toBe("ONGOING");
    expect(
      resolveMeetingStatus(
        "UPCOMING",
        scheduled,
        new Date(2026, 10, 28, 10, 15),
      ),
    ).toBe("COMPLETED");
  });

  it("preserves explicit CANCELLED and COMPLETED statuses", () => {
    const future = new Date(2026, 11, 5, 9, 0).toISOString();
    expect(
      resolveMeetingStatus("CANCELLED", future, new Date(2026, 10, 28, 9, 0)),
    ).toBe("CANCELLED");
    expect(
      resolveMeetingStatus("COMPLETED", future, new Date(2026, 10, 28, 9, 0)),
    ).toBe("COMPLETED");
  });
});

describe("MeetingList", () => {
  it("renders empty state when there are no meetings", () => {
    render(<MeetingList meetings={[]} classCode="QDOBAS" studentCount={10} />);

    expect(screen.getByText("No meetings yet")).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: "Create meeting" }),
    ).toHaveAttribute("href", "/dashboard/class/QDOBAS/create");
  });

  it("renders clickable bordered action buttons for Attendance, Grade, Assignments, Quizzes, and PDF", () => {
    render(
      <MeetingList
        meetings={[sampleMeetings[0]]}
        classCode="QDOBAS"
        studentCount={10}
      />,
    );

    for (const label of [
      "Attendance",
      "Grade",
      "Assignments",
      "Quizzes",
      "PDF",
    ]) {
      const link = screen.getByRole("link", { name: label });
      expect(link.className).toContain("border-border");
      expect(link.className).not.toContain("border-transparent");
    }
    expect(screen.getByRole("link", { name: "Assignments" })).toHaveAttribute(
      "href",
      "/dashboard/class/QDOBAS/meeting/1/assignments",
    );
    expect(screen.getByRole("link", { name: "Quizzes" })).toHaveAttribute(
      "href",
      "/dashboard/class/QDOBAS/meeting/1/quizzes",
    );
    expect(screen.getByText("2 assignments")).toBeInTheDocument();
    expect(screen.getByText("1 quiz")).toBeInTheDocument();
  });

  it("filters meetings by live status and search query and toggles notes", () => {
    render(
      <MeetingList
        meetings={sampleMeetings}
        classCode="QDOBAS"
        studentCount={10}
      />,
    );

    expect(screen.getByText("Introduction to Sensors")).toBeInTheDocument();
    expect(screen.getByText("Motor Control Lab")).toBeInTheDocument();
    expect(screen.getByText("8/10 attended")).toBeInTheDocument();
    expect(screen.getByText("5/10 graded")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Show notes" }));
    expect(
      screen.getByText("Covered ultrasonic sensors and calibration."),
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /Completed/ }));
    expect(
      screen.queryByText("Introduction to Sensors"),
    ).not.toBeInTheDocument();
    expect(screen.getByText("Motor Control Lab")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /All/ }));
    fireEvent.change(
      screen.getByRole("searchbox", { name: "Search meetings" }),
      {
        target: { value: "Sensors" },
      },
    );
    expect(screen.getByText("Introduction to Sensors")).toBeInTheDocument();
    expect(screen.queryByText("Motor Control Lab")).not.toBeInTheDocument();
  });

  it("opens Edit meeting dialog and submits updated values", async () => {
    render(
      <MeetingList
        meetings={sampleMeetings}
        classCode="QDOBAS"
        studentCount={10}
      />,
    );

    const editButtons = screen.getAllByRole("button", { name: "Edit" });
    fireEvent.click(editButtons[0]);

    const topicInput = screen.getByLabelText("Topic");
    expect(topicInput).toHaveValue("Introduction to Sensors");
    fireEvent.change(topicInput, {
      target: { value: "Advanced Sensors" },
    });

    fireEvent.click(screen.getByRole("button", { name: "Save changes" }));

    await waitFor(() => {
      expect(updateMeetingAction).toHaveBeenCalledWith(
        expect.objectContaining({
          classCode: "QDOBAS",
          meetingId: 1,
          topic: "Advanced Sensors",
          status: "UPCOMING",
        }),
      );
    });
    expect(mockRefresh).toHaveBeenCalled();
  });

  it("confirms and deletes a meeting from the overflow menu", async () => {
    render(
      <MeetingList
        meetings={sampleMeetings}
        classCode="QDOBAS"
        studentCount={10}
      />,
    );

    fireEvent.click(
      screen.getByRole("button", {
        name: "More actions for Introduction to Sensors",
      }),
    );
    fireEvent.click(screen.getByRole("menuitem", { name: "Delete meeting" }));

    expect(
      screen.getByText(/Delete “Introduction to Sensors”\?/),
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Delete meeting" }));

    await waitFor(() => {
      expect(deleteMeetingAction).toHaveBeenCalledWith("QDOBAS", 1);
    });
    expect(mockRefresh).toHaveBeenCalled();
  });
});
