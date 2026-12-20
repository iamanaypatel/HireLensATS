import React from "react";
import { Composition } from "remotion";
import { HireLensPromo } from "./HireLensPromo";
import {
  VIDEO_DURATION_FRAMES,
  VIDEO_FPS,
  VIDEO_HEIGHT,
  VIDEO_WIDTH,
} from "./styles/theme";

export const RemotionRoot: React.FC = () => {
  return (
    <>
      <Composition
        id="HireLensPromoBGM"
        component={HireLensPromo}
        durationInFrames={VIDEO_DURATION_FRAMES}
        fps={VIDEO_FPS}
        width={VIDEO_WIDTH}
        height={VIDEO_HEIGHT}
        defaultProps={{ includeBgm: true }}
      />
      <Composition
        id="HireLensPromoSFX"
        component={HireLensPromo}
        durationInFrames={VIDEO_DURATION_FRAMES}
        fps={VIDEO_FPS}
        width={VIDEO_WIDTH}
        height={VIDEO_HEIGHT}
        defaultProps={{ includeBgm: false }}
      />
    </>
  );
};
