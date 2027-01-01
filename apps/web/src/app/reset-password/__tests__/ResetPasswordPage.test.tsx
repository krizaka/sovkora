import "@testing-library/jest-dom";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import ResetPasswordPage from "@/app/reset-password/page";
import { translations } from "@/core/context/translations";

const mockFetch = jest.fn();
let mockQuery = "token=tok-1";

jest.mock("next/navigation", () => ({ useSearchParams: () => new URLSearchParams(mockQuery) }));
jest.mock("@/features/auth/components/AuthGate");
jest.mock("@/features/auth/components/AuthScreen");
jest.mock("@/core/context/LocaleContext", () => ({
  useTranslation: () => ({
    t: jest.requireActual<{ translations: typeof translations }>("@/core/context/translations").translations.en,
  }),
}));

const { auth } = translations.en;
const PHRASE = "a long enough phrase";

function send(password: string, confirm: string) {
  render(<ResetPasswordPage />);
  fireEvent.change(screen.getByLabelText(auth.resetPasswordLabel), { target: { value: password } });
  fireEvent.change(screen.getByLabelText(auth.confirmPasswordLabel), { target: { value: confirm } });
  fireEvent.click(screen.getByRole("button", { name: auth.resetSubmit }));
}

describe("ResetPasswordPage", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockQuery = "token=tok-1";
    global.fetch = mockFetch as unknown as typeof fetch;
  });

  it("posts the token and the new password and confirms", async () => {
    mockFetch.mockResolvedValue({ ok: true, status: 200 });
    send(PHRASE, PHRASE);
    expect(await screen.findByText(auth.resetSuccess)).toBeInTheDocument();
    expect(mockFetch).toHaveBeenCalledWith(
      "/api/auth/reset",
      expect.objectContaining({ method: "POST", body: JSON.stringify({ token: "tok-1", newPassword: PHRASE }) }),
    );
    expect(screen.getByRole("link", { name: auth.backToLogin })).toHaveAttribute("href", "/login");
    expect(screen.queryByRole("button", { name: auth.resetSubmit })).not.toBeInTheDocument();
  });

  it("refuses two different passwords before any request", async () => {
    send(PHRASE, "another phrase");
    expect(await screen.findByText(auth.passwordsDoNotMatch)).toBeInTheDocument();
    expect(mockFetch).not.toHaveBeenCalled();
  });

  it("asks for the password left empty before any request", async () => {
    send("", "");
    const { fieldRequired } = translations.en.interception;
    expect(await screen.findByText(fieldRequired(auth.resetPasswordLabel))).toBeInTheDocument();
    expect(screen.getByText(fieldRequired(auth.confirmPasswordLabel))).toBeInTheDocument();
    expect(mockFetch).not.toHaveBeenCalled();
  });

  it("shows the service's refusal", async () => {
    mockFetch.mockResolvedValue({ ok: false, status: 400, json: () => Promise.resolve({ error: "Too common" }) });
    send(PHRASE, PHRASE);
    expect(await screen.findByText("Too common")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: auth.resetAskAgain })).toHaveAttribute("href", "/forgot-password");
    await waitFor(() => expect(screen.getByRole("button", { name: auth.resetSubmit })).toBeEnabled());
  });

  it.each([
    ["a rate limit", () => Promise.resolve({ ok: false, status: 429, json: () => Promise.resolve({ title: "Slow" }) })],
    ["an outage", () => Promise.resolve({ ok: false, status: 502, json: () => Promise.reject(new Error("html")) })],
    ["a refusal without words", () => Promise.resolve({ ok: false, status: 400, json: () => Promise.resolve({}) })],
    ["no network", () => Promise.reject(new Error("offline"))],
  ])("says so in its own words when the reset fails otherwise: %s", async (_case, answer) => {
    mockFetch.mockImplementation(answer);
    send(PHRASE, PHRASE);
    expect(await screen.findByText(auth.resetError)).toBeInTheDocument();
    expect(screen.getByLabelText(auth.resetPasswordLabel)).toHaveValue(PHRASE);
  });

  it("without a token, sends the person back to ask for a new link", () => {
    mockQuery = "";
    render(<ResetPasswordPage />);
    expect(screen.getByText(auth.resetNoToken)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: auth.resetAskAgain })).toHaveAttribute("href", "/forgot-password");
    expect(screen.queryByLabelText(auth.resetPasswordLabel)).not.toBeInTheDocument();
  });
});
