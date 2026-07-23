<CodeBlock
  language="css"
  code={`@layer theme {
  :root {
    /* =========================================
       03-SEMANTIC-BORDER.CSS
       
       Theme-Agnostic: Bu katman tema veya 
       renk paleti detaylarını içermez. 
       Yalnızca Foundation Border Alias'larını 
       tüketir.
       ========================================= */

    /* Default Interaction Borders */
    --border-primary:   var(--color-border-primary);
    --border-secondary: var(--color-border-secondary);
    
    /* Visual Hierarchy Borders */
    --border-subtle:    var(--color-border-subtle);
    --border-strong:    var(--color-border-strong);
    
    /* Semantic & State Borders */
    --border-brand:     var(--color-border-brand);
    --border-success:   var(--color-border-success);
    --border-warning:   var(--color-border-warning);
    --border-error:     var(--color-border-error);
    --border-info:      var(--color-border-info);
    
    /* Focus & Contrast Borders */
    --border-focus:     var(--color-border-focus);
    --border-inverse:   var(--color-border-inverse);
  }
}`}
>
{`@layer theme {
  :root {
    /* =========================================
       03-SEMANTIC-BORDER.CSS
       
       Theme-Agnostic: Bu katman tema veya 
       renk paleti detaylarını içermez. 
       Yalnızca Foundation Border Alias'larını 
       tüketir.
       ========================================= */

    /* Default Interaction Borders */
    --border-primary:   var(--color-border-primary);
    --border-secondary: var(--color-border-secondary);
    
    /* Visual Hierarchy Borders */
    --border-subtle:    var(--color-border-subtle);
    --border-strong:    var(--color-border-strong);
    
    /* Semantic & State Borders */
    --border-brand:     var(--color-border-brand);
    --border-success:   var(--color-border-success);
    --border-warning:   var(--color-border-warning);
    --border-error:     var(--color-border-error);
    --border-info:      var(--color-border-info);
    
    /* Focus & Contrast Borders */
    --border-focus:     var(--color-border-focus);
    --border-inverse:   var(--color-border-inverse);
  }
}`}
</CodeBlock>
