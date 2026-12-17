import { Composition } from "remotion";
import { NextUpVideo, TOTAL_FRAMES } from "./NextUpVideo";

export function Root() {
  return (
    <Composition
      id="NextUp"
      component={NextUpVideo}
      durationInFrames={TOTAL_FRAMES}
      fps={30}
      width={1920}
      height={1080}
    />
  );
}
