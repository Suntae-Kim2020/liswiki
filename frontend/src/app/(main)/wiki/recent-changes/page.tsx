'use client';

import { useState } from 'react';
import Link from 'next/link';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { Label } from '@/components/ui/label';
import { useRecentChanges } from '@/lib/hooks/useContents';
import { format } from 'date-fns';
import { ko } from 'date-fns/locale';

export default function RecentChangesPage() {
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [page, setPage] = useState(1);

  const { data, isLoading } = useRecentChanges({
    from_date: fromDate || undefined,
    to_date: toDate || undefined,
    page,
  });

  // Group changes by date
  const grouped: Record<string, typeof data extends { results: infer T } ? T : never> = {};
  if (data?.results) {
    for (const change of data.results) {
      const dateKey = format(new Date(change.created_at), 'yyyy년 MM월 dd일', { locale: ko });
      if (!grouped[dateKey]) grouped[dateKey] = [];
      (grouped[dateKey] as any[]).push(change);
    }
  }

  return (
    <div className="container mx-auto py-8 px-4">
      <div className="max-w-4xl mx-auto">
        <h1 className="text-3xl font-bold mb-8">최근 변경</h1>

        <div className="flex gap-4 mb-8 items-end">
          <div className="space-y-1">
            <Label htmlFor="fromDate">시작일</Label>
            <Input id="fromDate" type="date" value={fromDate} onChange={(e) => { setFromDate(e.target.value); setPage(1); }} />
          </div>
          <div className="space-y-1">
            <Label htmlFor="toDate">종료일</Label>
            <Input id="toDate" type="date" value={toDate} onChange={(e) => { setToDate(e.target.value); setPage(1); }} />
          </div>
          {(fromDate || toDate) && (
            <Button variant="outline" onClick={() => { setFromDate(''); setToDate(''); setPage(1); }}>초기화</Button>
          )}
        </div>

        {isLoading ? (
          <div className="space-y-4">
            {Array.from({ length: 10 }).map((_, i) => <Skeleton key={i} className="h-12 w-full" />)}
          </div>
        ) : (
          <div className="space-y-8">
            {Object.entries(grouped).map(([date, changes]) => (
              <div key={date}>
                <h2 className="text-lg font-semibold mb-3 border-b pb-2">{date}</h2>
                <div className="space-y-2">
                  {(changes as any[]).map((change: any) => (
                    <div key={change.id} className="flex items-start gap-3 py-2 px-3 rounded hover:bg-muted/50">
                      <span className="text-xs text-muted-foreground whitespace-nowrap mt-0.5">
                        {format(new Date(change.created_at), 'HH:mm')}
                      </span>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <Link href={`/wiki/${change.content_slug}`} className="font-medium hover:underline truncate">
                            {change.content_title}
                          </Link>
                          {change.category_name && (
                            <span className="text-xs text-muted-foreground">({change.category_name})</span>
                          )}
                        </div>
                        <div className="text-sm text-muted-foreground">
                          <Link href={`/wiki/contributions/${change.created_by}`} className="hover:underline">
                            {change.created_by_name}
                          </Link>
                          {change.change_summary && <span> · {change.change_summary}</span>}
                          <span className="text-xs ml-2">({change.content_length.toLocaleString()} 바이트)</span>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ))}
            {Object.keys(grouped).length === 0 && (
              <p className="text-center text-muted-foreground py-12">변경 내역이 없습니다.</p>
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
