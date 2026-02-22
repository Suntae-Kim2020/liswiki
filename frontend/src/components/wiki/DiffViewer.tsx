'use client';

import type { ContentDiff } from '@/lib/api/contents';

interface DiffViewerProps {
  diff: ContentDiff;
}

export function DiffViewer({ diff }: DiffViewerProps) {
  const sizeChange = diff.size_change;
  const sizeLabel = sizeChange > 0
    ? `+${sizeChange.toLocaleString()} 바이트`
    : `${sizeChange.toLocaleString()} 바이트`;

  return (
    <div className="space-y-4">
      {/* Size change indicator */}
      <div className="flex items-center gap-2 text-sm">
        <span className="text-muted-foreground">크기 변경:</span>
        <span className={sizeChange > 0 ? 'text-green-600 font-medium' : sizeChange < 0 ? 'text-red-600 font-medium' : 'text-muted-foreground'}>
          {sizeLabel}
        </span>
        <span className="text-muted-foreground">
          ({diff.old_version.content_length.toLocaleString()} → {diff.new_version.content_length.toLocaleString()} 바이트)
        </span>
      </div>

      {/* Diff output */}
      <div className="border rounded-md overflow-x-auto">
        <pre className="text-sm leading-relaxed">
          {diff.diff.map((line, index) => {
            let className = 'px-4 py-0.5 ';
            if (line.startsWith('+') && !line.startsWith('+++')) {
              className += 'bg-green-50 text-green-800 dark:bg-green-950 dark:text-green-300';
            } else if (line.startsWith('-') && !line.startsWith('---')) {
              className += 'bg-red-50 text-red-800 dark:bg-red-950 dark:text-red-300';
            } else if (line.startsWith('@@')) {
              className += 'bg-blue-50 text-blue-700 dark:bg-blue-950 dark:text-blue-300 font-medium';
            } else {
              className += 'text-muted-foreground';
            }
            return (
              <div key={index} className={className}>
                {line}
              </div>
            );
          })}
        </pre>
        {diff.diff.length === 0 && (
          <div className="p-8 text-center text-muted-foreground">
            변경 내용이 없습니다.
          </div>
        )}
      </div>
    </div>
  );
}
