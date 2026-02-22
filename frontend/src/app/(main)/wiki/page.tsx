'use client';

import { useState, useEffect, Suspense } from 'react';
import { useSearchParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import { ContentCard } from '@/components/features/ContentCard';
import { useContents, useCategories, useToggleFavorite } from '@/lib/hooks/useContents';
import { useAuthStore } from '@/store/authStore';
import { Search, Plus } from 'lucide-react';

function WikiListContent() {
  const { isAuthenticated } = useAuthStore();
  const searchParams = useSearchParams();
  const router = useRouter();
  const categoryParam = searchParams.get('category');

  const [search, setSearch] = useState('');
  const [category, setCategory] = useState<string>(categoryParam || 'all');
  const [ordering, setOrdering] = useState('-updated_at');
  const [page, setPage] = useState(1);

  useEffect(() => {
    setCategory(categoryParam || 'all');
    setPage(1);
  }, [categoryParam]);

  useEffect(() => {
    setPage(1);
  }, [search, category, ordering]);

  const { data: contentsData, isLoading } = useContents({
    search,
    category: category === 'all' ? '' : category,
    ordering,
    page,
  });
  const { data: categories } = useCategories();
  const toggleFavoriteMutation = useToggleFavorite();

  const sortedCategories = Array.isArray(categories)
    ? categories.sort((a, b) => a.order - b.order)
    : [];

  const handleToggleFavorite = (slug: string) => {
    if (!isAuthenticated) {
      alert('로그인이 필요합니다.');
      return;
    }
    toggleFavoriteMutation.mutate(slug);
  };

  return (
    <div className="container mx-auto py-8 px-4">
      <div className="flex flex-col gap-8">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-bold">위키 페이지</h1>
            <p className="text-muted-foreground mt-1">도서관정보학 위키 페이지를 검색하고 탐색하세요.</p>
          </div>
          {isAuthenticated && (
            <Button asChild>
              <Link href="/wiki/new"><Plus className="h-4 w-4 mr-2" />새 페이지</Link>
            </Button>
          )}
        </div>

        <div className="flex flex-col gap-4">
          <form onSubmit={(e) => e.preventDefault()} className="flex gap-2">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                type="search"
                placeholder="위키 페이지 검색..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="pl-10"
              />
            </div>
          </form>

          <div className="flex flex-wrap gap-2">
            <Select value={category} onValueChange={setCategory}>
              <SelectTrigger className="w-[180px]">
                <SelectValue placeholder="카테고리" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">전체</SelectItem>
                {sortedCategories.map((cat) => (
                  <SelectItem key={cat.id} value={cat.slug}>{cat.name}</SelectItem>
                ))}
              </SelectContent>
            </Select>

            <Select value={ordering} onValueChange={setOrdering}>
              <SelectTrigger className="w-[180px]">
                <SelectValue placeholder="정렬" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="-updated_at">최근 수정</SelectItem>
                <SelectItem value="-created_at">최신 등록</SelectItem>
                <SelectItem value="-view_count">조회수</SelectItem>
                <SelectItem value="title">제목순</SelectItem>
              </SelectContent>
            </Select>

            {(category !== 'all' || search) && (
              <Button variant="outline" onClick={() => { setCategory('all'); setSearch(''); }}>
                필터 초기화
              </Button>
            )}
          </div>
        </div>

        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {isLoading ? (
            Array.from({ length: 6 }).map((_, i) => (
              <div key={i} className="space-y-3">
                <Skeleton className="h-48 w-full" />
                <Skeleton className="h-4 w-3/4" />
                <Skeleton className="h-4 w-1/2" />
              </div>
            ))
          ) : contentsData?.results && contentsData.results.length > 0 ? (
            contentsData.results.map((content) => (
              <ContentCard
                key={content.id}
                content={content}
                onToggleFavorite={handleToggleFavorite}
                isAuthenticated={isAuthenticated}
              />
            ))
          ) : (
            <div className="col-span-full text-center py-12">
              <p className="text-muted-foreground">검색 결과가 없습니다.</p>
            </div>
          )}
        </div>

        {contentsData && contentsData.count > 20 && (
          <div className="flex justify-center gap-2">
            <Button variant="outline" onClick={() => setPage(p => Math.max(1, p - 1))} disabled={!contentsData.previous}>이전</Button>
            <span className="flex items-center px-4 text-sm text-muted-foreground">페이지 {page}</span>
            <Button variant="outline" onClick={() => setPage(p => p + 1)} disabled={!contentsData.next}>다음</Button>
          </div>
        )}
      </div>
    </div>
  );
}

export default function WikiListPage() {
  return (
    <Suspense fallback={
      <div className="container mx-auto py-8 px-4">
        <Skeleton className="h-10 w-48 mb-4" />
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="space-y-3"><Skeleton className="h-48 w-full" /><Skeleton className="h-4 w-3/4" /></div>
          ))}
        </div>
      </div>
    }>
      <WikiListContent />
    </Suspense>
  );
}
