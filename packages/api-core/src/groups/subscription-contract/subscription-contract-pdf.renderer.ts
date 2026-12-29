import { Injectable } from '@nestjs/common';
import { Column, Content, TableCell, TDocumentDefinitions, TFontDictionary } from 'pdfmake/interfaces';
import { htmlToPdfContent } from './subscription-contract-html';
import { ContractParty, SubscriptionContractData } from './subscription-contract.interface';
import { CONTRACT_LABELS, PAYMENT_TYPE_LABELS } from './subscription-contract.labels';
import PdfPrinter = require('pdfmake');
import vfsFonts = require('pdfmake/build/vfs_fonts');

const ACCENT_COLOR = '#8a5a00';
const BORDER_COLOR = '#b9b9b9';
const LIGHT_BORDER_COLOR = '#e2e2e2';
const HEADER_FILL_COLOR = '#f3ede2';
const NOTE_FILL_COLOR = '#fbf7ef';
const MUTED_COLOR = '#666666';
const LOGO_SIZE = 54;
const PAGE_MARGIN_X = 34;
const CALENDAR_COLUMNS = 7;

/** Roboto shipped with pdfmake: Medium is used as the bold weight */
const loadFonts = (): TFontDictionary => {
  const vfs = vfsFonts as unknown as Record<string, string>;
  const font = (fileName: string): Buffer => Buffer.from(vfs[fileName], 'base64');
  return {
    Roboto: {
      normal: font('Roboto-Regular.ttf'),
      bold: font('Roboto-Medium.ttf'),
      italics: font('Roboto-Italic.ttf'),
      bolditalics: font('Roboto-MediumItalic.ttf'),
    },
  };
};

/** "12,70 €" with a regular no-break space (glyph available in Roboto) */
export const formatPrice = (value: number): string => `${value.toFixed(2).replace('.', ',')} €`;

const formatQuantity = (value: number): string =>
  Number.isInteger(value) ? `${value}` : value.toFixed(2).replace(/0+$/, '').replace('.', ',');

const sectionTitle = (title: string): Content => ({
  text: title.toUpperCase(),
  bold: true,
  color: ACCENT_COLOR,
  fontSize: 9,
  margin: [0, 0, 0, 3],
});

/** A bordered block with a title, like the sections of the paper contract */
const block = (title: string, content: Content[], unbreakable = true): Content => ({
  table: {
    widths: ['*'],
    body: [[{ stack: [sectionTitle(title), ...content], unbreakable }]],
  },
  layout: {
    hLineColor: () => BORDER_COLOR,
    vLineColor: () => BORDER_COLOR,
    hLineWidth: () => 0.7,
    vLineWidth: () => 0.7,
    paddingLeft: () => 7,
    paddingRight: () => 7,
    paddingTop: () => 4,
    paddingBottom: () => 4,
  },
  margin: [0, 0, 0, 5],
});

type KeyValueRow = [string, string | Content, boolean?];

const keyValueTable = (rows: KeyValueRow[]): Content => ({
  table: {
    widths: ['auto', '*'],
    body: rows.map(([key, value, bold]): TableCell[] => [
      { text: key, color: MUTED_COLOR, noWrap: true },
      typeof value === 'string' ? { text: value, bold: !!bold } : value,
    ]),
  },
  layout: {
    defaultBorder: false,
    paddingLeft: () => 0,
    paddingRight: () => 10,
    paddingTop: () => 0.5,
    paddingBottom: () => 0.5,
  },
});

const partyLines = (party: ContractParty): Content[] => [
  { text: party.name, bold: true },
  ...party.addressLines.map((line): Content => ({ text: line })),
  ...(party.email ? [{ text: party.email }] : []),
  ...(party.phone ? [{ text: party.phone }] : []),
];

const documentTitle = (data: SubscriptionContractData): string =>
  data.kind === 'orderForm' ? CONTRACT_LABELS.orderFormTitle : CONTRACT_LABELS.title;

