import React from "react";
import { AbsoluteFill, Audio, Sequence, staticFile } from "remotion";
import { FlashCut } from "./components/FlashCut";
import { Scene1Hook } from "./scenes/Scene1Hook";
import { Scene2BrandReveal } from "./scenes/Scene2BrandReveal";
import { Scene3GuestScan } from "./scenes/Scene3GuestScan";
import { Scene4BulkScoring } from "./scenes/Scene4BulkScoring";
import { Scene5BlindStudio } from "./scenes/Scene5BlindStudio";
import { Scene6Outro } from "./scenes/Scene6Outro";
import { FONT_FACE_CSS, SCENES } from "./styles/theme";

export interface HireLensPromoProps {
  includeBgm?: boolean;
}

export const HireLensPromo: React.FC<HireLensPromoProps> = ({
  includeBgm = true,
}) => {
  return (
    <AbsoluteFill style={{ backgroundColor: "#0B0D12" }}>
      <style>{FONT_FACE_CSS}</style>

      {/* Audio stems — exact frame-aligned 120 BPM master tracks */}
      {includeBgm ? (
        <Audio src={staticFile("audio/bgm-track.wav")} volume={0.78} />
      ) : null}
      <Audio src={staticFile("audio/sfx-master.wav")} volume={0.95} />

      {/* 6 Beat-Locked Storyboard Scenes (1200 frames = 40.0s @ 30fps) */}
      <Sequence from={SCENES.hook.start} durationInFrames={SCENES.hook.duration}>
        <Scene1Hook />
      </Sequence>

      <Sequence from={SCENES.brand.start} durationInFrames={SCENES.brand.duration}>
        <Scene2BrandReveal />
      </Sequence>

      <Sequence from={SCENES.guestScan.start} durationInFrames={SCENES.guestScan.duration}>
        <Scene3GuestScan />
      </Sequence>

      <Sequence from={SCENES.bulk.start} durationInFrames={SCENES.bulk.duration}>
        <Scene4BulkScoring />
      </Sequence>

      <Sequence from={SCENES.blindStudio.start} durationInFrames={SCENES.blindStudio.duration}>
        <Scene5BlindStudio />
      </Sequence>

      <Sequence from={SCENES.outro.start} durationInFrames={SCENES.outro.duration}>
        <Scene6Outro />
      </Sequence>

      {/* Crisp beat-synced optical FlashCuts at scene boundaries */}
      <FlashCut
        triggers={[
          SCENES.brand.start,
          SCENES.guestScan.start,
          SCENES.bulk.start,
          SCENES.blindStudio.start,
          SCENES.outro.start,
        ]}
        durationFrames={10}
        maxOpacity={0.72}
      />
    </AbsoluteFill>
  );
};
