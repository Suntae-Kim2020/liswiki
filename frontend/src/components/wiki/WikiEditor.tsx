'use client';

import { useState, useRef, useCallback, useEffect } from 'react';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { useWritableCategories } from '@/lib/hooks/useContents';
import type { Content, Category } from '@/lib/api/contents';

interface WikiEditorProps {
  initialData?: Partial<Content>;
  onSubmit: (data: {
    title: string;
    slug: string;
    summary: string;
    content_html: string;
    category: number;
    tags: number[];
    status: string;
    change_summary: string;
  }) => void;
  isSubmitting?: boolean;
  isEdit?: boolean;
}

export function WikiEditor({ initialData, onSubmit, isSubmitting, isEdit = false }: WikiEditorProps) {
  const [title, setTitle] = useState(initialData?.title || '');
  const [slug, setSlug] = useState(initialData?.slug || '');
  const [summary, setSummary] = useState(initialData?.summary || '');
  const [contentHtml, setContentHtml] = useState(initialData?.content_html || '');
  const [category, setCategory] = useState<string>(initialData?.category?.toString() || '');
  const [selectedTags, setSelectedTags] = useState<number[]>(initialData?.tags?.map(t => t.id) || []);
  const [status, setStatus] = useState(initialData?.status || 'PUBLISHED');
  const [changeSummary, setChangeSummary] = useState('');
  const [activeTab, setActiveTab] = useState('source');
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const { data: categories } = useWritableCategories();

  // Auto-generate slug from title
  useEffect(() => {
    if (!isEdit && title && !initialData?.slug) {
      const generated = title
        .toLowerCase()
        .replace(/[^\w\sㄱ-힣가-힣-]/g, '')
        .replace(/\s+/g, '-')
        .replace(/-+/g, '-')
        .trim();
      setSlug(generated);
    }
  }, [title, isEdit, initialData?.slug]);

  // Tab key support in textarea
  const handleKeyDown = useCallback((e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Tab') {
      e.preventDefault();
      const textarea = textareaRef.current;
      if (!textarea) return;
      const start = textarea.selectionStart;
      const end = textarea.selectionEnd;
      const value = textarea.value;
      const newValue = value.substring(0, start) + '  ' + value.substring(end);
      setContentHtml(newValue);
      requestAnimationFrame(() => {
        textarea.selectionStart = textarea.selectionEnd = start + 2;
      });
    }
  }, []);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !contentHtml.trim() || !category) return;
    if (isEdit && !changeSummary.trim()) {
      alert('편집 요약을 입력해주세요.');
      return;
    }
    onSubmit({
      title,
      slug,
      summary,
      content_html: contentHtml,
      category: parseInt(category),
      tags: selectedTags,
      status,
      change_summary: changeSummary,
    });
  };

  const flatCategories: { id: number; name: string }[] = [];
  const seenIds = new Set<number>();
  if (Array.isArray(categories)) {
    categories.forEach((cat: Category) => {
      if (!seenIds.has(cat.id)) {
        // 하위 카테고리가 있으면 상위는 선택 불가 라벨로만 표시하지 않고,
        // 하위가 없으면 상위 자체를 선택 가능하게
        if (!cat.children || cat.children.length === 0) {
          flatCategories.push({ id: cat.id, name: cat.name });
          seenIds.add(cat.id);
        } else {
          flatCategories.push({ id: cat.id, name: cat.name });
          seenIds.add(cat.id);
          cat.children.forEach(sub => {
            if (!seenIds.has(sub.id)) {
              flatCategories.push({ id: sub.id, name: `  ${cat.name} > ${sub.name}` });
              seenIds.add(sub.id);
            }
          });
        }
      }
    });
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      {/* Title */}
      <div className="space-y-2">
        <Label htmlFor="title">제목 *</Label>
        <Input
          id="title"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="위키 페이지 제목"
          required
        />
      </div>

      {/* Slug */}
      <div className="space-y-2">
        <Label htmlFor="slug">URL 슬러그</Label>
        <Input
          id="slug"
          value={slug}
          onChange={(e) => setSlug(e.target.value)}
          placeholder="url-slug"
          disabled={isEdit}
        />
      </div>

      {/* Summary */}
      <div className="space-y-2">
        <Label htmlFor="summary">요약 *</Label>
        <Textarea
          id="summary"
          value={summary}
          onChange={(e) => setSummary(e.target.value)}
          placeholder="페이지 요약 (최대 500자)"
          rows={3}
          maxLength={500}
          required
        />
      </div>

      {/* Category */}
      <div className="space-y-2">
        <Label>카테고리 *</Label>
        <Select value={category} onValueChange={setCategory}>
          <SelectTrigger>
            <SelectValue placeholder="카테고리 선택" />
          </SelectTrigger>
          <SelectContent>
            {flatCategories.map(cat => (
              <SelectItem key={cat.id} value={cat.id.toString()}>
                {cat.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {/* Status */}
      <div className="space-y-2">
        <Label>공개 상태</Label>
        <Select value={status} onValueChange={setStatus}>
          <SelectTrigger className="w-[180px]">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="PUBLISHED">공개</SelectItem>
            <SelectItem value="DRAFT">임시저장</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {/* Content HTML Editor with Preview */}
      <div className="space-y-2">
        <Label>콘텐츠 HTML *</Label>
        <Tabs value={activeTab} onValueChange={setActiveTab}>
          <TabsList>
            <TabsTrigger value="source">소스 편집</TabsTrigger>
            <TabsTrigger value="preview">미리보기</TabsTrigger>
          </TabsList>
          <TabsContent value="source">
            <textarea
              ref={textareaRef}
              value={contentHtml}
              onChange={(e) => setContentHtml(e.target.value)}
              onKeyDown={handleKeyDown}
              className="w-full min-h-[500px] p-4 font-mono text-sm border rounded-md bg-background resize-y focus:outline-none focus:ring-2 focus:ring-ring"
              placeholder="<h1>제목</h1>\n<p>내용을 HTML로 작성하세요.</p>"
              spellCheck={false}
            />
          </TabsContent>
          <TabsContent value="preview">
            <div
              className="min-h-[500px] p-4 border rounded-md prose prose-slate max-w-none dark:prose-invert overflow-auto"
              dangerouslySetInnerHTML={{ __html: contentHtml }}
            />
          </TabsContent>
        </Tabs>
      </div>

      {/* Change Summary (required when editing) */}
      {isEdit && (
        <div className="space-y-2">
          <Label htmlFor="changeSummary">편집 요약 *</Label>
          <Input
            id="changeSummary"
            value={changeSummary}
            onChange={(e) => setChangeSummary(e.target.value)}
            placeholder="이번 편집의 요약 (예: 오타 수정, 내용 추가 등)"
            required
          />
        </div>
      )}

      {/* Submit */}
      <div className="flex gap-4">
        <Button type="submit" disabled={isSubmitting}>
          {isSubmitting ? '저장 중...' : isEdit ? '수정 저장' : '페이지 생성'}
        </Button>
        <Button type="button" variant="outline" onClick={() => window.history.back()}>
          취소
        </Button>
      </div>
    </form>
  );
}
