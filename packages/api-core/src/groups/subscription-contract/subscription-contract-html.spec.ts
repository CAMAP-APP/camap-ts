import { htmlToPdfContent, normalizeColor } from './subscription-contract-html';

describe('htmlToPdfContent', () => {
  it('returns nothing for an empty description', () => {
    expect(htmlToPdfContent(null)).toEqual([]);
    expect(htmlToPdfContent('   ')).toEqual([]);
    expect(htmlToPdfContent('<p>&nbsp;</p><p> </p>')).toEqual([]);
  });

  it('keeps plain text as is', () => {
    expect(htmlToPdfContent(' Fromages fermiers\nau lait cru ')).toEqual([{ text: 'Fromages fermiers\nau lait cru' }]);
  });

  it('decodes entities and keeps inline formatting', () => {
    const content = htmlToPdfContent(
      '<p>Paiement &agrave; l\'ordre de <strong><span style="color: #236fa1;">"EARL"</span></strong>. <em>Merci</em>&nbsp;</p>',
    );
    expect(content).toEqual([
      {
        text: [
          { text: "Paiement à l'ordre de " },
          { text: '"EARL"', bold: true, color: '#236fa1' },
          { text: '. ' },
          { text: 'Merci', italics: true },
        ],
        margin: [0, 0, 0, 2],
      },
    ]);
  });

  it('renders one paragraph per block, with alignment, indentation and short hex colors', () => {
    const content = htmlToPdfContent(
      '<div class="gmail_default" style="font-family: arial;">\n' +
        '<p style="text-align: left; margin-left: 40px;">21 octobre : Lin+tournesol</p>\n' +
        '<p style="text-align: center;"><span style="color: #e03e2d;">30 d&eacute;cembre : pas de pain</span></p>\n' +
        '</div>',
    );
    expect(content).toEqual([
      { text: [{ text: '21 octobre : Lin+tournesol' }], margin: [30, 0, 0, 2], alignment: 'left' },
      {
        text: [{ text: '30 décembre : pas de pain', color: '#e03e2d' }],
        margin: [0, 0, 0, 2],
        alignment: 'center',
      },
    ]);
  });

  it('handles line breaks, lists, headings and links', () => {
    const content = htmlToPdfContent(
      '<h2>Infos</h2><p>Ligne 1<br>Ligne 2</p><ul><li>Pain</li><li><b>Miel</b></li></ul>' +
        '<ol><li>Un</li></ol><p><a href="https://camap.amap44.org">site</a> <a href="javascript:alert(1)">x</a></p>',
    );
    expect(content).toEqual([
      { text: [{ text: 'Infos' }], margin: [0, 0, 0, 2], fontSize: 10.5, bold: true },
      { text: [{ text: 'Ligne 1' }, { text: '\n' }, { text: 'Ligne 2' }], margin: [0, 0, 0, 2] },
      { text: [{ text: '• Pain' }], margin: [10, 0, 0, 2] },
      { text: [{ text: '• ' }, { text: 'Miel', bold: true }], margin: [10, 0, 0, 2] },
      { text: [{ text: '1. Un' }], margin: [10, 0, 0, 2] },
      {
        text: [
          { text: 'site', decoration: 'underline', link: 'https://camap.amap44.org' },
          { text: ' x' },
        ],
        margin: [0, 0, 0, 2],
      },
    ]);
  });

  it('ignores scripts and styles and tolerates unbalanced markup', () => {
    const content = htmlToPdfContent('<style>p{}</style><script>alert(1)</script><p><em>texte</p><p>suite');
    expect(content).toEqual([
      { text: [{ text: 'texte', italics: true }], margin: [0, 0, 0, 2] },
      { text: [{ text: 'suite' }], margin: [0, 0, 0, 2] },
    ]);
  });
});

describe('normalizeColor', () => {
  it.each([
    ['#000', '#000000'],
    ['#236FA1', '#236FA1'],
    ['rgb(224, 62, 45)', '#e03e2d'],
    ['red', 'red'],
    ['inherit', undefined],
    ['var(--x)', undefined],
    [undefined, undefined],
  ])('%s -> %s', (input, expected) => {
    expect(normalizeColor(input)).toBe(expected);
  });
});
