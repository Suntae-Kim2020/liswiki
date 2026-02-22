import apiClient from './client';

export interface Content {
  id: number;
  title: string;
  slug: string;
  summary: string;
  content_html?: string;
  category: number;
  category_name: string;
  tags: Array<{ id: number; name: string; slug: string }>;
  author: number;
  author_name: string;
  last_edited_by: number | null;
  last_editor_name: string | null;
  status: 'DRAFT' | 'PUBLISHED';
  view_count: number;
  version_count?: number;
  meta_description?: string;
  meta_keywords?: string;
  created_at: string;
  updated_at: string;
  published_at?: string;
  is_favorited: boolean;
  favorite_count?: number;
}

export interface ContentVersion {
  id: number;
  content: number;
  version_number: number;
  title: string;
  summary?: string;
  content_html?: string;
  content_length: number;
  change_summary: string;
  created_by: number;
  created_by_name: string;
  created_at: string;
}

export interface ContentDiff {
  old_version: ContentVersion;
  new_version: ContentVersion;
  diff: string[];
  size_change: number;
}

export interface RecentChange {
  id: number;
  content: number;
  content_title: string;
  content_slug: string;
  category_name: string | null;
  version_number: number;
  title: string;
  change_summary: string;
  content_length: number;
  created_by: number;
  created_by_name: string;
  created_at: string;
}

export interface SubCategory {
  id: number;
  name: string;
  slug: string;
  description: string;
  order: number;
}

export interface Category {
  id: number;
  name: string;
  slug: string;
  description: string;
  order: number;
  parent: number | null;
  children: SubCategory[];
}

export interface PaginatedResponse<T> {
  results: T[];
  count: number;
  next: string | null;
  previous: string | null;
}

// 위키 페이지 목록 조회
export const getContents = async (params?: {
  search?: string;
  category?: string;
  tag?: string;
  ordering?: string;
  page?: number;
}): Promise<PaginatedResponse<Content>> => {
  const response = await apiClient.get<PaginatedResponse<Content>>('/contents/contents/', { params });
  return response.data;
};

// 위키 페이지 상세 조회
export const getContent = async (slug: string): Promise<Content> => {
  const response = await apiClient.get<Content>(`/contents/contents/${slug}/`);
  return response.data;
};

// 위키 페이지 생성
export const createContent = async (data: {
  title: string;
  slug?: string;
  summary: string;
  content_html: string;
  category: number;
  tags?: number[];
  status?: string;
  meta_description?: string;
  meta_keywords?: string;
}): Promise<Content> => {
  const response = await apiClient.post<Content>('/contents/contents/', data);
  return response.data;
};

// 위키 페이지 수정
export const updateContent = async (
  slug: string,
  data: {
    title?: string;
    summary?: string;
    content_html?: string;
    category?: number;
    tags?: number[];
    status?: string;
    change_summary: string;
    meta_description?: string;
    meta_keywords?: string;
  }
): Promise<Content> => {
  const response = await apiClient.patch<Content>(`/contents/contents/${slug}/`, data);
  return response.data;
};

// 버전 이력 조회
export const getContentVersions = async (slug: string): Promise<ContentVersion[]> => {
  const response = await apiClient.get<ContentVersion[]>(`/contents/contents/${slug}/versions/`);
  return response.data;
};

// 특정 버전 상세 조회
export const getContentVersion = async (slug: string, versionNumber: number): Promise<ContentVersion> => {
  const response = await apiClient.get<ContentVersion>(`/contents/contents/${slug}/versions/${versionNumber}/`);
  return response.data;
};

// 두 버전 간 diff 비교
export const getContentDiff = async (slug: string, oldVersion: number, newVersion: number): Promise<ContentDiff> => {
  const response = await apiClient.get<ContentDiff>(`/contents/contents/${slug}/diff/${oldVersion}/${newVersion}/`);
  return response.data;
};

// 최근 변경 목록
export const getRecentChanges = async (params?: {
  from_date?: string;
  to_date?: string;
  page?: number;
}): Promise<PaginatedResponse<RecentChange>> => {
  const response = await apiClient.get<PaginatedResponse<RecentChange>>('/contents/recent-changes/', { params });
  return response.data;
};

// 사용자 기여 내역
export const getUserContributions = async (
  userId: number,
  params?: { page?: number }
): Promise<PaginatedResponse<RecentChange>> => {
  const response = await apiClient.get<PaginatedResponse<RecentChange>>(`/contents/users/${userId}/contributions/`, { params });
  return response.data;
};

// 카테고리 목록 조회
export const getCategories = async (): Promise<Category[]> => {
  const response = await apiClient.get<Category[] | { results: Category[]; next: string | null }>('/contents/categories/');

  if (Array.isArray(response.data)) {
    return response.data;
  }

  let allCategories: Category[] = [];
  let nextUrl: string | null = '/contents/categories/';

  while (nextUrl) {
    const pageResponse: Awaited<ReturnType<typeof apiClient.get<{ results: Category[]; next: string | null }>>> = await apiClient.get<{ results: Category[]; next: string | null }>(nextUrl);
    allCategories = [...allCategories, ...pageResponse.data.results];
    nextUrl = pageResponse.data.next;
  }

  return allCategories;
};

// 글쓰기 가능한 카테고리 목록 조회
export const getWritableCategories = async (): Promise<Category[]> => {
  const response = await apiClient.get<Category[]>('/contents/categories/writable/');
  return response.data;
};

// 즐겨찾기 토글
export const toggleFavorite = async (slug: string): Promise<{ detail: string }> => {
  const response = await apiClient.post<{ detail: string }>(`/contents/contents/${slug}/favorite/`);
  return response.data;
};

// 즐겨찾기 목록 조회
export const getFavorites = async (): Promise<Content[]> => {
  const response = await apiClient.get<{ results: { id: number; content: Content; created_at: string }[] }>('/contents/favorites/');
  return response.data.results.map(fav => fav.content);
};

// 같은 카테고리의 다른 콘텐츠 조회
export const getRelatedContents = async (categoryId: number, currentSlug: string): Promise<Content[]> => {
  const response = await apiClient.get<{ results: Content[] }>('/contents/contents/', {
    params: {
      category: categoryId,
      page_size: 50,
    },
  });
  return response.data.results.filter(content => content.slug !== currentSlug);
};
