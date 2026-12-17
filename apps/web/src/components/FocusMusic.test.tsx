import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it } from "vitest";
import { FocusMusic } from "./FocusMusic";

const ID = "37i9dQZF1DX8NTLI2TtZa6";

beforeEach(() => localStorage.clear());

describe("FocusMusic", () => {
  it("turns a pasted link into the Spotify player and remembers it", () => {
    const { unmount } = render(<FocusMusic />);
    fireEvent.change(screen.getByLabelText("Focus music"), {
      target: { value: `https://open.spotify.com/playlist/${ID}?si=x` },
    });
    fireEvent.click(screen.getByRole("button", { name: "Play" }));
    expect(screen.getByTitle("Spotify player")).toHaveAttribute(
      "src",
      `https://open.spotify.com/embed/playlist/${ID}`,
    );
    const player = screen.getByTitle("Spotify player");
    expect(player.getAttribute("sandbox")).toContain("allow-scripts");
    expect(player.getAttribute("allow")).not.toContain("clipboard-write");
    unmount();
    render(<FocusMusic />);
    expect(screen.getByTitle("Spotify player")).toBeInTheDocument();
  });

  it("explains a link that is not from Spotify", () => {
    render(<FocusMusic />);
    fireEvent.change(screen.getByLabelText("Focus music"), {
      target: { value: "https://example.com/music" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Play" }));
    expect(screen.getByRole("alert")).toHaveTextContent(/Spotify link/);
    expect(screen.queryByTitle("Spotify player")).not.toBeInTheDocument();
  });
});
