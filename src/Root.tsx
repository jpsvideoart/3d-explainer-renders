import { Composition } from "remotion";
import { FPS, HEIGHT, WIDTH } from "./kit/theme";
import { END as END_adl, Short as Short_adl } from "./shorts/arch-dam-lake/Short";
import { END as END_awc, Short as Short_awc } from "./shorts/airplane-wing-curve/Short";
import { END as END_esb, Short as Short_esb } from "./shorts/elevator-safety-brake/Short";
import { END as END_sbt, Short as Short_sbt } from "./shorts/submarine-ballast-tanks/Short";
import { END as END_sb, Short as Short_sb } from "./shorts/suspension-bridge/Short";
import { END as END_cl, Short as Short_cl } from "./shorts/canal-lock/Short";
import { END as END_rc, Short as Short_rc } from "./shorts/roller-coaster-loop/Short";

export const Root: React.FC = () => (
  <>
    <Composition id="Short-arch-dam-lake" component={Short_adl} durationInFrames={END_adl} fps={FPS} width={WIDTH} height={HEIGHT} />
    <Composition id="Short-airplane-wing-curve" component={Short_awc} durationInFrames={END_awc} fps={FPS} width={WIDTH} height={HEIGHT} />
    <Composition id="Short-elevator-safety-brake" component={Short_esb} durationInFrames={END_esb} fps={FPS} width={WIDTH} height={HEIGHT} />
    <Composition id="Short-submarine-ballast-tanks" component={Short_sbt} durationInFrames={END_sbt} fps={FPS} width={WIDTH} height={HEIGHT} />
    <Composition id="Short-suspension-bridge" component={Short_sb} durationInFrames={END_sb} fps={FPS} width={WIDTH} height={HEIGHT} />
    <Composition id="Short-canal-lock" component={Short_cl} durationInFrames={END_cl} fps={FPS} width={WIDTH} height={HEIGHT} />
    <Composition id="Short-roller-coaster-loop" component={Short_rc} durationInFrames={END_rc} fps={FPS} width={WIDTH} height={HEIGHT} />
  </>
);
