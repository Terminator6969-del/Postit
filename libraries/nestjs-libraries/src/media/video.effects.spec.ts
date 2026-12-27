import {
  buildPunchInFilter,
  layoutHeadline,
  normalizeVideoEffect,
  parseFrameRate,
  planVideoEffect,
  rotatedDimensions,
  VideoEffectVideo,
  wrapHeadlineLines,
} from './video.effects';

const video: VideoEffectVideo = {
  width: 1080,
  height: 1920,
  fps: 30,
  duration: 8,
  hasAudio: true,
};

describe('video effects', () => {
  it('parses frame rates and handles unavailable or silly values', () => {
    expect(parseFrameRate('30/1')).toBe(30);
    expect(parseFrameRate('30000/1001')).toBeCloseTo(29.97, 2);
    expect(parseFrameRate('120/1')).toBe(60);
    expect(parseFrameRate('0/0')).toBe(30);
    expect(parseFrameRate(undefined)).toBe(30);
  });

  it('swaps width and height for a quarter-turn rotation only', () => {
    expect(rotatedDimensions(1920, 1080, 90)).toEqual({
      width: 1080,
      height: 1920,
    });
    expect(rotatedDimensions(1920, 1080, -90)).toEqual({
      width: 1080,
      height: 1920,
    });
    expect(rotatedDimensions(1920, 1080, 180)).toEqual({
      width: 1920,
      height: 1080,
    });
  });

  it('cleans, uppercases and lays out a single-line headline', () => {
    const layout = layoutHeadline('  watch   this ', 1080, 1920, 'top');
    expect(layout.text).toBe('WATCH THIS');
    expect(layout.lines).toEqual(['WATCH THIS']);
    expect(layout.fontSize).toBe(91);
    expect(layout.top).toBe(288);
  });

  it('picks a balanced two-line split that fits the 18-character limit', () => {
    expect(wrapHeadlineLines('THIS IS A LONG HEADLINE')).toEqual([
      'THIS IS A',
      'LONG HEADLINE',
    ]);
    expect(
      layoutHeadline('THIS IS A LONG HEADLINE', 1080, 1920, 'lower').lines
    ).toHaveLength(2);
  });

  it('moves the lower position up instead of handing the renderer negative y', () => {
    const top = layoutHeadline('WATCH THIS', 1080, 1920, 'top');
    const lower = layoutHeadline('WATCH THIS', 1080, 1920, 'lower');
    expect(lower.top).toBeGreaterThan(top.top);
    expect(lower.top).toBe(1300);
  });

  it('turns a headline that cannot fit into a customer-facing validation error', () => {
    expect(() => wrapHeadlineLines('ABCDEFGHIJKLMNOPQRS')).toThrow(
      'fits on two lines'
    );
    expect(() => layoutHeadline('', 1080, 1920, 'top')).toThrow(
      'Add a headline first'
    );
    expect(() =>
      layoutHeadline('1234567890123456789012345678901234567', 1080, 1920, 'top')
    ).toThrow('36 characters');
  });

  it('normalizes a punch in and rejects a start with too little clip left', () => {
    expect(
      normalizeVideoEffect({ type: 'punch-in', startSeconds: 3 }, video)
    ).toEqual({
      type: 'punch-in',
      startSeconds: 3,
      durationSeconds: null,
      text: null,
      position: null,
    });
    expect(() =>
      normalizeVideoEffect({ type: 'punch-in', startSeconds: 7.6 }, video)
    ).toThrow('half a second');
    expect(() =>
      normalizeVideoEffect({ type: 'punch-in', startSeconds: -1 }, video)
    ).toThrow('valid start time');
  });

  it('normalizes a headline and keeps it inside the clip', () => {
    expect(
      normalizeVideoEffect(
        {
          type: 'headline',
          startSeconds: 3,
          durationSeconds: 2.5,
          text: '  watch   this ',
          position: 'lower',
        },
        video
      )
    ).toEqual({
      type: 'headline',
      startSeconds: 3,
      durationSeconds: 2.5,
      text: 'WATCH THIS',
      position: 'lower',
    });

    expect(() =>
      normalizeVideoEffect(
        {
          type: 'headline',
          startSeconds: 6,
          durationSeconds: 2.5,
          text: 'WATCH THIS',
        },
        video
      )
    ).toThrow('Move the headline earlier');
    expect(() =>
      normalizeVideoEffect(
        { type: 'headline', startSeconds: 0, text: 'WATCH THIS' },
        video
      )
    ).toThrow('headline duration');
    expect(() =>
      normalizeVideoEffect(
        {
          type: 'headline',
          startSeconds: 0,
          durationSeconds: 2,
          text: 'x',
        },
        { ...video, duration: 61 }
      )
    ).toThrow('up to 60 seconds');
    expect(() =>
      normalizeVideoEffect({ type: 'unknown', startSeconds: 0 } as any, video)
    ).toThrow('available effects');
  });

  it('builds a timed centre zoom at the source frame rate', () => {
    const filter = buildPunchInFilter(video, 3);
    expect(filter).toContain("zoompan=z='if(lt(on,90),1,min(1.18,");
    expect(filter).toContain('(on-90)/8)');
    expect(filter).toContain("x='iw/2-(iw/zoom/2)'");
    expect(filter).toContain('s=1080x1920:fps=30');
  });

  it('builds drawtext layers from text files and leaves the words out of the filter', () => {
    const effect = normalizeVideoEffect(
      {
        type: 'headline',
        startSeconds: 3,
        durationSeconds: 2.5,
        text: 'watch this',
      },
      video
    );
    const plan = planVideoEffect(effect, video);
    expect(plan.textLines).toEqual(['WATCH THIS']);
    expect(plan.filterGraph).toContain('textfile=line-0.txt');
    expect(plan.filterGraph).toContain('fontfile=headline.ttf');
    expect(plan.filterGraph).toContain('expansion=none');
    expect(plan.filterGraph).toContain('gte(t,3)*lt(t,5.5)');
    expect(plan.filterGraph).not.toContain('WATCH');
  });

  it('does not let drawtext expand a percent sign in a promotion', () => {
    const effect = normalizeVideoEffect(
      {
        type: 'headline',
        startSeconds: 0,
        durationSeconds: 2,
        text: '50% OFF TODAY',
      },
      video
    );
    const plan = planVideoEffect(effect, video);
    expect(plan.textLines).toEqual(['50% OFF TODAY']);
    expect(plan.filterGraph).toContain('expansion=none');
    expect(plan.filterGraph).not.toContain('50%');
  });

  it('lays out both headline lines at separate positions', () => {
    const effect = normalizeVideoEffect(
      {
        type: 'headline',
        startSeconds: 1,
        durationSeconds: 3,
        text: 'this is a long headline',
      },
      video
    );
    const plan = planVideoEffect(effect, video);
    expect(plan.textLines).toHaveLength(2);
    expect(plan.filterGraph).toContain('textfile=line-1.txt');
    expect(plan.filterGraph.match(/drawtext=/g)).toHaveLength(2);
  });
});
