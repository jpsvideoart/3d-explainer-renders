# Step 3b: Assets — How a dam holds back a whole lake

Style: real (Semi-realistic PBR, no characters)
Kit: `src/kit/real/` (`RealStage`, `RealWater`, `RealPost`, `real.*`) + `src/kit/flat/textures.ts` (`tex.*`) + `src/kit/Overlays.tsx` (`Tag`, `Arrow`) + `src/kit/Sound.tsx` (`MusicBed`, `Ambience`, `SfxTrack`) + `src/kit/Grade.tsx` (`Grade`).
World structure: follows `src/shorts/arch-bridge/` and `src/shorts/canal-lock/` — one continuous real-scale canyon/river world in `src/shorts/arch-dam-lake/common.tsx` driven by global frame `f` and `words.json`.

| Beat | Place / Setting | Props / World Elements | Characters | Status |
|---|---|---|---|---|
| 1. Stack stones across valley | Canyon river valley | Steep rocky canyon walls, grassy upper plateaus, trees, riverbed, flowing river (`RealWater`), stacked boulders with visible gaps | None | Kit (`RealStage`, `RealWater`, `real.earth/grass`) + world geometry in `common.tsx` |
| 2. Water pours through gaps | Canyon river valley | Gushing water jets + splash foam rings & translucent patches pouring through stone gaps | None | Kit (`RealWater`, `RealPost`) + world geometry in `common.tsx` |
| 3. Clay fills gaps, seals wall | Canyon river valley | Brown-ochre clay mortar/fill packing between the stones (`tex.concrete/earth`), stopping gap jets | None | Kit (`real.earth`, `tex.concrete`) + `Tag` ("CLAY SEAL") |
| 4. Water stops & rises into deep lake | Canyon reservoir | Upstream lake rising smoothly behind wall (`RealWater`), downstream riverbed dropping to low stream, `RESERVOIR` tag | None | Kit (`RealWater`) + `Tag` ("RESERVOIR") |
| 5. Deep water pushes, stone wall slides forward | Canyon reservoir | Glowing pressure chevrons/arrows pushing downstream on wall, whole stone+clay wall sliding forward along riverbed with debris/skid wake | None | Kit (`Overlays` / 3D glowing arrows) + world geometry |
| 6. Rebuilt in thick concrete, wider at bottom | Canyon reservoir | Sloped trapezoidal concrete gravity dam (`tex.concrete` + `bump`), thicker at base, wider footing | None | Kit (`tex.concrete`, `tex.bump`) + `Tag` ("CONCRETE") |
| 7. Stops sliding; spring flood spills over top, chews base | Flooded canyon | Heavy spring rain streaks, upstream lake rising over crest, thick waterfall sheet spilling over top + churning whitewater & eroded rock pit at downstream toe | None | Kit (`RealWater`, `tex.concrete`) + world geometry |
| 8. Curved spillway chute carved along side; top stays dry | Canyon wall + dam | Carved concrete spillway chute along canyon flank with rushing water & downstream plunge pool; dam crest drops dry | None | Kit (`tex.concrete`, `RealWater`) + `Tag` ("SPILLWAY") |
| 9. Water creeps underneath, lifting concrete | Cutaway / side-valley view | Ground/rock cutaway slice at dam base showing glowing blue seepage veins & upward uplift arrows beneath concrete footing, dam nudging up slightly | None | Kit (`real.earth`, `tex.concrete`) + 3D uplift arrows |
| 10. Drain pipes drilled deep under foundation | Cutaway / foundation view | Steel/concrete drain pipes (`tex.metal`) drilled into bedrock under dam, bleeding seepage water out into relief collector & downstream discharge | None | Kit (`tex.metal`, `tex.bump`) + `Tag` ("DRAIN PIPES") |
| 11. Wall curves into an arch into canyon walls | Canyon gorge | Dam transitions into a graceful horizontal arch curving upstream, buttressed cleanly into solid canyon rock abutments | None | Kit (`tex.concrete`, `real.earth`) |
| 12. Thousands of tons push, mountain pushes back | Canyon gorge | Force arrows from reservoir pushing into arch, opposing compression/reaction chevrons radiating along arch into canyon mountain walls | None | 3D glowing force vectors + canyon rock glow |
| 13. Final payoff: concrete arch dam holding back lake | Whole canyon & reservoir | Full wide 3/4 hero shot of complete concrete arch dam, calm deep blue reservoir behind it, side spillway, dry crest, downstream river | None | Kit (`RealStage`, `RealWater`, `RealPost`, `Grade`) + `Tag` ("ARCH DAM") |

All semi-realistic PBR kit dependencies (`RealStage`, `RealWater`, `RealPost`, `real.*`, `tex.*`, `Overlays`, `Sound`, `Grade`) are already present in `src/kit/`. No missing kit files need to be added to `src/kit/real/`.
