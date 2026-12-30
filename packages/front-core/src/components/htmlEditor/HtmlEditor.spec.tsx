import { cleanup, fireEvent, render, waitFor } from '@testing-library/react';
import React from 'react';
import HtmlEditor from './HtmlEditor';

describe('HtmlEditor', () => {
  let content: string;
  let type: ((html: string) => void) | undefined;
  const remove = jest.fn();
  const setContent = jest.fn((html: string) => {
    content = html;
  });
  const init = jest.fn(async (options: Record<string, unknown>) => {
    content = (options.target as HTMLTextAreaElement).value;
    return [
      {
        getContent: () => content,
        setContent,
        remove,
        on: (_: string, callback: () => void) => {
          type = (html) => {
            content = html;
            callback();
          };
        },
      },
    ];
  });

  beforeEach(() => {
    jest.clearAllMocks();
    type = undefined;
    window.tinymce = { init };
  });
  afterEach(() => {
    cleanup();
    delete window.tinymce;
  });

  const renderEditor = async (value: string) => {
    const onChange = jest.fn();
    const editor = (newValue: string) => (
      <HtmlEditor id="text" label="Description" value={newValue} onChange={onChange} />
    );
    const view = render(editor(value));
    await waitFor(() => expect(type).toBeDefined());
    await waitFor(() => expect(init).toHaveBeenCalled());
    return { onChange, view, setValue: (newValue: string) => view.rerender(editor(newValue)) };
  };

  it('sends what is typed, without writing it again in the editor', async () => {
    const { onChange, setValue } = await renderEditor('<p>Avant</p>');
    type?.('<p>Après</p>');
    expect(onChange).toHaveBeenCalledWith('<p>Après</p>');
    setValue('<p>Après</p>');
    expect(setContent).not.toHaveBeenCalled();
  });

  it('shows the value of a form that was reset', async () => {
    const { setValue } = await renderEditor('<p>Avant</p>');
    type?.('<p>Après</p>');
    setValue('<p>Après</p>');
    setValue('<p>Avant</p>');
    expect(content).toBe('<p>Avant</p>');
  });

  it('keeps the line breaks of an older plain text, without changing the form', async () => {
    const { onChange } = await renderEditor('Fruits\nLégumes');
    await waitFor(() => expect(content).toBe('Fruits<br>Légumes'));
    expect(onChange).not.toHaveBeenCalled();
  });

  it('is removed with the form', async () => {
    const { view } = await renderEditor('');
    view.unmount();
    expect(remove).toHaveBeenCalled();
  });

  it('is still a text field when the editor is not available', () => {
    delete window.tinymce;
    const onChange = jest.fn();
    const view = render(<HtmlEditor id="text" label="Description" value="Avant" onChange={onChange} />);
    fireEvent.change(view.getByLabelText('Description'), { target: { value: 'Après' } });
    expect(onChange).toHaveBeenCalledWith('Après');
  });
});
