import { Audio, staticFile } from "remotion";
import { Shots } from "../../kit/Shots";
import { MusicBed, SfxTrack, type Cue } from "../../kit/Sound";
import { END, w } from "./common";
import { part1 } from "./parts/part1";

export { END };

const CUES: Cue[] = [
  { at: w(4), name: "whoosh", volume: 0.4 },
  { at: w(15), name: "ting", volume: 0.3 },
  { at: w(21), name: "pop", volume: 0.3 },
  { at: w(25), name: "thud", volume: 0.45 },
  { at: w(33), name: "ding", volume: 0.3 },
  { at: w(45), name: "pop", volume: 0.35 },
  { at: w(48), name: "whoosh", volume: 0.45 },
  { at: w(57), name: "ding", volume: 0.3 },
  { at: w(61), name: "bloop", volume: 0.4 },
  { at: w(66), name: "whoosh", volume: 0.35 },
  { at: w(74), name: "ding", volume: 0.35 },
  { at: w(81), name: "thud", volume: 0.35 },
  { at: w(86), name: "whoosh", volume: 0.4 },
  { at: w(89), name: "bulb", volume: 0.4 },
];

export const Short: React.FC = () => (
  <>
    <Shots end={END} shots={part1} />
    <Audio src={staticFile("canal-lock/voice.wav")} />
    <MusicBed end={END} />
    <SfxTrack cues={CUES} />
  </>
);
