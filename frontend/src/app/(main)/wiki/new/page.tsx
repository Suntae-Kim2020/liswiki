'use client';

import { useRouter } from 'next/navigation';
import { WikiEditor } from '@/components/wiki/WikiEditor';
import { useCreateContent } from '@/lib/hooks/useContents';
import { useAuthStore } from '@/store/authStore';
import { useEffect } from 'react';

export default function WikiNewPage() {
  const router = useRouter();
  const { isAuthenticated } = useAuthStore();
  const createMutation = useCreateContent();

  useEffect(() => {
    if (!isAuthenticated) {
      router.push('/login');
    }
  }, [isAuthenticated, router]);

  const handleSubmit = (data: any) => {
    createMutation.mutate(data, {
      onSuccess: (result) => {
        router.push(`/wiki/${result.slug}`);
      },
      onError: (error: any) => {
        alert(error.response?.data?.detail || '페이지 생성에 실패했습니다.');
      },
    });
  };

  if (!isAuthenticated) return null;

  return (
    <div className="container mx-auto py-8 px-4">
      <div className="max-w-4xl mx-auto">
        <h1 className="text-3xl font-bold mb-8">새 위키 페이지</h1>
        <WikiEditor onSubmit={handleSubmit} isSubmitting={createMutation.isPending} />
      </div>
    </div>
  );
}
