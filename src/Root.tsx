import { Composition } from "remotion";
import { FPS, HEIGHT, WIDTH } from "./kit/theme";
import { END, Short } from "./shorts/arch-dam-lake/Short";

export const Root: React.FC = () => (
  <Composition id="Short-arch-dam-lake" component={Short} durationInFrames={END} fps={FPS} width={WIDTH} height={HEIGHT} />
);