const buildHeader = (data: SubscriptionContractData): Content[] => {
  const logo = (dataUrl: string | null): Content =>
    dataUrl ? { image: dataUrl, fit: [LOGO_SIZE, LOGO_SIZE], width: LOGO_SIZE } : { text: '', width: LOGO_SIZE };
  const { catalog } = data;
  let season = '';
  if (catalog.firstDistributionDate && catalog.lastDistributionDate) {
    season =
      catalog.firstDistributionDate === catalog.lastDistributionDate
        ? CONTRACT_LABELS.singleDistribution(catalog.firstDistributionDate)
        : CONTRACT_LABELS.seasonFromTo(catalog.firstDistributionDate, catalog.lastDistributionDate);
  }
  return [
    {
      columns: [
        logo(data.groupLogo),
        {
          width: '*',
          alignment: 'center',
          stack: [
            { text: data.groupName, bold: true, fontSize: 11 },
            { text: documentTitle(data), bold: true, fontSize: 13.5, margin: [0, 2, 0, 0] },
            { text: catalog.name, bold: true, fontSize: 13.5, color: ACCENT_COLOR },
            { text: season, margin: [0, 2, 0, 0] },
          ],
        },
        logo(data.vendorLogo),
      ],
      columnGap: 10,
    },
    {
      canvas: [{ type: 'line', x1: 0, y1: 4, x2: 595.28 - 2 * PAGE_MARGIN_X, y2: 4, lineWidth: 1.5, lineColor: ACCENT_COLOR }],
      margin: [0, 0, 0, 6],
    },
  ];
};

const coordinatorBlock = (coordinator: ContractParty): Content => ({
  stack: [
    { text: CONTRACT_LABELS.coordinator.toUpperCase(), bold: true, fontSize: 8, color: MUTED_COLOR, margin: [0, 0, 0, 3] },
    ...partyLines(coordinator),
  ],
  italics: true,
  color: MUTED_COLOR,
  alignment: 'center',
  margin: [0, 5, 0, 0],
});

const buildParties = (data: SubscriptionContractData): Content => {
  const [member, ...otherMembers] = data.members;
  const memberContent: Content[] = member ? partyLines(member) : [];
  otherMembers.forEach((other) => {
    memberContent.push({ text: `${CONTRACT_LABELS.alternateWith} ${other.name}`, italics: true, margin: [0, 3, 0, 0] });
  });

  const { vendor } = data;
  const vendorContent: Content[] = [
    { text: vendor.name, bold: true },
    ...(vendor.companyName !== vendor.name ? [{ text: vendor.companyName }] : []),
    ...vendor.addressLines.map((line): Content => ({ text: line })),
    ...(vendor.email ? [{ text: vendor.email }] : []),
    ...(vendor.phone ? [{ text: vendor.phone }] : []),
    ...(vendor.companyNumber
      ? [{ text: `${CONTRACT_LABELS.companyNumber} ${vendor.companyNumber}`, color: MUTED_COLOR, fontSize: 8 }]
      : []),
  ];

  // the contract binds the subscriber and the vendor: the coordinator stands in between, in a lighter style
  const columns: Column[] = [{ width: '*', stack: [block(CONTRACT_LABELS.member, memberContent)] }];
  if (data.coordinator) {
    columns.push({
      width: '*',
      stack: [coordinatorBlock(data.coordinator)],
    });
  }
  columns.push({ width: '*', stack: [block(CONTRACT_LABELS.vendor, vendorContent)] });
  return { columns, columnGap: 6 };
};

const buildEngagement = (data: SubscriptionContractData): Content => {
  const { engagement } = data;
  const leftRows: KeyValueRow[] = [
    [
      CONTRACT_LABELS.engagementPeriod,
      { text: CONTRACT_LABELS.periodFromTo(engagement.startDate, engagement.endDate), noWrap: true },
    ],
    [CONTRACT_LABELS.distributionsNb, `${engagement.distributionsNb}`],
  ];
  // without absences management, every distribution is effective: no need for these rows
  if (engagement.hasAbsences) {
    leftRows.push(
      [CONTRACT_LABELS.absencesNb, `${engagement.absencesNb}`],
      [CONTRACT_LABELS.effectiveDistributionsNb, `${engagement.effectiveDistributionsNb}`, true],
    );
  }
  const rightRows: KeyValueRow[] = [];
  if (engagement.distribMinOrdersTotal !== null) {
    rightRows.push([CONTRACT_LABELS.distribMinOrdersTotal, formatPrice(engagement.distribMinOrdersTotal)]);
  }
  if (engagement.catalogMinOrdersTotal !== null) {
    rightRows.push([
      CONTRACT_LABELS.catalogMinOrdersTotal,
      {
        text: [
          formatPrice(engagement.catalogMinOrdersTotal),
          ...(engagement.catalogMinOrdersTotalIsProrated
            ? [{ text: `\n${CONTRACT_LABELS.proratedMinimum}`, fontSize: 7.5, color: MUTED_COLOR, italics: true }]
            : []),
        ],
      },
    ]);
  }
  rightRows.push([CONTRACT_LABELS.editionDate, CONTRACT_LABELS.dateAtTime(data.editionDate, data.editionTime)]);

  return block(CONTRACT_LABELS.engagement, [
    {
      columns: [
        { width: '*', stack: [keyValueTable(leftRows)] },
        { width: 'auto', stack: [keyValueTable(rightRows)] },
      ],
      columnGap: 16,
    },
  ]);
};

