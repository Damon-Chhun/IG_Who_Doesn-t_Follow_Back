import { Fragment } from "react";

const TOKEN = /(\*\*[^*]+\*\*|\*[^*]+\*|`[^`]+`)/g;

interface GuideTextProps {
  text: string;
}

/**
 * The markdown-lite `steps.ts` uses to stay verbatim with §8.2 while still
 * marking up the on-screen label to tap. Supports `**bold**`, `*italic*`,
 * and `` `code` `` — nothing else, and no nesting.
 */
export function GuideText({ text }: GuideTextProps) {
  const parts = text.split(TOKEN).filter((part) => part !== "");
  return (
    <>
      {parts.map((part, i) => {
        if (part.startsWith("**") && part.endsWith("**")) {
          return <strong key={i}>{part.slice(2, -2)}</strong>;
        }
        if (part.startsWith("`") && part.endsWith("`")) {
          return <code key={i}>{part.slice(1, -1)}</code>;
        }
        if (part.startsWith("*") && part.endsWith("*")) {
          return <em key={i}>{part.slice(1, -1)}</em>;
        }
        return <Fragment key={i}>{part}</Fragment>;
      })}
    </>
  );
}
