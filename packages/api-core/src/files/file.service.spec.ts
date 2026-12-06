import { FilesService } from './file.service';

describe('FilesService.getFileIdFromSignedUrl', () => {
  const originalKey = process.env.CAMAP_KEY;

  beforeAll(() => {
    process.env.CAMAP_KEY = 'test-key';
    FilesService.CACHE = [];
  });

  afterAll(() => {
    process.env.CAMAP_KEY = originalKey;
    FilesService.CACHE = [];
  });

  it('returns the file id of a valid signed path', () => {
    const path = `/file/${FilesService.makeSign(42)}`;
    expect(FilesService.getFileIdFromSignedUrl(path)).toBe(42);
  });

  it('accepts an absolute URL with an extension and spaces around', () => {
    const url = ` https://camap.example.org/file/${FilesService.makeSign(42)}.png `;
    expect(FilesService.getFileIdFromSignedUrl(url)).toBe(42);
  });

  it('rejects a path with a wrong signature', () => {
    const otherSign = FilesService.makeSign(43).split('_')[1];
    expect(FilesService.getFileIdFromSignedUrl(`/file/42_${otherSign}`)).toBeNull();
  });

  it('rejects URLs which are not file URLs', () => {
    expect(FilesService.getFileIdFromSignedUrl('https://example.org/image.png')).toBeNull();
    expect(FilesService.getFileIdFromSignedUrl('/file/42')).toBeNull();
    expect(FilesService.getFileIdFromSignedUrl('')).toBeNull();
  });
});
