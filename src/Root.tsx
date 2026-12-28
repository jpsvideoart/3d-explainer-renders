import { Composition } from "remotion";
import { FPS, HEIGHT, WIDTH } from "./kit/theme";
import { END as END_adl, Short as Short_adl } from "./shorts/arch-dam-lake/Short";
import { END as END_awc, Short as Short_awc } from "./shorts/airplane-wing-curve/Short";
import { END as END_esb, Short as Short_esb } from "./shorts/elevator-safety-brake/Short";

export const Root: React.FC = () => (
  <>
    <Composition id="Short-arch-dam-lake" component={Short_adl} durationInFrames={END_adl} fps={FPS} width={WIDTH} height={HEIGHT} />
    <Composition id="Short-airplane-wing-curve" component={Short_awc} durationInFrames={END_awc} fps={FPS} width={WIDTH} height={HEIGHT} />
    <Composition id="Short-elevator-safety-brake" component={Short_esb} durationInFrames={END_esb} fps={FPS} width={WIDTH} height={HEIGHT} />
  </>
);
