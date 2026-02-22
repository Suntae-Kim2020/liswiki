'use client';

import { Suspense } from 'react';
import { useParams, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { DiffViewer } from '@/components/wiki/DiffViewer';
import { useContent, useContentDiff } from '@/lib/hooks/useContents';

function DiffContent() {
  const params = useParams();
  const searchParams = useSearchParams();
  const slug = params.slug as string;
  const oldVersion = parseInt(searchParams.get('old') || '0');
  const newVersion = parseInt(searchParams.get('new') || '0');

  const { data: content } = useContent(slug);
  const { data: diff, isLoading } = useContentDiff(slug, oldVersion, newVersion);

  return (
    <div className="container mx-auto py-8 px-4">
      <div className="max-w-4xl mx-auto">
        <div className="flex items-center justify-between mb-8">
          <div>
            <h1 className="text-3xl font-bold">버전 비교</h1>
            {content && <p className="text-muted-foreground mt-1">{content.title}</p>}
            <p className="text-sm text-muted-foreground">v{oldVersion} ↔ v{newVersion}</p>
          </div>
          <div className="flex gap-2">
            <Button variant="outline" asChild>
              <Link href={`/wiki/${slug}/history`}>이력으로</Link>
            </Button>
            <Button variant="outline" asChild>
              <Link href={`/wiki/${slug}`}>페이지로</Link>
            </Button>
          </div>
        </div>

        {isLoading ? (
          <div className="space-y-4">
            <Skeleton className="h-8 w-64" />
            <Skeleton className="h-96 w-full" />
          </div>
        ) : diff ? (
          <DiffViewer diff={diff} />
        ) : (
          <p className="text-muted-foreground">비교 데이터를 불러올 수 없습니다.</p>
        )}
      </div>
    </div>
  );
}

export default function WikiDiffPage() {
  return (
    <Suspense fallback={<div className="container mx-auto py-8 px-4"><Skeleton className="h-96 w-full" /></div>}>
      <DiffContent />
    </Suspense>
  );
}
