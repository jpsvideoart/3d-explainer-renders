import { Audio, staticFile } from "remotion";
import { Shots } from "../../kit/Shots";
import { Ambience, MusicBed, SfxTrack, type Cue } from "../../kit/Sound";
import { END, w } from "./common";
import { part1 } from "./parts/part1";

export { END };

const CUES: Cue[] = [
  // Shot 2: Laser slice cutaway reveals the airfoil cross section
  { at: w(9), name: "whoosh", volume: 0.35 },
  { at: w(11), name: "thud", volume: 0.3 },
  // Shot 3: Curve and flat bottom highlighted
  { at: w(16), name: "ting", volume: 0.25 },
  { at: w(21), name: "ding", volume: 0.2 },
  // Shot 4: Camber trick emphasized
  { at: w(24), name: "pop", volume: 0.25 },
  // Shot 5: Plane speeds forward, rushing airflow streamlines
  { at: w(32), name: "whoosh", volume: 0.4 },
  { at: w(41), name: "whoosh", volume: 0.45 },
  // Shot 6: Bernoulli low pressure zone
  { at: w(46), name: "ting", volume: 0.3 },
  // Shot 7: High pressure underneath pushes wing up
  { at: w(58), name: "thud", volume: 0.35 },
  { at: w(63), name: "pop", volume: 0.25 },
  // Shot 8: Wing tilts, shoving air down
  { at: w(68), name: "whoosh", volume: 0.35 },
  // Shot 9: Air pushes back up (Newton reaction lift)
  { at: w(79), name: "thud", volume: 0.4 },
  // Shot 10: Two pushes combined
  { at: w(84), name: "ding", volume: 0.3 },
  // Shot 11: Lift beats weight - aircraft climbs
  { at: w(93), name: "whoosh", volume: 0.5 },
  // Shot 12: Leading edge curve in flight
  { at: w(104), name: "ting", volume: 0.25 },
  // Shot 13: Hero payoff - giant invisible hand holds plane in sky
  { at: w(114), name: "bulb", volume: 0.45 },
];

export const Short: React.FC = () => (
  <>
    <Shots end={END} shots={part1} />
    <Audio src={staticFile("airplane-wing-curve/voice.wav")} />
    <MusicBed end={END} />
    <Ambience end={END} quiet={[]} />
    <SfxTrack cues={CUES} />
  </>
);
