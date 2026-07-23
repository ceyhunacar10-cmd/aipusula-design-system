import { CopyButton } from "./CopyButton";

interface CodeBlockProps {
  code: string;
  language?: string;
  children: React.ReactNode;
}

/**
 * CodeBlock
 * Production-ready syntax highlighting container with integrated copy functionality.
 */
export const CodeBlock = ({ code, language, children }: CodeBlockProps) => {
  return (
    <div className="group relative my-4 overflow-hidden rounded-lg border border-neutral-200 bg-neutral-50 dark:border-neutral-800 dark:bg-neutral-900">
      {/* Dil etiketi */}
      {language && (
        <div className="absolute left-4 top-3 text-[10px] font-bold uppercase tracking-wider text-neutral-500">
          {language}
        </div>
      )}

      {/* CopyButton: Wrapper olmadan, doğrudan konumlandırma ve visibility yönetimi */}
      <CopyButton 
        text={code} 
        className="opacity-80 transition-opacity duration-200 group-hover:opacity-100 group-focus-within:opacity-100" 
      />

      {/* Padding pt-12, butona temiz bir alan bırakır */}
      <pre className="overflow-x-auto p-4 pt-12 text-sm">
        {children}
      </pre>
    </div>
  );
};
