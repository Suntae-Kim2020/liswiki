'use client';

import { useParams, useRouter } from 'next/navigation';
import { useEffect, useRef, useState, useCallback } from 'react';
import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { Card, CardContent } from '@/components/ui/card';
import { useContent, useToggleFavorite } from '@/lib/hooks/useContents';
import { useAuthStore } from '@/store/authStore';
import { CommentList } from '@/components/features/CommentList';
import { TagSearchModal } from '@/components/content/TagSearchModal';
import { QRCodeButton } from '@/components/content/QRCodeButton';
import { PDFSaveButton } from '@/components/content/PDFSaveButton';
import { ShareButton } from '@/components/content/ShareButton';
import { TableOfContents, injectHeadingIds } from '@/components/wiki/TableOfContents';
import { Heart, Eye, Calendar, User, History, Pencil, List } from 'lucide-react';
import { format } from 'date-fns';
import { ko } from 'date-fns/locale';
import { processWikiLinks } from '@/lib/wikiLinks';

function IsolatedContent({
  html,
  styles,
  onShadowRoot,
}: {
  html: string;
  styles: string;
  onShadowRoot: (sr: ShadowRoot) => void;
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const onShadowRootRef = useRef(onShadowRoot);
  onShadowRootRef.current = onShadowRoot;

  useEffect(() => {
    if (containerRef.current && !containerRef.current.shadowRoot) {
      const shadow = containerRef.current.attachShadow({ mode: 'open' });
      onShadowRootRef.current(shadow);
      let transformedStyles = styles
        .replace(/:root\s*\{/g, ':host {')
        .replace(/\bbody\s*\{/g, '.content-body {');
      const baseStyles = `
        :host { display: block; font-family: inherit; line-height: 1.7; }
        .content-body { color: #1f2a37; background: #f5f7fb; }
      `;
      shadow.innerHTML = `
        <style>${baseStyles}</style>
        ${transformedStyles ? `<style>${transformedStyles}</style>` : ''}
        <div class="content-body">${injectHeadingIds(html)}</div>
      `;
    }
  }, [html, styles]);

  return <div ref={containerRef} className="shadow-content-wrapper" />;
}

export default function WikiDetailPage() {
  const params = useParams();
  const slug = params.slug as string;
  const router = useRouter();
  const { isAuthenticated, user } = useAuthStore();
  const contentRef = useRef<HTMLDivElement>(null);
  const pdfContentRef = useRef<HTMLDivElement>(null);
  const [tagModalOpen, setTagModalOpen] = useState(false);
  const [selectedTag, setSelectedTag] = useState('');
  const shadowRootRef = useRef<ShadowRoot | null>(null);
  const tocRef = useRef<HTMLDivElement>(null);
  const [, forceUpdate] = useState(0);
  const [showTocButton, setShowTocButton] = useState(false);

  const { data: content, isLoading } = useContent(slug);
  const toggleFavoriteMutation = useToggleFavorite();

  const getContentInfo = (html: string) => {
    const hasStyleTag = html.includes('<style');
    const hasFullDocument = html.includes('<!DOCTYPE html>') || html.includes('<html');

    if (hasStyleTag || hasFullDocument) {
      const parser = new DOMParser();
      const doc = parser.parseFromString(html, 'text/html');
      let inlineStyles = '';
      doc.querySelectorAll('style').forEach((style) => {
        inlineStyles += style.textContent || '';
      });
      const bodyContent = doc.body?.innerHTML || html;
      const cleanedContent = bodyContent.replace(/<style[^>]*>[\s\S]*?<\/style>/gi, '');
      return { content: cleanedContent, inlineStyles };
    }
    return { content: html, inlineStyles: '' };
  };

  useEffect(() => {
    const tocEl = tocRef.current;
    if (!tocEl) return;
    const observer = new IntersectionObserver(
      ([entry]) => setShowTocButton(!entry.isIntersecting),
      { threshold: 0 }
    );
    observer.observe(tocEl);
    return () => observer.disconnect();
  }, [content]);

  const scrollToToc = useCallback(() => {
    tocRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }, []);

  const handleShadowRoot = useCallback((sr: ShadowRoot) => {
    shadowRootRef.current = sr;
    forceUpdate((n) => n + 1);
  }, []);

  useEffect(() => {
    if (content && contentRef.current) {
      const scripts = contentRef.current.querySelectorAll('script');
      const addedScripts: HTMLScriptElement[] = [];
      scripts.forEach((script) => {
        try {
          const newScript = document.createElement('script');
          if (script.src) { newScript.src = script.src; } else { newScript.textContent = script.textContent; }
          newScript.async = false;
          document.body.appendChild(newScript);
          addedScripts.push(newScript);
        } catch (error) { /* ignore */ }
      });
      return () => { addedScripts.forEach((s) => s.parentNode?.removeChild(s)); };
    }
  }, [content]);

  const handleToggleFavorite = () => {
    if (!isAuthenticated) { alert('로그인이 필요합니다.'); return; }
    toggleFavoriteMutation.mutate(slug);
  };

  const handleTagClick = (tagName: string) => { setSelectedTag(tagName); setTagModalOpen(true); };

  if (isLoading) {
    return (
      <div className="container py-8">
        <Skeleton className="h-12 w-3/4 mb-4" />
        <Skeleton className="h-6 w-1/2 mb-8" />
        <Skeleton className="h-96 w-full" />
      </div>
    );
  }

  if (!content) {
    return (
      <div className="container py-8 text-center">
        <h1 className="text-2xl font-bold mb-4">페이지를 찾을 수 없습니다</h1>
        <Button onClick={() => router.push('/wiki')}>위키 목록으로</Button>
      </div>
    );
  }

  const processedHtml = injectHeadingIds(processWikiLinks(content.content_html || ''));
  const contentInfo = getContentInfo(processedHtml);
  const usesShadowDom = !!contentInfo.inlineStyles;

  return (
    <div className="container mx-auto py-8 px-4">
      <div ref={pdfContentRef} className="max-w-6xl mx-auto">
        <div className="mb-8">
          <div className="flex items-start justify-between gap-4 mb-4">
            <h1 className="text-4xl font-bold">{content.title}</h1>
            <div className="flex gap-2">
              {isAuthenticated && (
                <Button variant="outline" size="sm" asChild>
                  <Link href={`/wiki/${slug}/edit`}><Pencil className="h-4 w-4 mr-1" />편집</Link>
                </Button>
              )}
              <Button variant="outline" size="sm" asChild>
                <Link href={`/wiki/${slug}/history`}><History className="h-4 w-4 mr-1" />이력</Link>
              </Button>
              <ShareButton title={content.title} url={typeof window !== 'undefined' ? window.location.href : ''} />
              <QRCodeButton title={content.title} />
              <PDFSaveButton title={content.title} contentRef={pdfContentRef} />
              {isAuthenticated && (
                <Button variant={content.is_favorited ? 'default' : 'outline'} size="icon" onClick={handleToggleFavorite} disabled={toggleFavoriteMutation.isPending}>
                  <Heart className={content.is_favorited ? 'fill-current' : ''} />
                </Button>
              )}
            </div>
          </div>

          <p className="text-lg text-muted-foreground mb-4">{content.summary}</p>

          <div className="flex flex-wrap gap-2 mb-4">
            <Badge variant="outline">{content.category_name}</Badge>
            {content.tags.map((tag) => (
              <Badge key={tag.id} variant="secondary" className="cursor-pointer hover:bg-secondary/80" onClick={() => handleTagClick(tag.name)}>
                {tag.name}
              </Badge>
            ))}
          </div>

          <div className="flex flex-wrap gap-4 text-sm text-muted-foreground">
            <div className="flex items-center gap-1"><User className="h-4 w-4" /><span>{content.author_name}</span></div>
            {content.last_editor_name && (
              <div className="flex items-center gap-1"><Pencil className="h-3 w-3" /><span>최종 수정: {content.last_editor_name}</span></div>
            )}
            <div className="flex items-center gap-1"><Calendar className="h-4 w-4" /><span>{format(new Date(content.updated_at), 'yyyy년 MM월 dd일', { locale: ko })}</span></div>
            <div className="flex items-center gap-1"><Eye className="h-4 w-4" /><span>{content.view_count.toLocaleString()}회</span></div>
          </div>
        </div>

        {content.content_html && (
          <div ref={tocRef}>
            <TableOfContents
              contentHtml={content.content_html}
              shadowRoot={usesShadowDom ? shadowRootRef.current : undefined}
            />
          </div>
        )}

        <Card className="mt-6">
          <CardContent className="pt-6">
            {usesShadowDom ? (
              <div ref={contentRef}>
                <IsolatedContent html={contentInfo.content} styles={contentInfo.inlineStyles} onShadowRoot={handleShadowRoot} />
              </div>
            ) : (
              <div ref={contentRef} className="prose prose-slate max-w-none dark:prose-invert" dangerouslySetInnerHTML={{ __html: contentInfo.content }} />
            )}
          </CardContent>
        </Card>

        <div className="mt-8 p-4 bg-muted rounded-lg">
          <div className="flex items-center justify-between text-sm">
            <span className="text-muted-foreground">{content.version_count}개 버전</span>
            <span className="text-muted-foreground">최종 수정: {format(new Date(content.updated_at), 'yyyy.MM.dd HH:mm', { locale: ko })}</span>
          </div>
        </div>

        <div className="mt-8"><CommentList contentId={content.id} /></div>
      </div>

      <TagSearchModal open={tagModalOpen} onOpenChange={setTagModalOpen} tagName={selectedTag} />

      {showTocButton && (
        <Button
          variant="secondary"
          size="icon"
          className="fixed bottom-6 right-6 z-50 rounded-full shadow-lg h-11 w-11"
          onClick={scrollToToc}
          title="목차로 이동"
        >
          <List className="h-5 w-5" />
        </Button>
      )}
    </div>
  );
}
