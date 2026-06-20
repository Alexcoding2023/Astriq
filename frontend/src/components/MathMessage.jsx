import ReactMarkdown from "react-markdown";
import remarkMath from "remark-math";
import rehypeKatex from "rehype-katex";
import "katex/dist/katex.min.css";
import DesmosGraph from "./DesmosGraph.jsx";

function CodeBlock({ className, children, ...props }) {
  const isDesmos = /language-desmos/.test(className || "");
  if (isDesmos) {
    const expressions = String(children).trim().split("\n").filter(Boolean);
    return <DesmosGraph expressions={expressions} />;
  }
  return (
    <code className={className} {...props}>
      {children}
    </code>
  );
}

export default function MathMessage({ content, invert = false }) {
  return (
    <div className={`prose prose-sm max-w-none prose-p:my-1 prose-headings:my-2 ${invert ? "prose-invert" : ""}`}>
      <ReactMarkdown
        remarkPlugins={[remarkMath]}
        rehypePlugins={[rehypeKatex]}
        components={{ code: CodeBlock }}
      >
        {content}
      </ReactMarkdown>
    </div>
  );
}
