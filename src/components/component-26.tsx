import { describe, it, expect } from 'vitest';
import { PostCssTokenParser } from '../core/postcss-parser.js';

describe('PostCssTokenParser', () => {
  it('should parse primitive and alias tokens correctly', () => {
    const css = `
      :root {
        --color-blue-500: #3b82f6;
        --semantic-primary: var(--color-blue-500);
      }
    `;

    const parser = new PostCssTokenParser();
    const tokens = new Map();
    parser.parseCssContent(css, 'tokens.css', tokens, ['--brand-']);

    expect(tokens.size).toBe(2);
    
    const primitive = tokens.get('default:default:--color-blue-500');
    expect(primitive).toBeDefined();
    expect(primitive?.isAlias).toBe(false);
    expect(primitive?.layer).toBe('foundation');

    const semantic = tokens.get('default:default:--semantic-primary');
    expect(semantic).toBeDefined();
    expect(semantic?.isAlias).toBe(true);
    expect(semantic?.dependencies).toContain('--color-blue-500');
    expect(semantic?.layer).toBe('semantic');
  });

  it('should detect dark mode theme contexts correctly', () => {
    const css = `
      .dark {
        --surface-default: #0f172a;
      }
    `;

    const parser = new PostCssTokenParser();
    const tokens = new Map();
    parser.parseCssContent(css, 'tokens.css', tokens, []);

    const darkToken = tokens.get('dark:default:--surface-default');
    expect(darkToken).toBeDefined();
    expect(darkToken?.themeContext).toBe('dark');
  });
});
