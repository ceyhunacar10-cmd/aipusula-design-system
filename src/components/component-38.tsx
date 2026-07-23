<CodeBlock
  language="css"
  code={`@layer theme {
  :root {
    /* =========================================
       AIPUSULA DESIGN SYSTEM - COLOR & THEME SSOT
       ========================================= */

    /* 1. NEUTRAL PALETTE */
    --color-white: #ffffff;
    --color-black: #000000;
    --color-neutral-50: #f9fafb;
    --color-neutral-100: #f3f4f6;
    --color-neutral-200: #e5e7eb;
    --color-neutral-300: #d1d5db;
    --color-neutral-400: #9ca3af;
    --color-neutral-500: #6b7280;
    --color-neutral-600: #4b5563;
    --color-neutral-700: #374151;
    --color-neutral-800: #1f2937;
    --color-neutral-900: #111827;
    --color-neutral-950: #030712;

    /* 2. PRIMARY PALETTE */
    --color-primary-50: #eef2ff;
    --color-primary-100: #e0e7ff;
    --color-primary-200: #c7d2fe;
    --color-primary-300: #a5b4fc;
    --color-primary-400: #818cf8;
    --color-primary-500: #6366f1;
    --color-primary-600: #4f46e5;
    --color-primary-700: #4338ca;
    --color-primary-800: #3730a3;
    --color-primary-900: #312e81;
    --color-primary-950: #1e1b4b;

    /* Semantic Primary Alias */
    --color-primary: var(--color-primary-500);

    /* 3. SUCCESS PALETTE */
    --color-success-50: #f0fdf4;
    --color-success-100: #dcfce7;
    --color-success-200: #bbf7d0;
    --color-success-300: #86efac;
    --color-success-400: #4ade80;
    --color-success-500: #22c55e;
    --color-success-600: #16a34a;
    --color-success-700: #15803d;
    --color-success-800: #166534;
    --color-success-900: #14532d;
    --color-success-950: #052e16;

    /* 4. WARNING PALETTE */
    --color-warning-50: #fffbeb;
    --color-warning-100: #fef3c7;
    --color-warning-200: #fde68a;
    --color-warning-300: #fcd34d;
    --color-warning-400: #fbbf24;
    --color-warning-500: #f59e0b;
    --color-warning-600: #d97706;
    --color-warning-700: #b45309;
    --color-warning-800: #92400e;
    --color-warning-900: #78350f;
    --color-warning-950: #451a03;

    /* 5. ERROR PALETTE */
    --color-error-50: #fef2f2;
    --color-error-100: #fee2e2;
    --color-error-200: #fecaca;
    --color-error-300: #fca5a5;
    --color-error-400: #f87171;
    --color-error-500: #ef4444;
    --color-error-600: #dc2626;
    --color-error-700: #b91c1c;
    --color-error-800: #991b1b;
    --color-error-900: #7f1d1d;
    --color-error-950: #450a0a;

    /* 6. INFO PALETTE */
    --color-info-50: #eff6ff;
    --color-info-100: #dbeafe;
    --color-info-200: #bfdbfe;
    --color-info-300: #93c5fd;
    --color-info-400: #60a5fa;
    --color-info-500: #3b82f6;
    --color-info-600: #2563eb;
    --color-info-700: #1d4ed8;
    --color-info-800: #1e40af;
    --color-info-900: #1e3a8a;
    --color-info-950: #172554;

    /* 7. FOUNDATION SURFACE TOKENS */
    --color-surface-base: var(--color-white);
    --color-surface-raised: var(--color-white);
    --color-surface-secondary: var(--color-neutral-50);
    --color-surface-tertiary: var(--color-neutral-100);
    --color-surface-hover: var(--color-neutral-100);
    --color-surface-active: var(--color-neutral-200);
    --color-surface-floating: var(--color-white);
    --color-surface-overlay: var(--color-white);
    --color-surface-inverse: var(--color-neutral-900);

    /* 8. FOUNDATION BACKGROUND TOKENS */
    --color-background-app: var(--color-surface-base);
    --color-background-page: var(--color-surface-secondary);
  }

  /* 9. THEME MAPPING (Dark Mode) */
  .dark {
    /* Surface Overrides */
    --color-surface-base: var(--color-neutral-900);
    --color-surface-raised: var(--color-neutral-800);
    --color-surface-secondary: var(--color-neutral-950);
    --color-surface-tertiary: var(--color-neutral-800);
    
    --color-surface-hover: var(--color-neutral-800);
    --color-surface-active: var(--color-neutral-700);
    
    --color-surface-floating: var(--color-neutral-800);
    --color-surface-overlay: var(--color-neutral-800);
    --color-surface-inverse: var(--color-neutral-50);
  }
}`}
>
{`@layer theme {
  :root {
    /* =========================================
       AIPUSULA DESIGN SYSTEM - COLOR & THEME SSOT
       ========================================= */

    /* 1. NEUTRAL PALETTE */
    --color-white: #ffffff;
    --color-black: #000000;
    --color-neutral-50: #f9fafb;
    --color-neutral-100: #f3f4f6;
    --color-neutral-200: #e5e7eb;
    --color-neutral-300: #d1d5db;
    --color-neutral-400: #9ca3af;
    --color-neutral-500: #6b7280;
    --color-neutral-600: #4b5563;
    --color-neutral-700: #374151;
    --color-neutral-800: #1f2937;
    --color-neutral-900: #111827;
    --color-neutral-950: #030712;

    /* 2. PRIMARY PALETTE */
    --color-primary-50: #eef2ff;
    --color-primary-100: #e0e7ff;
    --color-primary-200: #c7d2fe;
    --color-primary-300: #a5b4fc;
    --color-primary-400: #818cf8;
    --color-primary-500: #6366f1;
    --color-primary-600: #4f46e5;
    --color-primary-700: #4338ca;
    --color-primary-800: #3730a3;
    --color-primary-900: #312e81;
    --color-primary-950: #1e1b4b;

    /* Semantic Primary Alias */
    --color-primary: var(--color-primary-500);

    /* 3. SUCCESS PALETTE */
    --color-success-50: #f0fdf4;
    --color-success-100: #dcfce7;
    --color-success-200: #bbf7d0;
    --color-success-300: #86efac;
    --color-success-400: #4ade80;
    --color-success-500: #22c55e;
    --color-success-600: #16a34a;
    --color-success-700: #15803d;
    --color-success-800: #166534;
    --color-success-900: #14532d;
    --color-success-950: #052e16;

    /* 4. WARNING PALETTE */
    --color-warning-50: #fffbeb;
    --color-warning-100: #fef3c7;
    --color-warning-200: #fde68a;
    --color-warning-300: #fcd34d;
    --color-warning-400: #fbbf24;
    --color-warning-500: #f59e0b;
    --color-warning-600: #d97706;
    --color-warning-700: #b45309;
    --color-warning-800: #92400e;
    --color-warning-900: #78350f;
    --color-warning-950: #451a03;

    /* 5. ERROR PALETTE */
    --color-error-50: #fef2f2;
    --color-error-100: #fee2e2;
    --color-error-200: #fecaca;
    --color-error-300: #fca5a5;
    --color-error-400: #f87171;
    --color-error-500: #ef4444;
    --color-error-600: #dc2626;
    --color-error-700: #b91c1c;
    --color-error-800: #991b1b;
    --color-error-900: #7f1d1d;
    --color-error-950: #450a0a;

    /* 6. INFO PALETTE */
    --color-info-50: #eff6ff;
    --color-info-100: #dbeafe;
    --color-info-200: #bfdbfe;
    --color-info-300: #93c5fd;
    --color-info-400: #60a5fa;
    --color-info-500: #3b82f6;
    --color-info-600: #2563eb;
    --color-info-700: #1d4ed8;
    --color-info-800: #1e40af;
    --color-info-900: #1e3a8a;
    --color-info-950: #172554;

    /* 7. FOUNDATION SURFACE TOKENS */
    --color-surface-base: var(--color-white);
    --color-surface-raised: var(--color-white);
    --color-surface-secondary: var(--color-neutral-50);
    --color-surface-tertiary: var(--color-neutral-100);
    --color-surface-hover: var(--color-neutral-100);
    --color-surface-active: var(--color-neutral-200);
    --color-surface-floating: var(--color-white);
    --color-surface-overlay: var(--color-white);
    --color-surface-inverse: var(--color-neutral-900);

    /* 8. FOUNDATION BACKGROUND TOKENS */
    --color-background-app: var(--color-surface-base);
    --color-background-page: var(--color-surface-secondary);
  }

  /* 9. THEME MAPPING (Dark Mode) */
  .dark {
    /* Surface Overrides */
    --color-surface-base: var(--color-neutral-900);
    --color-surface-raised: var(--color-neutral-800);
    --color-surface-secondary: var(--color-neutral-950);
    --color-surface-tertiary: var(--color-neutral-800);
    
    --color-surface-hover: var(--color-neutral-800);
    --color-surface-active: var(--color-neutral-700);
    
    --color-surface-floating: var(--color-neutral-800);
    --color-surface-overlay: var(--color-neutral-800);
    --color-surface-inverse: var(--color-neutral-50);
  }
}`}
</CodeBlock>
