'use client';

import { useState } from 'react';
import { useParams } from 'next/navigation';
import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { useUserContributions } from '@/lib/hooks/useContents';
import { format } from 'date-fns';
import { ko } from 'date-fns/locale';

export default function UserContributionsPage() {
  const params = useParams();
  const userId = parseInt(params.userId as string);
  const [page, setPage] = useState(1);

  const { data, isLoading } = useUserContributions(userId, { page });

  const userName = data?.results?.[0]?.created_by_name || `사용자 #${userId}`;

  return (
    <div className="container mx-auto py-8 px-4">
      <div className="max-w-4xl mx-auto">
        <h1 className="text-3xl font-bold mb-2">기여 내역</h1>
        <p className="text-muted-foreground mb-8">{userName}님의 편집 기여 목록</p>

        {isLoading ? (
          <div className="space-y-4">
            {Array.from({ length: 10 }).map((_, i) => <Skeleton key={i} className="h-12 w-full" />)}
          </div>
        ) : (
          <div className="space-y-2">
            {data?.results?.map((change) => (
              <div key={change.id} className="flex items-start gap-3 py-3 px-3 border-b">
                <span className="text-xs text-muted-foreground whitespace-nowrap mt-0.5">
                  {format(new Date(change.created_at), 'yyyy.MM.dd HH:mm', { locale: ko })}
                </span>
                <div className="flex-1 min-w-0">
                  <Link href={`/wiki/${change.content_slug}`} className="font-medium hover:underline">
                    {change.content_title}
                  </Link>
                  {change.change_summary && (
                    <p className="text-sm text-muted-foreground">{change.change_summary}</p>
                  )}
                  <p className="text-xs text-muted-foreground">
                    v{change.version_number} · {change.content_length.toLocaleString()} 바이트
                  </p>
                </div>
              </div>
            ))}
            {(!data?.results || data.results.length === 0) && (
              <p className="text-center text-muted-foreground py-12">기여 내역이 없습니다.</p>
            )}
          </div>
        )}

        {data && data.count > 20 && (
          <div className="flex justify-center gap-2 mt-8">
            <Button variant="outline" onClick={() => setPage(p => Math.max(1, p - 1))} disabled={!data.previous}>이전</Button>
            <span className="flex items-center px-4 text-sm text-muted-foreground">페이지 {page}</span>
            <Button variant="outline" onClick={() => setPage(p => p + 1)} disabled={!data.next}>다음</Button>
          </div>
        )}
      </div>
    </div>
  );
}
