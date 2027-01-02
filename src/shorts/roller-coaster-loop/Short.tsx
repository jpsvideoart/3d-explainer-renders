import { Audio, staticFile } from "remotion";
import { Shots } from "../../kit/Shots";
import { MusicBed, SfxTrack, type Cue } from "../../kit/Sound";
import { END, w } from "./common";
import { part1 } from "./parts/part1";

export { END };

const CUES: Cue[] = [
  { at: w(6), name: "whoosh", volume: 0.4 },
  { at: w(17), name: "ting", volume: 0.3 },
  { at: w(24), name: "whoosh", volume: 0.45 },
  { at: w(32), name: "ding", volume: 0.3 },
  { at: w(43), name: "pop", volume: 0.35 },
  { at: w(53), name: "pop", volume: 0.35 },
  { at: w(57), name: "ding", volume: 0.3 },
  { at: w(66), name: "ding", volume: 0.3 },
  { at: w(74), name: "ding", volume: 0.35 },
  { at: w(82), name: "whoosh", volume: 0.4 },
  { at: w(91), name: "thud", volume: 0.4 },
  { at: w(100), name: "bulb", volume: 0.4 },
];

export const Short: React.FC = () => (
  <>
    <Shots end={END} shots={part1} />
    <Audio src={staticFile("roller-coaster-loop/voice.wav")} />
    <MusicBed end={END} />
    <SfxTrack cues={CUES} />
  </>
);
