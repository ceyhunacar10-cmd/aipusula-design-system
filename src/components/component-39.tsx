<CodeBlock
  language="css"
  code={`@layer theme {
  :root {
    /* =========================================
       FOUNDATION TEXT ALIASES (Light Mode)
       ========================================= */
    --color-text-primary:   var(--color-neutral-900);
    --color-text-secondary: var(--color-neutral-600);
    --color-text-tertiary:  var(--color-neutral-500);
    --color-text-inverse:   var(--color-white);
    --color-text-brand:     var(--color-primary);
    
    --color-text-success:   var(--color-success-600);
    --color-text-warning:   var(--color-warning-600);
    --color-text-error:     var(--color-error-600);
    --color-text-info:      var(--color-info-600);
  }

  .dark {
    /* FOUNDATION TEXT ALIASES (Dark Mode Overrides) */
    --color-text-primary:   var(--color-neutral-50);
    --color-text-secondary: var(--color-neutral-400);
    --color-text-tertiary:  var(--color-neutral-500);
    --color-text-inverse:   var(--color-neutral-900);
    --color-text-brand:     var(--color-primary-400);
    
    --color-text-success:   var(--color-success-400);
    --color-text-warning:   var(--color-warning-400);
    --color-text-error:     var(--color-error-400);
    --color-text-info:      var(--color-info-400);
  }
}`}
>
{`@layer theme {
  :root {
    /* =========================================
       FOUNDATION TEXT ALIASES (Light Mode)
       ========================================= */
    --color-text-primary:   var(--color-neutral-900);
    --color-text-secondary: var(--color-neutral-600);
    --color-text-tertiary:  var(--color-neutral-500);
    --color-text-inverse:   var(--color-white);
    --color-text-brand:     var(--color-primary);
    
    --color-text-success:   var(--color-success-600);
    --color-text-warning:   var(--color-warning-600);
    --color-text-error:     var(--color-error-600);
    --color-text-info:      var(--color-info-600);
  }

  .dark {
    /* FOUNDATION TEXT ALIASES (Dark Mode Overrides) */
    --color-text-primary:   var(--color-neutral-50);
    --color-text-secondary: var(--color-neutral-400);
    --color-text-tertiary:  var(--color-neutral-500);
    --color-text-inverse:   var(--color-neutral-900);
    --color-text-brand:     var(--color-primary-400);
    
    --color-text-success:   var(--color-success-400);
    --color-text-warning:   var(--color-warning-400);
    --color-text-error:     var(--color-error-400);
    --color-text-info:      var(--color-info-400);
  }
}`}
</CodeBlock>
