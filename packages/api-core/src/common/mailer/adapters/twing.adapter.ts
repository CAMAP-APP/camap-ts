import * as fs from 'fs';
import * as inlineCSS from 'inline-css';
import * as path from 'path';
import { join } from 'path';
import {
  createAutoEscapeNode,
  createEnvironment,
  createFilesystemLoader,
  createFilter,
  createMarkup,
  TwingEnvironment,
  TwingExecutionContext,
  TwingNodeVisitor,
  TwingTemplate,
} from 'twing';
import { MailerOptions } from '../interfaces/mailer-options.interface';
import { ISendMailOptions } from '../interfaces/send-mail-options.interface';
import { TemplateAdapter } from '../interfaces/template-adapter.interface';
import MailMessage = require('nodemailer/lib/mailer/mail-message');

const i18next = require('i18next');
const SyncBackend = require('i18next-fs-backend');

i18next.use(SyncBackend).init({
  initImmediate: false,
  ns: ['translation'],
  // debug: true,
  lng: 'fr',
  fallbackLng: 'fr',
  interpolation: { escapeValue: false },
  backend: {
    loadPath: join(
      __dirname,
      '../../../../../../public/locales/{{lng}}/{{ns}}.json',
    ),
  },
});

const createTransFilter = () =>
  createFilter(
    'trans',
    (_executionContext: TwingExecutionContext, key: string): Promise<string> => {
      const splited = key.split(':');
      const ns = key.includes(':') ? splited.shift() : 'translation';
      if (ns !== 'translation') {
        i18next.loadNamespaces(ns);
      }
      return Promise.resolve(i18next.t(`${ns}:${splited.join(':')}`));
    },
    [{ name: 'key' }],
  );

/**
 * Twing 7's `raw` filter throws on `undefined` (it only checks `null`), Twing 5 rendered an empty string.
 * Keeping the name `raw` keeps the filter recognised as safe by the escaper.
 */
const createRawFilter = () =>
  createFilter(
    'raw',
    (_executionContext: TwingExecutionContext, value: unknown) =>
      Promise.resolve(createMarkup(value === null || value === undefined ? '' : String(value))),
    [],
  );

const HTML_ESCAPING_STRATEGY = 'html';

/**
 * `autoEscapingStrategy` only wraps the template body: in a template that extends another one,
 * the blocks are outside that body and Twing 7 does not escape them.
 * This visitor wraps every block body, it runs before Twing's escaper visitor.
 */
const blocksAutoEscapeVisitor: TwingNodeVisitor = {
  enterNode: (node) => {
    if (node.type !== 'block') return node;

    const { body } = node.children;
    if (body.type !== 'auto_escape') {
      node.children.body = createAutoEscapeNode(
        HTML_ESCAPING_STRATEGY,
        body,
        body.line,
        body.column,
      );
    }
    return node;
  },
  leaveNode: (node) => node,
};

/**
 * Twing environment for the mail templates of `templateDir`.
 *
 * Keeps the behaviour of Twing 5:
 * - output is HTML-escaped by default, blocks included (Twing 7 no longer escapes unless asked to);
 * - `raw` accepts undefined values;
 * - see `renderMailTemplate` for undefined variables.
 */
export const createMailTwingEnvironment = (templateDir: string): TwingEnvironment => {
  const loader = createFilesystemLoader(fs);
  loader.addPath(templateDir);

  const environment = createEnvironment(loader, {
    autoEscapingStrategy: HTML_ESCAPING_STRATEGY,
  });
  environment.addNodeVisitor(blocksAutoEscapeVisitor);
  environment.addFilter(createRawFilter());
  environment.addFilter(createTransFilter());

  return environment;
};

/**
 * Renders a loaded template. `strict: false` keeps the behaviour of Twing 5:
 * an undefined variable renders as an empty string instead of throwing.
 */
export const renderMailTemplate = (
  environment: TwingEnvironment,
  template: TwingTemplate,
  context: Record<string, any>,
): Promise<string> => template.render(environment, context, { strict: false });

export class TwingAdapter implements TemplateAdapter {
  private environments: Map<string, TwingEnvironment> = new Map();

  private precompiledTemplates: Map<string, TwingTemplate> = new Map();

  compile(
    mail: MailMessage<any>,
    callback: (err?: any, body?: string) => any,
    options: MailerOptions,
  ): void {
    const mailData = mail.data as ISendMailOptions;
    const templateExt = path.extname(mailData.template) || '.twig';
    const templateName = path.basename(mailData.template, templateExt);
    const templateDir = options.template?.dir ?? path.dirname(mailData.template);

    this.renderTemplate(templateName + templateExt, templateDir, mailData.context)
      .then((html) => {
        mailData.html = html;

        return callback();
      })
      .catch(callback);
  }

  private getEnvironment(templateDir: string): TwingEnvironment {
    if (!this.environments.has(templateDir)) {
      this.environments.set(templateDir, createMailTwingEnvironment(templateDir));
    }
    return this.environments.get(templateDir);
  }

  private async renderTemplate(
    template: string,
    templateDir: string,
    context: Record<string, any>,
  ): Promise<string> {
    const environment = this.getEnvironment(templateDir);
    const cacheKey = join(templateDir, template);
    if (!this.precompiledTemplates.has(cacheKey)) {
      this.precompiledTemplates.set(cacheKey, await environment.loadTemplate(template));
    }

    const rendered = await renderMailTemplate(
      environment,
      this.precompiledTemplates.get(cacheKey),
      context,
    );

    return inlineCSS(rendered, { url: `file://${templateDir}/` });
  }
}
