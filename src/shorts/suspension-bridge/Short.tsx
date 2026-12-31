import { Audio, staticFile } from "remotion";
import { Shots } from "../../kit/Shots";
import { MusicBed, SfxTrack, type Cue } from "../../kit/Sound";
import { END, w } from "./common";
import { part1 } from "./parts/part1";

export { END };

const CUES: Cue[] = [
  { at: w(6), name: "whoosh", volume: 0.4 },
  { at: w(9), name: "ting", volume: 0.3 },
  { at: w(15), name: "thud", volume: 0.4 },
  { at: w(21), name: "pop", volume: 0.3 },
  { at: w(26), name: "pop", volume: 0.35 },
  { at: w(30), name: "ding", volume: 0.3 },
  { at: w(40), name: "whoosh", volume: 0.4 },
  { at: w(53), name: "thud", volume: 0.4 },
  { at: w(59), name: "thud", volume: 0.35 },
  { at: w(65), name: "whoosh", volume: 0.45 },
  { at: w(73), name: "ding", volume: 0.35 },
  { at: w(82), name: "pop", volume: 0.3 },
  { at: w(84), name: "pop", volume: 0.3 },
  { at: w(86), name: "pop", volume: 0.3 },
  { at: w(88), name: "ding", volume: 0.35 },
  { at: w(94), name: "bulb", volume: 0.4 },
];

export const Short: React.FC = () => (
  <>
    <Shots end={END} shots={part1} />
    <Audio src={staticFile("suspension-bridge/voice.wav")} />
    <MusicBed end={END} />
    <SfxTrack cues={CUES} />
  </>
);
