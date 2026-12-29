import { Fragment, memo, useMemo, type ReactNode } from "react";
import { Check } from "lucide-react";
import {
  parseMarkdown,
  type BlockNode,
  type InlineNode,
} from "../lib/markdown";

function renderInline(nodes: InlineNode[], prefix: string): ReactNode[] {
  return nodes.map((node, idx) => {
    const key = prefix + "-" + idx;
    switch (node.type) {
      case "text":
        return <Fragment key={key}>{node.value}</Fragment>;
      case "break":
        return <br key={key} />;
      case "code":
        return (
          <code className="md-inline-code" key={key}>
            {node.value}
          </code>
        );
      case "bold":
        return <strong key={key}>{renderInline(node.children, key)}</strong>;
      case "italic":
        return <em key={key}>{renderInline(node.children, key)}</em>;
      case "strike":
        return (
          <del className="md-del" key={key}>
            {renderInline(node.children, key)}
          </del>
        );
      case "mark":
        return (
          <mark className="md-mark" key={key}>
            {renderInline(node.children, key)}
          </mark>
        );
      case "link":
        return (
          <a
            key={key}
            href={node.href}
            className="md-link"
            target="_blank"
            rel="noopener noreferrer nofollow"
          >
            {renderInline(node.children, key)}
          </a>
        );
    }
  });
}

function renderBlocks(blocks: BlockNode[], prefix: string): ReactNode[] {
  return blocks.map((block, idx) => {
    const key = prefix + "-" + idx;
    switch (block.type) {
      case "heading": {
        const content = renderInline(block.children, key);
        if (block.level === 1) return <h1 key={key}>{content}</h1>;
        if (block.level === 2) return <h2 key={key}>{content}</h2>;
        if (block.level === 3) return <h3 key={key}>{content}</h3>;
        if (block.level === 4) return <h4 key={key}>{content}</h4>;
        if (block.level === 5) return <h5 key={key}>{content}</h5>;
        return <h6 key={key}>{content}</h6>;
      }
      case "paragraph":
        return <p key={key}>{renderInline(block.children, key)}</p>;
      case "hr":
        return <hr className="md-hr" key={key} />;
      case "quote":
        return (
          <blockquote className="md-quote" key={key}>
            {renderBlocks(block.blocks, key)}
          </blockquote>
        );
      case "code":
        return (
          <div className="md-code-block" key={key}>
            {block.lang && <div className="md-code-lang">{block.lang}</div>}
            <pre className="md-pre">
              <code>{block.value}</code>
            </pre>
          </div>
        );
      case "list": {
        if (block.checklist) {
          return (
            <ul className="md-checklist" key={key}>
              {block.items.map((item, itemIdx) => (
                <li
                  key={key + "-" + itemIdx}
                  className={item.checked ? "md-task is-checked" : "md-task"}
                >
                  <span
                    className="md-checkbox"
                    aria-label={item.checked ? "Completed" : "Incomplete"}
                  >
                    {item.checked && <Check />}
                  </span>
                  <span className="md-task-text">
                    {renderInline(item.children, key + "-" + itemIdx)}
                  </span>
                </li>
              ))}
            </ul>
          );
        }
        if (block.ordered) {
          return (
            <ol
              className="md-ol"
              start={block.start !== 1 ? block.start : undefined}
              key={key}
            >
              {block.items.map((item, itemIdx) => (
                <li key={key + "-" + itemIdx}>
                  {renderInline(item.children, key + "-" + itemIdx)}
                </li>
              ))}
            </ol>
          );
        }
        return (
          <ul className="md-ul" key={key}>
            {block.items.map((item, itemIdx) => (
              <li key={key + "-" + itemIdx}>
                {renderInline(item.children, key + "-" + itemIdx)}
              </li>
            ))}
          </ul>
        );
      }
    }
  });
}

export const MarkdownView = memo(function MarkdownView({
  body,
  comfortable = false,
}: {
  body: string;
  comfortable?: boolean;
}) {
  const blocks = useMemo(() => parseMarkdown(body), [body]);
  if (!blocks.length) return null;

  return (
    <div
      className={comfortable ? "prose-body prose-comfortable" : "prose-body"}
    >
      {renderBlocks(blocks, "md")}
    </div>
  );
});
