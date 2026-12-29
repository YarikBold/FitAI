import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { Content } from '@google/genai';

// Nutrition5k (Thames et al., CC BY 4.0). See portion-refs/README.md.
const samples = [
  ['1563477659', 'Sparse pieces on a dinner plate', 52],
  ['1559061752', 'Small side plate with a mound', 124],
  ['1565378770', 'Partial dinner plate with three foods', 287],
  ['1563998323', 'Full dinner plate with stacked pieces', 574],
  ['1565725244', 'Deep mixing bowl with layers', 590],
] as const;

let references: Content[] | undefined;

// Keep the scale examples in a separate exchange. Never cache the user's photo
// or mix examples into the target meal, multiple views or a user's own notes.
export function portionExamples(): Content[] {
  if (references) return references;
  try {
    references = [
      {
        role: 'user',
        parts: [
          {
            text: 'Calibration only. What are the weighed edible masses in these five independent examples?',
          },
          ...samples.map(([id]) => ({
            inlineData: {
              mimeType: 'image/jpeg',
              data: readFileSync(join(process.cwd(), 'server/portion-refs', id + '.jpg'), 'base64'),
            },
          })),
        ],
      },
      {
        role: 'model',
        parts: [
          { text: samples.map(([, cue, mass], i) => i + 1 + '. ' + cue + ' — ' + mass + ' g').join('\n') },
        ],
      },
    ];
  } catch {
    // Installations without reference images can still use the visual estimator.
    console.warn('Portion scale examples unavailable');
    references = [];
  }
  return references;
}
