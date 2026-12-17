# NextUp video

The 20 second product video, made with [Remotion](https://www.remotion.dev/) (video as React code).
It is not part of the app build or CI.

```bash
cd video
npm install
npm run studio   # preview and edit in the browser
npm run render   # out/nextup.mp4, 1920×1080, 30 fps
npm run gif      # out/nextup.gif, half size
```

- Every screen in the video is a real screenshot from `docs/screenshots/` (copied to `public/`). Run `npm run screenshots` in the repo root first if the app changed.
- Colors and fonts are the app's tokens, so the video and the app look the same.
- Remotion is free for individuals and companies of up to 3 people; bigger teams need a company license.
- To use a Chrome you already have, set `REMOTION_BROWSER=/path/to/chrome`.
