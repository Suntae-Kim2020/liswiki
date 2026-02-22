'use client';

import { useParams, useRouter } from 'next/navigation';
import { WikiEditor } from '@/components/wiki/WikiEditor';
import { useContent, useUpdateContent } from '@/lib/hooks/useContents';
import { useAuthStore } from '@/store/authStore';
import { Skeleton } from '@/components/ui/skeleton';
import { useEffect } from 'react';

export default function WikiEditPage() {
  const params = useParams();
  const slug = params.slug as string;
  const router = useRouter();
  const { isAuthenticated } = useAuthStore();
  const { data: content, isLoading } = useContent(slug);
  const updateMutation = useUpdateContent();

  useEffect(() => {
    if (!isAuthenticated) router.push('/login');
  }, [isAuthenticated, router]);

  const handleSubmit = (data: any) => {
    updateMutation.mutate(
      { slug, data },
      {
        onSuccess: () => router.push(`/wiki/${slug}`),
        onError: (error: any) => alert(error.response?.data?.detail || '수정에 실패했습니다.'),
      }
    );
  };

  if (!isAuthenticated) return null;

  if (isLoading) {
    return (
      <div className="container mx-auto py-8 px-4">
        <div className="max-w-4xl mx-auto space-y-4">
          <Skeleton className="h-10 w-48" />
          <Skeleton className="h-12 w-full" />
          <Skeleton className="h-96 w-full" />
        </div>
      </div>
    );
  }

  if (!content) {
    return (
      <div className="container mx-auto py-8 px-4 text-center">
        <h1 className="text-2xl font-bold">페이지를 찾을 수 없습니다</h1>
      </div>
    );
  }

  return (
    <div className="container mx-auto py-8 px-4">
      <div className="max-w-4xl mx-auto">
        <h1 className="text-3xl font-bold mb-8">페이지 편집: {content.title}</h1>
        <WikiEditor initialData={content} onSubmit={handleSubmit} isSubmitting={updateMutation.isPending} isEdit />
      </div>
    </div>
  );
}
