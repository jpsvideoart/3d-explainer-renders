import { Audio, staticFile } from "remotion";
import { Shots } from "../../kit/Shots";
import { MusicBed, SfxTrack, type Cue } from "../../kit/Sound";
import { END, w } from "./common";
import { part1 } from "./parts/part1";

export { END };

const CUES: Cue[] = [
  { at: w(4), name: "ting", volume: 0.35 },     // cable snaps
  { at: w(8), name: "whoosh", volume: 0.4 },    // hypothetical fall
  { at: w(12), name: "ding", volume: 0.3 },     // almost never
  { at: w(21), name: "pop", volume: 0.28 },     // steel ropes
  { at: w(36), name: "whoosh", volume: 0.45 },  // drops too fast
  { at: w(41), name: "ting", volume: 0.28 },    // governor rope
  { at: w(60), name: "pop", volume: 0.3 },      // flyweights
  { at: w(64), name: "thud", volume: 0.4 },     // clamp
  { at: w(77), name: "tick", volume: 0.3 },     // wedges
  { at: w(84), name: "whoosh", volume: 0.35 },  // friction
  { at: w(89), name: "thud", volume: 0.45 },    // car stops
  { at: w(103), name: "bulb", volume: 0.4 },     // payoff
];

export const Short: React.FC = () => (
  <>
    <Shots end={END} shots={part1} />
    <Audio src={staticFile("elevator-safety-brake/voice.wav")} />
    <MusicBed end={END} />
    <SfxTrack cues={CUES} />
  </>
);
