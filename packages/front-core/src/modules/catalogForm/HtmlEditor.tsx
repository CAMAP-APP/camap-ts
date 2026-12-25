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

interface Props {
  id: string;
  /** Lu par les lecteurs d'écran : le titre visible est affiché par le formulaire */
  label: string;
  /** Contenu de départ : les modifications sont ensuite transmises par onChange */
  initialValue: string;
  onChange: (html: string) => void;
}

const HtmlEditor = ({ id, label, initialValue, onChange }: Props) => {
  const textareaRef = React.useRef<HTMLTextAreaElement>(null);
  const onChangeRef = React.useRef(onChange);
  onChangeRef.current = onChange;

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
      editor?.on('input change undo redo', () => {
        if (editor) onChangeRef.current(editor.getContent());
      });
    };

    // sans l'éditeur, le champ de texte reste utilisable
    init().catch((error) => console.error('HTML editor not available', error));

    return () => {
      isUnmounted = true;
      editor?.remove();
    };
  }, []);

  return (
    <Box
      component="textarea"
      id={id}
      aria-label={label}
      ref={textareaRef}
      defaultValue={initialValue}
      onChange={(event: React.ChangeEvent<HTMLTextAreaElement>) => onChange(event.target.value)}
      sx={{ width: '100%', height: 250 }}
    />
  );
};

export default HtmlEditor;
