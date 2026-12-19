import dayjs from 'dayjs';
import { parseBulkDraftCsv } from './bulk.draft.parse';

describe('parseBulkDraftCsv', () => {
  it('parses quoted captions and defaults the optional time to 09:00', () => {
    const date = dayjs().add(2, 'day').format('YYYY-MM-DD');
    const result = parseBulkDraftCsv(
      `date,content\n${date},"Hello, world"\n${date},"Second\nline"`
    );
    expect(result.errors).toEqual([]);
    expect(result.rows.map((row) => row.content)).toEqual([
      'Hello, world',
      'Second\nline',
    ]);
    expect(result.rows[0].time).toBe('09:00');
  });

  it('reports invalid and past rows', () => {
    const result = parseBulkDraftCsv(
      'date,time,content\n19/12/2026,09:00,Bad\n2020-01-01,09:00,Past\n2026-12-22,25:00,Late'
    );
    expect(result.rows).toEqual([]);
    expect(result.errors.join(' ')).toContain('YYYY-MM-DD');
    expect(result.errors.join(' ')).toContain('future');
    expect(result.errors.join(' ')).toContain('HH:mm');
  });

  it('caps an import at 100 rows', () => {
    const rows = Array.from({ length: 101 }, (_, index) => {
      const date = dayjs().add(index + 1, 'day').format('YYYY-MM-DD');
      return `${date},09:00,Post ${index}`;
    });
    const result = parseBulkDraftCsv('date,time,content\n' + rows.join('\n'));
    expect(result.rows).toHaveLength(101);
    expect(result.errors.join(' ')).toContain('100 rows');
  });
});
