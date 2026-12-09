import {
  buildTrimFilter,
  keptDuration,
  parseSilenceDetect,
  planKeepSegments,
} from './silence.cut';

const ffmpegLog = `
[silencedetect @ 0x1] silence_start: 2.5
[silencedetect @ 0x1] silence_end: 6.25 | silence_duration: 3.75
[silencedetect @ 0x1] silence_start: 12
[silencedetect @ 0x1] silence_end: 13.5 | silence_duration: 1.5
`;

describe('silence cutting', () => {
  it('reads the ranges ffmpeg reports', () => {
    expect(parseSilenceDetect(ffmpegLog)).toEqual([
      { start: 2.5, end: 6.25 },
      { start: 12, end: 13.5 },
    ]);
  });

  it('closes a trailing silence that never reports an end', () => {
    const log = '[silencedetect] silence_start: 18.4\n';
    expect(parseSilenceDetect(log, 20)).toEqual([{ start: 18.4, end: 20 }]);
    expect(parseSilenceDetect(log)).toEqual([]);
  });

  it('keeps the speech, padded, and drops slivers', () => {
    const segments = planKeepSegments(
      [
        { start: 2.5, end: 6.25 },
        { start: 12, end: 13.5 },
      ],
      20
    );
    expect(segments).toEqual([
      { start: 0, end: 2.62 },
      { start: 6.13, end: 12.12 },
      { start: 13.38, end: 20 },
    ]);
  });

  it('merges segments separated by a sliver of silence', () => {
    const segments = planKeepSegments(
      [
        { start: 4, end: 4.1 },
        { start: 8, end: 9 },
      ],
      12,
      { pad: 0, minKeep: 0.2, mergeGap: 0.2 }
    );
    // The 0.1s blip at 4s disappears; the 1s pause at 8s stays a cut.
    expect(segments).toEqual([
      { start: 0, end: 8 },
      { start: 9, end: 12 },
    ]);
  });

  it('returns one segment when nothing is silent', () => {
    expect(planKeepSegments([], 15)).toEqual([{ start: 0, end: 15 }]);
  });

  it('builds a trim+concat filter for both streams', () => {
    const filter = buildTrimFilter([
      { start: 0, end: 2.62 },
      { start: 6.13, end: 20 },
    ]);
    expect(filter).toContain('[0:v]trim=start=0:end=2.62,setpts=PTS-STARTPTS[v0]');
    expect(filter).toContain('[0:a]atrim=start=6.13:end=20,asetpts=PTS-STARTPTS[a1]');
    expect(filter).toContain('[v0][a0][v1][a1]concat=n=2:v=1:a=1[v][a]');
  });

  it('refuses to build a filter with nothing to keep', () => {
    expect(() => buildTrimFilter([])).toThrow('No segments to keep');
  });

  it('reports how much of the source survived', () => {
    expect(
      keptDuration([
        { start: 0, end: 2.62 },
        { start: 6.13, end: 20 },
      ])
    ).toBe(16.49);
  });
});
