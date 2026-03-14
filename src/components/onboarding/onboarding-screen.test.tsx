import { render, screen } from "@testing-library/react";
import { OnboardingScreen } from "./onboarding-screen";
import { useAppStore } from "../../state/use-app-store";

vi.mock("../../state/use-app-store", () => ({
  useAppStore: vi.fn(),
}));

describe("OnboardingScreen", () => {
  it("keeps the primary action disabled until a display name exists", () => {
    const saveProfile = vi.fn();
    const mockedUseAppStore = useAppStore as unknown as ReturnType<typeof vi.fn>;
    mockedUseAppStore.mockImplementation((selector: (state: { saveProfile: typeof saveProfile; savingProfile: boolean }) => unknown) =>
      selector({
        saveProfile,
        savingProfile: false,
      }),
    );

    render(<OnboardingScreen />);

    expect(screen.getByRole("button", { name: /enter dashboard/i })).toBeDisabled();
    expect(saveProfile).not.toHaveBeenCalled();
  });
});
