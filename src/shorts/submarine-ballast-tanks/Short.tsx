import { Audio, staticFile } from "remotion";
import { Shots } from "../../kit/Shots";
import { MusicBed, SfxTrack, type Cue } from "../../kit/Sound";
import { END, w } from "./common";
import { part1 } from "./parts/part1";

export { END };

const CUES: Cue[] = [
  { at: w(5), name: "whoosh", volume: 0.4 },
  { at: w(9), name: "ting", volume: 0.3 },
  { at: w(19), name: "thud", volume: 0.4 },
  { at: w(24), name: "pop", volume: 0.3 },
  { at: w(47), name: "bloop", volume: 0.4 },
  { at: w(52), name: "whoosh", volume: 0.45 },
  { at: w(61), name: "thud", volume: 0.4 },
  { at: w(70), name: "whoosh", volume: 0.4 },
  { at: w(80), name: "ding", volume: 0.3 },
  { at: w(85), name: "whoosh", volume: 0.35 },
  { at: w(96), name: "whoosh", volume: 0.5 },
  { at: w(104), name: "bulb", volume: 0.4 },
  { at: w(109), name: "ding", volume: 0.35 },
];

export const Short: React.FC = () => (
  <>
    <Shots end={END} shots={part1} />
    <Audio src={staticFile("submarine-ballast-tanks/voice.wav")} />
    <MusicBed end={END} />
    <SfxTrack cues={CUES} />
  </>
);
