import { Box } from '@mui/material';
import React from 'react';

interface TinyMceEditor {
  getContent: () => string;
  setContent: (content: string) => void;
  on: (events: string, callback: () => void) => void;
  remove: () => void;
}

interface TinyMce {
  init: (options: Record<string, unknown>) => Promise<TinyMceEditor[]>;
}

declare global {
  interface Window {
    tinymce?: TinyMce;
  }
}

/** Éditeur servi par camap-hx, le même que dans les autres formulaires : le HTML déjà enregistré reste compatible. */
const TINYMCE_URL = '/js/tinymce/tinymce.min.js';

let tinyMceLoading: Promise<TinyMce> | null = null;

const loadTinyMce = (): Promise<TinyMce> => {
  if (window.tinymce) return Promise.resolve(window.tinymce);
  if (!tinyMceLoading) {
    tinyMceLoading = new Promise((resolve, reject) => {
      const script = document.createElement('script');
      script.src = TINYMCE_URL;
      script.onload = () => (window.tinymce ? resolve(window.tinymce) : reject(new Error('TinyMCE is not available')));
      script.onerror = () => reject(new Error(`${TINYMCE_URL} could not be loaded`));
      document.head.appendChild(script);
    });
  }
  return tinyMceLoading;
};

/** Un ancien texte saisi sans éditeur garde ses retours à la ligne */
const toEditorContent = (value: string): string =>
  /<[a-z][^>]*>/i.test(value) ? value : value.replace(/\r?\n/g, '<br>');

interface Props {
  id: string;
  /** Lu par les lecteurs d'écran : le titre visible est affiché par le formulaire */
  label: string;
  value: string;
  onChange: (html: string) => void;
}

const HtmlEditor = ({ id, label, value, onChange }: Props) => {
  const textareaRef = React.useRef<HTMLTextAreaElement>(null);
  const editorRef = React.useRef<TinyMceEditor | null>(null);
  const onChangeRef = React.useRef(onChange);
  onChangeRef.current = onChange;
  /** Dernier contenu connu de l'éditeur : une autre valeur vient du formulaire, par exemple réinitialisé */
  const contentRef = React.useRef(value);

  const changeContent = (content: string) => {
    contentRef.current = content;
    onChangeRef.current(content);
  };

  React.useEffect(() => {
    if (value === contentRef.current) return;
    contentRef.current = value;
    if (editorRef.current) editorRef.current.setContent(toEditorContent(value));
    else if (textareaRef.current) textareaRef.current.value = value;
  }, [value]);

  React.useEffect(() => {
    let editor: TinyMceEditor | undefined;
    let isUnmounted = false;

    const init = async () => {
      const tinymce = await loadTinyMce();
      if (isUnmounted || !textareaRef.current) return;
      [editor] = await tinymce.init({
        target: textareaRef.current,
        plugins: 'autolink emoticons image code link lists',
        toolbar:
          'bold italic alignleft aligncenter emoticons image bullist numlist outdent indent forecolor link code',
        language: 'fr',
        menubar: false,
        statusbar: false,
        license_key: 'gpl',
        iframe_aria_text: label,
        // sinon TinyMCE réécrit les liens internes en liens relatifs à cette page
        convert_urls: false,
      });
      if (isUnmounted) {
        editor?.remove();
        return;
      }
      if (!editor) return;
      const loadedEditor = editor;
      editorRef.current = loadedEditor;
      const content = toEditorContent(contentRef.current);
      if (content !== contentRef.current) loadedEditor.setContent(content);
      loadedEditor.on('input change undo redo', () => changeContent(loadedEditor.getContent()));
    };

    // sans l'éditeur, le champ de texte reste utilisable
    init().catch((error) => console.error('HTML editor not available', error));

    return () => {
      isUnmounted = true;
      editorRef.current = null;
      editor?.remove();
    };
  }, []);

  return (
    <Box
      component="textarea"
      id={id}
      aria-label={label}
      ref={textareaRef}
      defaultValue={value}
      onChange={(event: React.ChangeEvent<HTMLTextAreaElement>) => changeContent(event.target.value)}
      sx={{ width: '100%', height: 250 }}
    />
  );
};

export default HtmlEditor;
