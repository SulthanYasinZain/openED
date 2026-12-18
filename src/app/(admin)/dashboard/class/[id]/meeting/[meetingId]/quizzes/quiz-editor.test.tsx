import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { createQuizAction, updateQuizAction } from "@/app/actions/quiz";
import QuizEditor from "./quiz-editor";

const mockPush = jest.fn();
const mockRefresh = jest.fn();

jest.mock("next/navigation", () => ({
  useRouter: () => ({ push: mockPush, refresh: mockRefresh }),
}));

jest.mock("@/app/actions/quiz", () => ({
  createQuizAction: jest.fn(),
  updateQuizAction: jest.fn(),
}));

jest.mock("sonner", () => ({
  toast: {
    success: jest.fn(),
    error: jest.fn(),
  },
}));

const baseProps = {
  classCode: "QDOBAS",
  className: "Robotics",
  meetingId: 7,
  topic: "Sensors & Control",
};

beforeEach(() => {
  jest.clearAllMocks();
  (createQuizAction as jest.Mock).mockResolvedValue({ success: true, id: 5 });
  (updateQuizAction as jest.Mock).mockResolvedValue({ success: true });
});

describe("QuizEditor", () => {
  it("builds a quiz with multiple-choice and essay questions like Google Forms", async () => {
    render(<QuizEditor {...baseProps} />);

    fireEvent.change(screen.getByLabelText("Quiz title"), {
      target: { value: "Midterm Check" },
    });
    fireEvent.change(screen.getByLabelText("Time limit (minutes)"), {
      target: { value: "30" },
    });

    fireEvent.change(screen.getByLabelText("Question 1 prompt"), {
      target: { value: "Which unit measures distance?" },
    });
    fireEvent.change(screen.getByLabelText("Question 1 option 1"), {
      target: { value: "Centimeter" },
    });
    fireEvent.change(screen.getByLabelText("Question 1 option 2"), {
      target: { value: "Kilogram" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Add option" }));
    fireEvent.change(screen.getByLabelText("Question 1 option 3"), {
      target: { value: "Second" },
    });
    fireEvent.click(
      screen.getByRole("radio", {
        name: "Mark option 2 as correct for question 1",
      }),
    );

    const addEssayButtons = screen.getAllByRole("button", { name: "Essay" });
    fireEvent.click(addEssayButtons[0]);

    fireEvent.change(screen.getByLabelText("Question 2 prompt"), {
      target: { value: "Explain how ultrasonic echoes determine distance." },
    });
    fireEvent.change(screen.getByLabelText("Question 2 grading rubric"), {
      target: { value: "Speed of sound multiplied by half round-trip time." },
    });
    fireEvent.change(screen.getByLabelText("Question 2 points"), {
      target: { value: "25" },
    });

    expect(screen.getByText("35 pts")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Create quiz" }));

    await waitFor(() => {
      expect(createQuizAction).toHaveBeenCalledWith(
        expect.objectContaining({
          classCode: "QDOBAS",
          meetingId: 7,
          title: "Midterm Check",
          timeLimit: 30,
          questions: [
            expect.objectContaining({
              type: "CHOICE",
              prompt: "Which unit measures distance?",
              points: 10,
              options: [
                expect.objectContaining({ text: "Centimeter" }),
                expect.objectContaining({ text: "Kilogram" }),
                expect.objectContaining({ text: "Second" }),
              ],
            }),
            expect.objectContaining({
              type: "ESSAY",
              prompt: "Explain how ultrasonic echoes determine distance.",
              answerGuide: "Speed of sound multiplied by half round-trip time.",
              points: 25,
            }),
          ],
        }),
      );
    });
    expect(mockPush).toHaveBeenCalledWith(
      "/dashboard/class/QDOBAS/meeting/7/quizzes",
    );
    expect(mockRefresh).toHaveBeenCalled();
  });

  it("duplicates, reorders, and deletes questions", () => {
    render(<QuizEditor {...baseProps} />);

    fireEvent.change(screen.getByLabelText("Question 1 prompt"), {
      target: { value: "First question" },
    });
    fireEvent.click(
      screen.getByRole("button", { name: "Duplicate question 1" }),
    );
    expect(screen.getByLabelText("Question 2 prompt")).toHaveValue(
      "First question",
    );

    fireEvent.change(screen.getByLabelText("Question 2 prompt"), {
      target: { value: "Second question" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Move question 2 up" }));
    expect(screen.getByLabelText("Question 1 prompt")).toHaveValue(
      "Second question",
    );

    fireEvent.click(screen.getByRole("button", { name: "Delete question 2" }));
    expect(
      screen.queryByLabelText("Question 2 prompt"),
    ).not.toBeInTheDocument();
  });

  it("shows validation error when submitting without a title", () => {
    render(<QuizEditor {...baseProps} />);

    fireEvent.click(screen.getByRole("button", { name: "Create quiz" }));
    expect(screen.getByRole("alert")).toHaveTextContent("Enter a quiz title.");
    expect(createQuizAction).not.toHaveBeenCalled();
  });

  it("edits an existing quiz and submits updateQuizAction", async () => {
    render(
      <QuizEditor
        {...baseProps}
        initialQuiz={{
          id: 12,
          title: "Initial Quiz",
          description: "Read carefully",
          timeLimit: 15,
          questions: [
            {
              id: "q-1",
              type: "ESSAY",
              prompt: "Describe your robot design.",
              points: 20,
              required: true,
              answerGuide: null,
            },
          ],
        }}
      />,
    );

    fireEvent.change(screen.getByLabelText("Quiz title"), {
      target: { value: "Updated Quiz" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Save changes" }));

    await waitFor(() => {
      expect(updateQuizAction).toHaveBeenCalledWith(
        expect.objectContaining({
          classCode: "QDOBAS",
          meetingId: 7,
          quizId: 12,
          title: "Updated Quiz",
          timeLimit: 15,
        }),
      );
    });
    expect(mockPush).toHaveBeenCalledWith(
      "/dashboard/class/QDOBAS/meeting/7/quizzes",
    );
  });
});