const noteBox = (text: string): Content => ({
  table: { widths: ['*'], body: [[{ text, fontSize: 8, fillColor: NOTE_FILL_COLOR }]] },
  layout: {
    defaultBorder: false,
    vLineWidth: (index: number) => (index === 0 ? 2 : 0),
    vLineColor: () => ACCENT_COLOR,
  },
  margin: [0, 5, 0, 0],
});

const contractTotalLabel = (data: SubscriptionContractData): string => {
  if (data.kind === 'classic') return CONTRACT_LABELS.contractTotal;
  if (data.kind === 'orderForm') return CONTRACT_LABELS.orderedTotal;
  return data.totals.productsSource === 'orders' ? CONTRACT_LABELS.depositOrdered : CONTRACT_LABELS.deposit;
};

const productsNote = (data: SubscriptionContractData): string | null => {
  const { engagement } = data;
  if (data.kind === 'classic') return null;
  if (data.kind === 'orderForm') return CONTRACT_LABELS.orderFormNote(data.editionDate);
  if (data.totals.productsSource === 'defaultOrder') return CONTRACT_LABELS.variableContractNote;
  return CONTRACT_LABELS.noDefaultOrderNote(
    data.editionDate,
    engagement.catalogMinOrdersTotal !== null ? formatPrice(engagement.catalogMinOrdersTotal) : null,
    engagement.catalogMinOrdersTotalIsProrated,
  );
};

const buildProducts = (data: SubscriptionContractData): Content => {
  const { products, totals, engagement } = data;
  const fromOrders = totals.productsSource === 'orders';
  const title = fromOrders ? CONTRACT_LABELS.orderedProducts(data.editionDate) : CONTRACT_LABELS.products;
  const note = productsNote(data);
  if (products.length === 0) {
    const empty: Content[] = [{ text: CONTRACT_LABELS.noProducts, italics: true }];
    if (note && fromOrders) empty.push(noteBox(note));
    return block(title, empty);
  }

  const headerCell = (text: string, alignment: 'left' | 'right' = 'left'): TableCell => ({
    text,
    bold: true,
    fontSize: 8,
    fillColor: HEADER_FILL_COLOR,
    alignment,
  });
  const footerRow = (label: string, value: string, fontSize = 9): TableCell[] => [
    { text: label, colSpan: 4, alignment: 'right', bold: true, fontSize },
    {},
    {},
    {},
    { text: value, alignment: 'right', bold: true, fontSize },
  ];

  const isVariable = data.kind !== 'classic';
  const body: TableCell[][] = [
    [
      headerCell(CONTRACT_LABELS.product),
      headerCell(CONTRACT_LABELS.packaging),
      headerCell(CONTRACT_LABELS.unitPrice, 'right'),
      headerCell(fromOrders ? CONTRACT_LABELS.totalQuantity : CONTRACT_LABELS.quantityPerDistribution, 'right'),
      headerCell(CONTRACT_LABELS.subTotal, 'right'),
    ],
    ...products.map((line): TableCell[] => [
      { text: line.name },
      { text: line.packaging },
      { text: formatPrice(line.unitPrice), alignment: 'right' },
      { text: formatQuantity(line.quantity), alignment: 'right' },
      { text: formatPrice(line.subTotal), alignment: 'right' },
    ]),
  ];
  if (!fromOrders) {
    body.push(footerRow(CONTRACT_LABELS.totalPerDistribution, formatPrice(totals.perDistribution)));
  }
  if (isVariable && !fromOrders) {
    const timesLabel = engagement.hasAbsences
      ? CONTRACT_LABELS.timesEffectiveDistributions(engagement.effectiveDistributionsNb)
      : CONTRACT_LABELS.timesDistributions(engagement.distributionsNb);
    body.push(footerRow(timesLabel, ''));
  }
  body.push(footerRow(contractTotalLabel(data), formatPrice(totals.contractTotal), 10.5));

  const lastRowIndex = body.length;
  const content: Content[] = [
    {
      table: { headerRows: 1, widths: ['*', 'auto', 'auto', 'auto', 'auto'], body },
      layout: {
        defaultBorder: false,
        hLineWidth: (index: number) => (index === lastRowIndex - 1 ? 1.5 : index > 0 && index <= products.length + 1 ? 0.5 : 0),
        hLineColor: (index: number) => (index === lastRowIndex - 1 ? ACCENT_COLOR : LIGHT_BORDER_COLOR),
        vLineWidth: () => 0,
        paddingTop: () => 1.5,
        paddingBottom: () => 1.5,
      },
    },
  ];
  if (note) {
    content.push(noteBox(note));
  }
  return block(title, content, false);
};

