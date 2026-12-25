import { MailsService } from '../src/mails/mails.service';
import { closeTestApp, initTestApp, TestContextHelper } from './utils';

/**
 * Renders the real mail templates (built in mails/dist by `pretest:e2e`).
 * Twing 5 crashed under Node 24 (util.isNullOrUndefined was removed in Node 23).
 */
describe('Mail templates rendering (e2e)', () => {
  let helper: TestContextHelper;
  let mailsService: MailsService;

  beforeAll(async () => {
    helper = await initTestApp();
    mailsService = helper.app.get(MailsService);
  });

  afterAll(async () => {
    if (helper) await closeTestApp(helper);
  });

  it('Should render addedToGroupByOther.twig with its parameters', async () => {
    const html = await mailsService.renderTwing('addedToGroupByOther.twig', {
      recipientName: 'Jeanne Martin',
      senderName: 'Paul Durand',
      groupName: 'AMAP des Lilas',
      link: 'https://camap.test/group/1',
      theme: { name: 'CAMAP' },
    });

    expect(html).toContain('Jeanne Martin');
    expect(html).toContain('Paul Durand');
    expect(html).toContain('AMAP des Lilas');
  });

  it('Should HTML-escape variables', async () => {
    const html = await mailsService.renderTwing('addedToGroupByOther.twig', {
      recipientName: '<script>alert(1)</script>',
      senderName: 'Paul Durand',
      groupName: 'AMAP des Lilas',
      link: 'https://camap.test/group/1',
      theme: { name: 'CAMAP' },
    });

    expect(html).not.toContain('<script>alert(1)</script>');
    expect(html).toContain('&lt;script&gt;alert(1)&lt;/script&gt;');
  });

  it('Should render undefined variables as empty strings', async () => {
    const html = await mailsService.renderTwing('invitationToCreateAccount.twig', {});

    expect(html.length).toBeGreaterThan(0);
  });

  it('Should keep the raw filter for trusted HTML', async () => {
    const html = await mailsService.renderTwing('message.twig', {
      text: '<p class="from-editor">Bonjour</p>',
      groupName: 'AMAP des Lilas',
      theme: { name: 'CAMAP' },
    });

    expect(html).toMatch(/<p[^>]*from-editor[^>]*>Bonjour<\/p>/);
  });

  it('Should style the button of vendorClaim.twig', async () => {
    const link = 'https://camap.test/vendor/claim/12/0a1b2c';
    const html = await mailsService.renderTwing('vendorClaim.twig', {
      userName: 'Jeanne Martin',
      userEmail: 'jeanne@example.com',
      vendorName: 'Ferme des Lilas',
      link,
      theme: { name: 'CAMAP' },
    });

    expect(html).toContain('Ferme des Lilas');
    const [button] = html.match(/<a class="button"[^>]*>/) ?? [];
    expect(button).toContain(link);
    expect(button).toContain('background-color: #eb702f');
  });
});
