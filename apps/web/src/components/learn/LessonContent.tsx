'use client';

interface LessonContentProps {
  title: string;
  description: string | null;
  content?: string;
}

export default function LessonContent({ title, description, content }: LessonContentProps) {
  return (
    <article className="text-white">
      <h1 className="text-2xl font-bold lg:text-3xl">{title}</h1>
      {description && (
        <p className="mt-3 text-base leading-relaxed text-surface-400">{description}</p>
      )}

      {content && (
        <div
          className="prose prose-invert prose-sm mt-8 max-w-none
            prose-headings:text-surface-100
            prose-p:text-surface-300
            prose-a:text-primary-400 prose-a:no-underline hover:prose-a:underline
            prose-strong:text-surface-200
            prose-code:rounded prose-code:bg-surface-700 prose-code:px-1.5 prose-code:py-0.5 prose-code:text-xs prose-code:text-primary-300
            prose-pre:bg-surface-800 prose-pre:border prose-pre:border-surface-700 prose-pre:rounded-xl
            prose-img:rounded-xl prose-img:mx-auto
            prose-blockquote:border-l-primary-500 prose-blockquote:text-surface-400
            prose-ul:text-surface-300 prose-ol:text-surface-300
            prose-li:marker:text-primary-500
            prose-hr:border-surface-700
            prose-table:text-surface-300
            prose-th:text-surface-200 prose-th:border-surface-600
            prose-td:border-surface-700"
          dangerouslySetInnerHTML={{ __html: content }}
        />
      )}

      {!content && !description && (
        <div className="mt-12 flex flex-col items-center justify-center text-center">
          <div className="rounded-2xl bg-surface-800 p-8">
            <p className="text-surface-400">No content available for this lesson.</p>
          </div>
        </div>
      )}
    </article>
  );
}