const buildCalendar = (data: SubscriptionContractData): Content => {
  const { distributions } = data;
  const infoParts = [distributions.scheduleLabel, distributions.placeLabel].filter((part): part is string => !!part);
  const hasAbsence = distributions.dates.some((date) => date.isAbsence);

  const cells: TableCell[] = distributions.dates.map((date) => ({
    text: date.date,
    alignment: 'center',
    fontSize: 8,
    ...(date.isAbsence ? { decoration: 'lineThrough', color: '#999999', fillColor: '#f4f4f4' } : {}),
  }));
  const rows: TableCell[][] = [];
  for (let index = 0; index < cells.length; index += CALENDAR_COLUMNS) {
    const row = cells.slice(index, index + CALENDAR_COLUMNS);
    while (row.length < CALENDAR_COLUMNS) row.push({ text: '', border: [false, false, false, false] });
    rows.push(row);
  }

  const content: Content[] = [];
  if (infoParts.length > 0 || hasAbsence) {
    content.push({
      text: [
        { text: infoParts.join(' – ') },
        ...(hasAbsence
          ? [
              { text: infoParts.length > 0 ? ' · ' : '' },
              { text: 'jj/mm/aaaa', decoration: 'lineThrough' as const, color: MUTED_COLOR },
              { text: ` ${CONTRACT_LABELS.absenceLegend}`, color: MUTED_COLOR },
            ]
          : []),
      ],
      fontSize: 8,
      margin: [0, 0, 0, 3],
    });
  }
  if (rows.length > 0) {
    content.push({
      table: { widths: Array(CALENDAR_COLUMNS).fill('*'), body: rows, dontBreakRows: true },
      layout: {
        hLineColor: () => LIGHT_BORDER_COLOR,
        vLineColor: () => LIGHT_BORDER_COLOR,
        hLineWidth: () => 0.5,
        vLineWidth: () => 0.5,
        paddingTop: () => 1,
        paddingBottom: () => 1,
      },
    });
  }
  return block(CONTRACT_LABELS.calendar, content, false);
};

const buildSettlement = (data: SubscriptionContractData): Content => {
  const { settlement } = data;
  const totalLabel = contractTotalLabel(data);

  const left: Content[] = [
    {
      table: {
        widths: ['*', 'auto'],
        body: [
          [totalLabel, { text: formatPrice(settlement.contractTotal), alignment: 'right' }],
          [CONTRACT_LABELS.alreadyPaid, { text: formatPrice(settlement.paidTotal), alignment: 'right' }],
          [
            { text: CONTRACT_LABELS.remaining, bold: true },
            { text: formatPrice(settlement.remaining), alignment: 'right', bold: true },
          ],
          ...settlement.shares.map((share): TableCell[] => [
            CONTRACT_LABELS.shareOf(share.name),
            {
              text: `${formatPrice(share.total)} (${CONTRACT_LABELS.shareRemaining(formatPrice(share.remaining))})`,
              alignment: 'right',
            },
          ]),
        ],
      },
      layout: 'noBorders',
    },
  ];
  // payment means depend on each vendor: only the check payee is given
  left.push({
    text: [CONTRACT_LABELS.checkOrder, ' ', { text: settlement.checkOrder, bold: true }],
    fontSize: 8,
    margin: [0, 4, 0, 0],
  });

  const right: Content[] =
    settlement.payments.length === 0
      ? [{ text: CONTRACT_LABELS.noPayment, italics: true, color: MUTED_COLOR }]
      : [
          {
            table: {
              widths: ['*', '*', 'auto'],
              body: [
                [CONTRACT_LABELS.paymentDate, CONTRACT_LABELS.paymentType, CONTRACT_LABELS.paymentAmount].map(
                  (text): TableCell => ({ text, bold: true, fontSize: 8, fillColor: HEADER_FILL_COLOR }),
                ),
                ...settlement.payments.map((payment): TableCell[] => [
                  { text: payment.date, fontSize: 8 },
                  { text: payment.type ? PAYMENT_TYPE_LABELS[payment.type] : '', fontSize: 8 },
                  { text: formatPrice(payment.amount), fontSize: 8, alignment: 'right' },
                ]),
              ],
            },
            layout: {
              hLineColor: () => '#cccccc',
              vLineColor: () => '#cccccc',
              hLineWidth: () => 0.5,
              vLineWidth: () => 0.5,
            },
          },
          {
            text: CONTRACT_LABELS.paymentsRecordedOn(data.editionDate),
            fontSize: 8,
            color: MUTED_COLOR,
            margin: [0, 2, 0, 0],
          },
        ];

  return block(CONTRACT_LABELS.settlement, [{ columns: [{ width: '*', stack: left }, { width: '*', stack: right }], columnGap: 14 }]);
};

