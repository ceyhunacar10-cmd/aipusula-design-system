<CodeBlock
  language="css"
  code={`@layer theme {
  :root {
    /* =========================================
       11. FOCUS RING TOKENS
       ========================================= */

    --focus-ring-width: 2px;
    --focus-ring-offset: 2px;
    --focus-ring-style: solid;
    --focus-ring-color: var(--color-interactive-primary);
    --focus-ring-radius: var(--radius-md);

    /* Semantic focus shadow referencing existing tokens to avoid magic numbers */
    --focus-ring-shadow: 0 0 0 var(--focus-ring-offset) var(--color-bg-surface),
                         0 0 0 calc(var(--focus-ring-offset) + var(--focus-ring-width)) var(--focus-ring-color);
  }
}`}
>
{`@layer theme {
  :root {
    /* =========================================
       11. FOCUS RING TOKENS
       ========================================= */

    --focus-ring-width: 2px;
    --focus-ring-offset: 2px;
    --focus-ring-style: solid;
    --focus-ring-color: var(--color-interactive-primary);
    --focus-ring-radius: var(--radius-md);

    /* Semantic focus shadow referencing existing tokens to avoid magic numbers */
    --focus-ring-shadow: 0 0 0 var(--focus-ring-offset) var(--color-bg-surface),
                         0 0 0 calc(var(--focus-ring-offset) + var(--focus-ring-width)) var(--focus-ring-color);
  }
}`}
</CodeBlock>
