import { parseCoachMarkdown } from './learning-coach.markdown';

describe('parseCoachMarkdown', () => {
  it('parses headings, paragraphs, bold text, lists and fenced code as structured text', () => {
    const blocks = parseCoachMarkdown([
      '## Définition',
      '',
      'Le **drawdown** mesure le recul depuis un sommet.',
      'Il peut conserver les retours à la ligne.',
      '',
      '- Sommet : `12 000 €`',
      '- Creux : `9 000 €`',
      '',
      '1. Calculer la variation',
      '2) Interpréter le résultat',
      '',
      '```text',
      'perte = creux - sommet',
      '```'
    ].join('\n'));

    expect(blocks.map(block => block.kind)).toEqual([
      'heading', 'paragraph', 'unordered-list', 'ordered-list', 'code-block'
    ]);
    expect(blocks[0]).toEqual({ kind: 'heading', level: 3, parts: [{ kind: 'text', text: 'Définition' }] });
    expect(blocks[1]).toEqual({ kind: 'paragraph', parts: [
      { kind: 'text', text: 'Le ' }, { kind: 'bold', text: 'drawdown' },
      { kind: 'text', text: ' mesure le recul depuis un sommet.\nIl peut conserver les retours à la ligne.' }
    ] });
    expect(blocks[2]).toEqual({ kind: 'unordered-list', items: [
      [{ kind: 'text', text: 'Sommet : ' }, { kind: 'code', text: '12 000 €' }],
      [{ kind: 'text', text: 'Creux : ' }, { kind: 'code', text: '9 000 €' }]
    ] });
    expect(blocks[3].kind).toBe('ordered-list');
    expect(blocks[4]).toEqual({ kind: 'code-block', language: 'text', text: 'perte = creux - sommet' });
  });

  it('keeps raw HTML and unmatched Markdown delimiters as ordinary text', () => {
    expect(parseCoachMarkdown('<img src=x onerror=alert(1)> et **incomplet')).toEqual([{
      kind: 'paragraph',
      parts: [{ kind: 'text', text: '<img src=x onerror=alert(1)> et **incomplet' }]
    }]);
  });

  it('normalizes Windows line endings and safely handles an unfinished code fence', () => {
    expect(parseCoachMarkdown('```\r\nligne 1\r\nligne 2').at(0)).toEqual({
      kind: 'code-block', language: '', text: 'ligne 1\nligne 2'
    });
  });
});