/**
 * "Lu et approuvé" is not printed: it only has a legal value when handwritten.
 * The vendor proposes the contract: its place and date are prefilled (vendor city, start of the engagement).
 */
const buildSignatures = (data: SubscriptionContractData): Content => {
  const signatureCell = (title: string, madeAt: string): TableCell => ({
    stack: [
      { text: title.toUpperCase(), bold: true },
      { text: madeAt, fontSize: 8, margin: [0, 3, 0, 0] },
    ],
    margin: [0, 0, 0, 48],
  });
  return {
    table: {
      widths: ['*', '*'],
      body: [
        [
          signatureCell(CONTRACT_LABELS.member, CONTRACT_LABELS.madeAt(null, null)),
          signatureCell(CONTRACT_LABELS.vendor, CONTRACT_LABELS.madeAt(data.vendor.city, data.engagement.startDate)),
        ],
      ],
      dontBreakRows: true,
    },
    layout: {
      hLineColor: () => BORDER_COLOR,
      vLineColor: () => BORDER_COLOR,
      hLineWidth: () => 0.7,
      vLineWidth: () => 0.7,
      paddingLeft: () => 7,
      paddingTop: () => 5,
    },
  };
};

/**
 * Pure transformation of the contract data into a pdfmake document (no I/O)
 */
export const buildContractDocDefinition = (data: SubscriptionContractData): TDocumentDefinitions => {
  const content: Content[] = [...buildHeader(data), buildParties(data)];
  const description = htmlToPdfContent(data.catalog.description);
  if (description.length) {
    content.push(block(CONTRACT_LABELS.description, description, false));
  }
  // an order form has no engagement
  if (data.kind !== 'orderForm') content.push(buildEngagement(data));
  content.push(buildProducts(data), buildCalendar(data), buildSettlement(data), buildSignatures(data));

  return {
    pageSize: 'A4',
    pageMargins: [PAGE_MARGIN_X, 24, PAGE_MARGIN_X, 32],
    info: {
      title: `${documentTitle(data)} – ${data.catalog.name}`,
      creator: 'CAMAP',
    },
    defaultStyle: { font: 'Roboto', fontSize: 8.8, lineHeight: 1.08 },
    content,
    footer: (currentPage: number, pageCount: number): Content => ({
      columns: [
        { width: '*', text: CONTRACT_LABELS.footerLeft(data.subscriptionId, data.catalog.name) },
        {
          width: 'auto',
          text: CONTRACT_LABELS.footerRight(data.editionDate, data.editionTime, currentPage, pageCount),
          alignment: 'right',
        },
      ],
      columnGap: 12,
      fontSize: 7,
      color: '#777777',
      margin: [PAGE_MARGIN_X, 12, PAGE_MARGIN_X, 0],
    }),
  };
};

@Injectable()
export class SubscriptionContractPdfRenderer {
  private readonly printer = new PdfPrinter(loadFonts());

  render(data: SubscriptionContractData): Promise<Buffer> {
    const document = this.printer.createPdfKitDocument(buildContractDocDefinition(data));
    return new Promise<Buffer>((resolve, reject) => {
      const chunks: Buffer[] = [];
      document.on('data', (chunk: Buffer) => chunks.push(chunk));
      document.on('end', () => resolve(Buffer.concat(chunks)));
      document.on('error', reject);
      document.end();
    });
  }
}
