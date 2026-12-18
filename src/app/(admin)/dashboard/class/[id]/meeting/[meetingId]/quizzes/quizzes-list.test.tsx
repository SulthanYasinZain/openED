import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { deleteQuizAction } from "@/app/actions/quiz";
import QuizzesList, { type QuizListItem } from "./quizzes-list";

const mockRefresh = jest.fn();

jest.mock("next/navigation", () => ({
  useRouter: () => ({ refresh: mockRefresh }),
}));

jest.mock("@/app/actions/quiz", () => ({
  deleteQuizAction: jest.fn(),
}));

jest.mock("sonner", () => ({
  toast: {
    success: jest.fn(),
    error: jest.fn(),
  },
}));

const sampleQuizzes: QuizListItem[] = [
  {
    id: 5,
    title: "Sensors Quick Check",
    description: "Short assessment on ultrasonic sensors.",
    timeLimit: 15,
    maxScore: 30,
    questionCount: 2,
    choiceCount: 1,
    essayCount: 1,
    attemptCount: 3,
    createdAt: new Date(2026, 11, 18, 9, 0).toISOString(),
  },
  {
    id: 6,
    title: "Control Systems Essay",
    description: null,
    timeLimit: null,
    maxScore: 50,
    questionCount: 1,
    choiceCount: 0,
    essayCount: 1,
    attemptCount: 1,
    createdAt: new Date(2026, 11, 17, 9, 0).toISOString(),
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
  jest.clearAllMocks();
  (deleteQuizAction as jest.Mock).mockResolvedValue({ success: true });
});

describe("QuizzesList", () => {
  it("renders empty state with link to quiz editor", () => {
    render(<QuizzesList {...baseProps} quizzes={[]} />);

    expect(screen.getByText("No quizzes yet")).toBeInTheDocument();
    const createLinks = screen.getAllByRole("link", { name: "Create quiz" });
    expect(createLinks[0]).toHaveAttribute(
      "href",
      "/dashboard/class/QDOBAS/meeting/7/quizzes/create",
    );
  });

  it("renders quizzes, breakdown badges, edit links, and filters by search", () => {
    render(<QuizzesList {...baseProps} quizzes={sampleQuizzes} />);

    expect(screen.getByText("Sensors Quick Check")).toBeInTheDocument();
    expect(screen.getByText("1 choice")).toBeInTheDocument();
    expect(screen.getByText("Max 30 pts")).toBeInTheDocument();
    expect(screen.getByText("15 min")).toBeInTheDocument();
    expect(screen.getByText("3/4 attempts")).toBeInTheDocument();

    const editLinks = screen.getAllByRole("link", { name: "Edit" });
    expect(editLinks[0]).toHaveAttribute(
      "href",
      "/dashboard/class/QDOBAS/meeting/7/quizzes/5/edit",
    );

    fireEvent.change(
      screen.getByRole("searchbox", { name: "Search quizzes" }),
      { target: { value: "Essay" } },
    );
    expect(screen.queryByText("Sensors Quick Check")).not.toBeInTheDocument();
    expect(screen.getByText("Control Systems Essay")).toBeInTheDocument();
  });

  it("confirms and deletes a quiz", async () => {
    render(<QuizzesList {...baseProps} quizzes={sampleQuizzes} />);

    fireEvent.click(
      screen.getByRole("button", {
        name: "More actions for Sensors Quick Check",
      }),
    );
    fireEvent.click(screen.getByRole("menuitem", { name: "Delete quiz" }));

    expect(
      screen.getByText(/Delete “Sensors Quick Check”\?/),
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Delete quiz" }));

    await waitFor(() => {
      expect(deleteQuizAction).toHaveBeenCalledWith({
        classCode: "QDOBAS",
        meetingId: 7,
        quizId: 5,
      });
    });
    expect(mockRefresh).toHaveBeenCalled();
  });
});
