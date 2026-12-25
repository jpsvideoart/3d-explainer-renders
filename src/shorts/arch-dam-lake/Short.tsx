import { Audio, staticFile } from "remotion";
import { Grade, type Look } from "../../kit/Grade";
import { Shots } from "../../kit/Shots";
import { Ambience, MusicBed, SfxTrack, type Cue } from "../../kit/Sound";
import { END, w } from "./common";
import { part1 } from "./parts/part1";
import { part2 } from "./parts/part2";

export { END };

const CUES: Cue[] = [
  { at: w(12), name: "thud", volume: 0.3 },
  { at: w(14), name: "thud", volume: 0.3 },
  { at: w(16), name: "thud", volume: 0.35 },
  { at: w(17), name: "whoosh" },
  { at: w(27), name: "pop", volume: 0.25 },
  { at: w(31), name: "thud", volume: 0.3 },
  { at: w(36), name: "ding", volume: 0.25 },
  { at: w(46), name: "whoosh" },
  { at: w(56), name: "thud" },
  { at: w(64), name: "thud" },
  { at: w(78), name: "whoosh" },
  { at: w(90), name: "thud" },
  { at: w(94), name: "whoosh" },
  { at: w(105), name: "ding", volume: 0.25 },
  { at: w(117), name: "whoosh" },
  { at: w(122), name: "thud" },
  { at: w(130), name: "tick" },
  { at: w(131), name: "tick" },
  { at: w(132), name: "tick" },
  { at: w(137), name: "ding", volume: 0.25 },
  { at: w(143), name: "whoosh" },
  { at: w(151), name: "ting" },
  { at: w(174), name: "whoosh" },
  { at: w(184), name: "thud", volume: 0.35 },
  { at: w(191), name: "bulb" },
];

const LOOKS: Look[] = [{ kind: "pulse", at: w(191), x: 50, y: 42 }];

export const Short: React.FC = () => (
  <>
    <Shots end={END} shots={[...part1, ...part2]} />
    {/* Grade removed for CPU render speed */}
    <Audio src={staticFile("arch-dam-lake/voice.wav")} />
    <MusicBed end={END} />
    <Ambience end={END} quiet={[]} />
    <SfxTrack cues={CUES} />
  </>
);
