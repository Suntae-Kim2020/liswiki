'use client';

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import * as contentsApi from '@/lib/api/contents';

// 위키 페이지 목록 조회 훅
export function useContents(params?: {
  search?: string;
  category?: string;
  tag?: string;
  ordering?: string;
  page?: number;
}) {
  return useQuery({
    queryKey: ['contents', params],
    queryFn: () => contentsApi.getContents(params),
    staleTime: 1000 * 60 * 5,
  });
}

// 위키 페이지 상세 조회 훅
export function useContent(slug: string) {
  return useQuery({
    queryKey: ['content', slug],
    queryFn: () => contentsApi.getContent(slug),
    enabled: !!slug,
    staleTime: 0,
    gcTime: 0,
  });
}

// 카테고리 목록 조회 훅
export function useCategories() {
  return useQuery({
    queryKey: ['categories'],
    queryFn: contentsApi.getCategories,
    staleTime: 0,
  });
}

// 글쓰기 가능한 카테고리 목록 조회 훅
export function useWritableCategories() {
  return useQuery({
    queryKey: ['writableCategories'],
    queryFn: contentsApi.getWritableCategories,
    staleTime: 1000 * 60 * 5,
  });
}

// 위키 페이지 생성 훅
export function useCreateContent() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (data: Parameters<typeof contentsApi.createContent>[0]) =>
      contentsApi.createContent(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['contents'] });
    },
  });
}

// 위키 페이지 수정 훅
export function useUpdateContent() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ slug, data }: { slug: string; data: Parameters<typeof contentsApi.updateContent>[1] }) =>
      contentsApi.updateContent(slug, data),
    onSuccess: (_, { slug }) => {
      queryClient.invalidateQueries({ queryKey: ['content', slug] });
      queryClient.invalidateQueries({ queryKey: ['contents'] });
      queryClient.invalidateQueries({ queryKey: ['recentChanges'] });
    },
  });
}

// 버전 이력 조회 훅
export function useContentVersions(slug: string) {
  return useQuery({
    queryKey: ['contentVersions', slug],
    queryFn: () => contentsApi.getContentVersions(slug),
    enabled: !!slug,
  });
}

// 버전 diff 조회 훅
export function useContentDiff(slug: string, oldVersion: number, newVersion: number) {
  return useQuery({
    queryKey: ['contentDiff', slug, oldVersion, newVersion],
    queryFn: () => contentsApi.getContentDiff(slug, oldVersion, newVersion),
    enabled: !!slug && oldVersion > 0 && newVersion > 0,
  });
}

// 최근 변경 목록 훅
export function useRecentChanges(params?: {
  from_date?: string;
  to_date?: string;
  page?: number;
}) {
  return useQuery({
    queryKey: ['recentChanges', params],
    queryFn: () => contentsApi.getRecentChanges(params),
    staleTime: 1000 * 60 * 2,
  });
}

// 사용자 기여 내역 훅
export function useUserContributions(userId: number, params?: { page?: number }) {
  return useQuery({
    queryKey: ['userContributions', userId, params],
    queryFn: () => contentsApi.getUserContributions(userId, params),
    enabled: !!userId,
  });
}

// 즐겨찾기 토글 훅
export function useToggleFavorite() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (slug: string) => contentsApi.toggleFavorite(slug),
    onMutate: async (slug) => {
      await queryClient.cancelQueries({ queryKey: ['content', slug] });
      await queryClient.cancelQueries({ queryKey: ['contents'] });

      const previousContent = queryClient.getQueryData(['content', slug]);
      const previousContents = queryClient.getQueriesData({ queryKey: ['contents'] });

      queryClient.setQueryData(['content', slug], (old: any) => {
        if (!old) return old;
        return {
          ...old,
          is_favorited: !old.is_favorited,
          favorite_count: old.is_favorited
            ? (old.favorite_count || 1) - 1
            : (old.favorite_count || 0) + 1,
        };
      });

      queryClient.setQueriesData({ queryKey: ['contents'] }, (old: any) => {
        if (!old?.results) return old;
        return {
          ...old,
          results: old.results.map((content: any) =>
            content.slug === slug
              ? {
                  ...content,
                  is_favorited: !content.is_favorited,
                  favorite_count: content.is_favorited
                    ? (content.favorite_count || 1) - 1
                    : (content.favorite_count || 0) + 1,
                }
              : content
          ),
        };
      });

      return { previousContent, previousContents };
    },
    onError: (err, slug, context) => {
      if (context?.previousContent) {
        queryClient.setQueryData(['content', slug], context.previousContent);
      }
      if (context?.previousContents) {
        context.previousContents.forEach(([queryKey, data]) => {
          queryClient.setQueryData(queryKey, data);
        });
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['favorites'] });
    },
  });
}

// 즐겨찾기 목록 조회 훅
export function useFavorites() {
  return useQuery({
    queryKey: ['favorites'],
    queryFn: contentsApi.getFavorites,
    staleTime: 1000 * 60 * 5,
  });
}

// 같은 카테고리의 관련 콘텐츠 조회 훅
export function useRelatedContents(categoryId: number, currentSlug: string) {
  return useQuery({
    queryKey: ['relatedContents', categoryId, currentSlug],
    queryFn: () => contentsApi.getRelatedContents(categoryId, currentSlug),
    enabled: !!categoryId && !!currentSlug,
    staleTime: 1000 * 60 * 5,
  });
}
