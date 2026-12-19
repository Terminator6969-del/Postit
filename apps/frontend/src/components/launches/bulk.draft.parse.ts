import dayjs from 'dayjs';

export type BulkCsvRow = {
  date: string;
  time: string;
  content: string;
  dateTime: string;
};

const csvCells = (input: string): string[][] => {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = '';
  let quoted = false;

  for (let i = 0; i < input.length; i++) {
    const char = input[i];
    if (quoted) {
      if (char === '"' && input[i + 1] === '"') {
        field += '"';
        i++;
      } else if (char === '"') {
        quoted = false;
      } else {
        field += char;
      }
      continue;
    }

    if (char === '"') {
      quoted = true;
    } else if (char === ',') {
      row.push(field);
      field = '';
    } else if (char === '\n' || char === '\r') {
      if (char === '\r' && input[i + 1] === '\n') i++;
      row.push(field);
      field = '';
      rows.push(row);
      row = [];
    } else {
      field += char;
    }
  }

  if (field.length || row.length) {
    row.push(field);
    rows.push(row);
  }
  return rows;
};

export const parseBulkDraftCsv = (input: string) => {
  const rows: BulkCsvRow[] = [];
  const errors: string[] = [];
  const table = csvCells(input.replace(/^\uFEFF/, ''))
    .filter((row) => row.some((cell) => cell.trim()))
    .map((row) => row.map((cell) => cell.trim()));

  if (!table.length) {
    return { rows, errors };
  }

  const header = table[0].map((cell) => cell.toLowerCase());
  const dateIndex = header.findIndex((cell) =>
    ['date', 'publish date', 'publishdate'].includes(cell)
  );
  const timeIndex = header.findIndex((cell) =>
    ['time', 'post time', 'posttime'].includes(cell)
  );
  const contentIndex = header.findIndex((cell) =>
    ['content', 'caption', 'post', 'text', 'message'].includes(cell)
  );

  if (dateIndex === -1 || contentIndex === -1) {
    return {
      rows,
      errors: [
        'Add a header row with at least "date" and "content". Optional: "time".',
      ],
    };
  }

  for (let index = 1; index < table.length; index++) {
    const row = table[index];
    const line = index + 1;
    const rawDate = row[dateIndex] || '';
    const rawTime =
      timeIndex === -1 || !row[timeIndex] ? '09:00' : row[timeIndex];
    const content = row[contentIndex] || '';

    if (!/^\d{4}-\d{2}-\d{2}$/.test(rawDate)) {
      errors.push(`Row ${line}: date must be YYYY-MM-DD.`);
      continue;
    }
    if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(rawTime)) {
      errors.push(`Row ${line}: time must be HH:mm, for example 09:00.`);
      continue;
    }
    const dateTime = dayjs(`${rawDate}T${rawTime}:00`);
    if (!dateTime.isValid() || dateTime.format('YYYY-MM-DD') !== rawDate) {
      errors.push(`Row ${line}: that date and time is not valid.`);
      continue;
    }
    if (!dateTime.isAfter(dayjs())) {
      errors.push(`Row ${line}: the date must be in the future.`);
      continue;
    }
    if (!content) {
      errors.push(`Row ${line}: content is empty.`);
      continue;
    }
    if (content.length > 3000) {
      errors.push(`Row ${line}: content is longer than 3000 characters.`);
      continue;
    }
    rows.push({
      date: rawDate,
      time: rawTime,
      content,
      dateTime: dateTime.toISOString(),
    });
  }

  if (rows.length > 100) {
    errors.push('A single import can contain at most 100 rows.');
  }

  return { rows, errors };
};
