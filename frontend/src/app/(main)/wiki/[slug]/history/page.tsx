'use client';

import { useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { useContent, useContentVersions } from '@/lib/hooks/useContents';
import { format } from 'date-fns';
import { ko } from 'date-fns/locale';

export default function WikiHistoryPage() {
  const params = useParams();
  const slug = params.slug as string;
  const router = useRouter();
  const { data: content } = useContent(slug);
  const { data: versions, isLoading } = useContentVersions(slug);
  const [oldVersion, setOldVersion] = useState<number | null>(null);
  const [newVersion, setNewVersion] = useState<number | null>(null);

  const handleCompare = () => {
    if (oldVersion && newVersion) {
      router.push(`/wiki/${slug}/diff?old=${oldVersion}&new=${newVersion}`);
    }
  };

  return (
    <div className="container mx-auto py-8 px-4">
      <div className="max-w-4xl mx-auto">
        <div className="flex items-center justify-between mb-8">
          <div>
            <h1 className="text-3xl font-bold">버전 이력</h1>
            {content && <p className="text-muted-foreground mt-1">{content.title}</p>}
          </div>
          <Button variant="outline" asChild>
            <Link href={`/wiki/${slug}`}>페이지로 돌아가기</Link>
          </Button>
        </div>

        {oldVersion && newVersion && (
          <div className="mb-6">
            <Button onClick={handleCompare}>
              선택한 버전 비교 (v{Math.min(oldVersion, newVersion)} ↔ v{Math.max(oldVersion, newVersion)})
            </Button>
          </div>
        )}

        {isLoading ? (
          <div className="space-y-4">
            {Array.from({ length: 5 }).map((_, i) => <Skeleton key={i} className="h-20 w-full" />)}
          </div>
        ) : (
          <div className="space-y-3">
            {versions?.map((version) => (
              <Card key={version.id} className="hover:shadow-md transition-shadow">
                <CardContent className="py-4">
                  <div className="flex items-center gap-4">
                    <div className="flex items-center gap-2">
                      <input
                        type="radio"
                        name="oldVersion"
                        checked={oldVersion === version.version_number}
                        onChange={() => setOldVersion(version.version_number)}
                        className="h-4 w-4"
                      />
                      <input
                        type="radio"
                        name="newVersion"
                        checked={newVersion === version.version_number}
                        onChange={() => setNewVersion(version.version_number)}
                        className="h-4 w-4"
                      />
                    </div>
                    <div className="flex-1">
                      <div className="flex items-center gap-2">
                        <span className="font-medium">v{version.version_number}</span>
                        <span className="text-sm text-muted-foreground">
                          {format(new Date(version.created_at), 'yyyy.MM.dd HH:mm', { locale: ko })}
                        </span>
                        <span className="text-sm text-muted-foreground">·</span>
                        <span className="text-sm">{version.created_by_name}</span>
                      </div>
                      {version.change_summary && (
                        <p className="text-sm text-muted-foreground mt-1">{version.change_summary}</p>
                      )}
                      <p className="text-xs text-muted-foreground mt-1">
                        {version.content_length.toLocaleString()} 바이트
                      </p>
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
