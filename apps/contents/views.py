import difflib

from rest_framework import viewsets, status, serializers, mixins
from rest_framework.decorators import action
from rest_framework.response import Response
from rest_framework.permissions import IsAuthenticatedOrReadOnly, IsAuthenticated
from django.db.models import Q
from .models import Category, Tag, Content, ContentVersion, Favorite
from .serializers import (
    CategorySerializer,
    CategoryCreateSerializer,
    TagSerializer,
    TagCreateSerializer,
    ContentListSerializer,
    ContentDetailSerializer,
    ContentCreateUpdateSerializer,
    ContentVersionSerializer,
    ContentVersionDetailSerializer,
    RecentChangeSerializer,
    FavoriteSerializer
)


class CategoryViewSet(viewsets.ModelViewSet):
    """카테고리 ViewSet
    - 조회: 누구나
    - 생성: ADMIN은 어디든, WRITER는 배정된 카테고리 하위에만
    - 수정/삭제: ADMIN만
    """

    queryset = Category.objects.filter(is_active=True, parent__isnull=True).prefetch_related('children')
    permission_classes = [IsAuthenticatedOrReadOnly]
    pagination_class = None

    def get_serializer_class(self):
        if self.action in ['create']:
            return CategoryCreateSerializer
        return CategorySerializer

    def perform_create(self, serializer):
        user = self.request.user
        parent = serializer.validated_data.get('parent')

        if user.is_admin:
            serializer.save()
            return

        if user.is_writer:
            if not parent:
                raise serializers.ValidationError(
                    {"detail": "WRITER는 배정된 카테고리의 하위에만 생성할 수 있습니다."}
                )
            if not parent.assigned_writers.filter(id=user.id).exists():
                raise serializers.ValidationError(
                    {"detail": "해당 카테고리에 대한 권한이 없습니다."}
                )
            serializer.save()
            return

        raise serializers.ValidationError({"detail": "카테고리 생성 권한이 없습니다."})

    def perform_update(self, serializer):
        if not self.request.user.is_admin:
            raise serializers.ValidationError({"detail": "카테고리 수정은 관리자만 가능합니다."})
        serializer.save()

    def perform_destroy(self, instance):
        if not self.request.user.is_admin:
            raise serializers.ValidationError({"detail": "카테고리 삭제는 관리자만 가능합니다."})
        instance.is_active = False
        instance.save()

    @action(detail=False, methods=['get'], permission_classes=[IsAuthenticated])
    def writable(self, request):
        """현재 사용자가 글을 쓸 수 있는 카테고리 목록 (트리 구조)"""
        user = request.user
        if user.is_admin:
            # ADMIN: 전체 최상위 카테고리 (children은 serializer가 처리)
            cats = Category.objects.filter(is_active=True, parent__isnull=True)
        elif user.is_writer:
            # 배정된 카테고리 ID + 하위 카테고리 ID 수집
            assigned = Category.objects.filter(assigned_writers=user, is_active=True)
            writable_ids = set()
            for cat in assigned:
                writable_ids.add(cat.id)
                for desc in cat.get_descendants():
                    writable_ids.add(desc.id)

            # 최상위 카테고리 중 본인이 쓸 수 있는 것만
            # (배정된 카테고리가 하위인 경우 그 상위까지 포함)
            root_ids = set()
            for cat_id in writable_ids:
                cat = Category.objects.get(id=cat_id)
                root = cat
                while root.parent:
                    root = root.parent
                root_ids.add(root.id)
            cats = Category.objects.filter(id__in=root_ids, is_active=True)
        else:
            cats = Category.objects.none()

        # children 중 writable한 것만 포함하는 커스텀 응답
        if user.is_admin:
            serializer = CategorySerializer(cats.order_by('order', 'name'), many=True)
            return Response(serializer.data)

        # WRITER: writable children만 필터링
        writable_ids_set = writable_ids if user.is_writer else set()
        result = []
        for cat in cats.order_by('order', 'name'):
            cat_data = CategorySerializer(cat).data
            if cat.id in writable_ids_set:
                # 상위 카테고리 자체가 writable → children 전체 포함
                pass
            else:
                # 상위는 writable 아니지만 하위 중 일부만 writable
                cat_data['children'] = [
                    c for c in cat_data.get('children', [])
                    if c['id'] in writable_ids_set
                ]
            result.append(cat_data)
        return Response(result)


class TagViewSet(viewsets.ModelViewSet):
    """태그 ViewSet — 인증 사용자는 생성 가능"""

    queryset = Tag.objects.all()
    permission_classes = [IsAuthenticatedOrReadOnly]

    def get_serializer_class(self):
        if self.action in ['create', 'update', 'partial_update']:
            return TagCreateSerializer
        return TagSerializer

    def perform_create(self, serializer):
        if not self.request.user.is_authenticated:
            raise serializers.ValidationError({"detail": "로그인이 필요합니다."})
        serializer.save()

    def perform_destroy(self, instance):
        if not self.request.user.is_admin:
            raise serializers.ValidationError({"detail": "태그 삭제는 관리자만 가능합니다."})
        instance.delete()


class ContentViewSet(viewsets.ModelViewSet):
    """
    위키 페이지 ViewSet

    - list: 페이지 목록 조회 (비회원 가능)
    - retrieve: 페이지 상세 조회 (비회원 가능, 조회수 증가)
    - create: 페이지 생성 (인증 사용자)
    - update: 페이지 수정 (인증 사용자)
    - destroy: 페이지 삭제 (관리자만, Soft Delete)
    """

    permission_classes = [IsAuthenticatedOrReadOnly]
    lookup_field = 'slug'

    def get_queryset(self):
        queryset = Content.objects.filter(is_deleted=False)

        user = self.request.user
        if user.is_authenticated and user.is_admin:
            pass
        elif user.is_authenticated:
            queryset = queryset.filter(
                Q(status=Content.Status.PUBLISHED) | Q(author=user)
            )
        else:
            queryset = queryset.filter(status=Content.Status.PUBLISHED)

        # 검색 (본문 포함)
        search = self.request.query_params.get('search', None)
        if search:
            queryset = queryset.filter(
                Q(title__icontains=search) |
                Q(summary__icontains=search) |
                Q(content_html__icontains=search) |
                Q(tags__name__icontains=search)
            ).distinct()

        # 카테고리 필터 (하위 카테고리 포함)
        category = self.request.query_params.get('category', None)
        if category:
            try:
                cat = Category.objects.get(slug=category)
                cat_ids = [cat.id] + [d.id for d in cat.get_descendants()]
                queryset = queryset.filter(category_id__in=cat_ids)
            except Category.DoesNotExist:
                queryset = queryset.filter(category__slug=category)

        # 태그 필터
        tag = self.request.query_params.get('tag', None)
        if tag:
            queryset = queryset.filter(
                Q(tags__slug=tag) | Q(tags__name=tag)
            ).distinct()

        # 정렬
        ordering = self.request.query_params.get('ordering', '-updated_at')
        allowed_orderings = ['-updated_at', '-created_at', 'title', '-view_count']
        if ordering in allowed_orderings:
            queryset = queryset.order_by(ordering)

        return queryset.select_related('category', 'author', 'last_edited_by').prefetch_related('tags')

    def get_serializer_class(self):
        if self.action == 'list':
            return ContentListSerializer
        elif self.action in ['create', 'update', 'partial_update']:
            return ContentCreateUpdateSerializer
        return ContentDetailSerializer

    def retrieve(self, request, *args, **kwargs):
        """페이지 상세 조회 시 조회수 증가"""
        instance = self.get_object()
        instance.view_count += 1
        instance.save(update_fields=['view_count'])
        serializer = self.get_serializer(instance)
        return Response(serializer.data)

    def _check_category_permission(self, user, category):
        """카테고리별 권한 체크: ADMIN은 전체, WRITER는 배정된 카테고리만"""
        if not user.can_edit_wiki:
            raise serializers.ValidationError({"detail": "위키 편집 권한이 없습니다."})
        if user.is_admin:
            return
        # WRITER: 해당 카테고리 또는 상위 카테고리에 배정되어 있는지 확인
        cat = category
        while cat:
            if cat.assigned_writers.filter(id=user.id).exists():
                return
            cat = cat.parent
        raise serializers.ValidationError({"detail": "해당 카테고리에 대한 권한이 없습니다."})

    def perform_create(self, serializer):
        """위키 페이지 생성 + 초기 버전 자동 생성"""
        user = self.request.user
        category = serializer.validated_data.get('category')
        self._check_category_permission(user, category)

        from django.utils import timezone
        content = serializer.save(
            author=user,
            last_edited_by=user,
            published_at=timezone.now() if serializer.validated_data.get('status', 'PUBLISHED') == 'PUBLISHED' else None
        )

        # 초기 버전 생성
        ContentVersion.objects.create(
            content=content,
            title=content.title,
            summary=content.summary,
            content_html=content.content_html,
            change_summary='페이지 생성',
            created_by=user,
        )

    def perform_update(self, serializer):
        """위키 페이지 수정 + 버전 자동 생성"""
        user = self.request.user
        category = serializer.validated_data.get('category', self.get_object().category)
        self._check_category_permission(user, category)

        change_summary = serializer.validated_data.pop('change_summary', '')
        content = serializer.save(last_edited_by=user)

        # 버전 생성
        ContentVersion.objects.create(
            content=content,
            title=content.title,
            summary=content.summary,
            content_html=content.content_html,
            change_summary=change_summary,
            created_by=user,
        )

    def destroy(self, request, *args, **kwargs):
        """위키 페이지 삭제 (ADMIN/WRITER만, Soft Delete)"""
        instance = self.get_object()
        self._check_category_permission(request.user, instance.category)

        instance.is_deleted = True
        instance.save()

        return Response(status=status.HTTP_204_NO_CONTENT)

    @action(detail=True, methods=['post'], permission_classes=[IsAuthenticated])
    def favorite(self, request, slug=None):
        """즐겨찾기 등록/해제"""
        content = self.get_object()

        favorite, created = Favorite.objects.get_or_create(
            user=request.user,
            content=content
        )

        if not created:
            favorite.delete()
            return Response(
                {"detail": "즐겨찾기가 해제되었습니다."},
                status=status.HTTP_200_OK
            )

        return Response(
            {"detail": "즐겨찾기에 등록되었습니다."},
            status=status.HTTP_201_CREATED
        )

    @action(detail=True, methods=['get'])
    def versions(self, request, slug=None):
        """버전 이력 조회"""
        content = self.get_object()
        versions = content.versions.select_related('created_by').all()
        serializer = ContentVersionSerializer(versions, many=True)
        return Response(serializer.data)

    @action(detail=True, methods=['get'], url_path='versions/(?P<version_number>[0-9]+)')
    def version_detail(self, request, slug=None, version_number=None):
        """특정 버전 상세 조회"""
        content = self.get_object()
        try:
            version = content.versions.select_related('created_by').get(
                version_number=version_number
            )
        except ContentVersion.DoesNotExist:
            return Response(
                {"detail": "해당 버전을 찾을 수 없습니다."},
                status=status.HTTP_404_NOT_FOUND
            )
        serializer = ContentVersionDetailSerializer(version)
        return Response(serializer.data)

    @action(detail=True, methods=['get'], url_path='diff/(?P<old>[0-9]+)/(?P<new>[0-9]+)')
    def diff(self, request, slug=None, old=None, new=None):
        """두 버전 간 diff 비교"""
        content = self.get_object()
        try:
            old_version = content.versions.get(version_number=old)
            new_version = content.versions.get(version_number=new)
        except ContentVersion.DoesNotExist:
            return Response(
                {"detail": "해당 버전을 찾을 수 없습니다."},
                status=status.HTTP_404_NOT_FOUND
            )

        old_lines = old_version.content_html.splitlines(keepends=True)
        new_lines = new_version.content_html.splitlines(keepends=True)

        diff_result = list(difflib.unified_diff(
            old_lines, new_lines,
            fromfile=f'v{old_version.version_number}',
            tofile=f'v{new_version.version_number}',
            lineterm=''
        ))

        return Response({
            'old_version': ContentVersionSerializer(old_version).data,
            'new_version': ContentVersionSerializer(new_version).data,
            'diff': diff_result,
            'size_change': new_version.content_length - old_version.content_length,
        })


class RecentChangesViewSet(mixins.ListModelMixin, viewsets.GenericViewSet):
    """최근 변경 목록"""

    serializer_class = RecentChangeSerializer
    permission_classes = [IsAuthenticatedOrReadOnly]

    def get_queryset(self):
        queryset = ContentVersion.objects.select_related(
            'content__category', 'created_by'
        ).filter(content__is_deleted=False)

        # 날짜 필터
        from_date = self.request.query_params.get('from_date')
        to_date = self.request.query_params.get('to_date')
        if from_date:
            queryset = queryset.filter(created_at__date__gte=from_date)
        if to_date:
            queryset = queryset.filter(created_at__date__lte=to_date)

        return queryset.order_by('-created_at')


class UserContributionsViewSet(mixins.ListModelMixin, viewsets.GenericViewSet):
    """사용자 기여 내역"""

    serializer_class = RecentChangeSerializer
    permission_classes = [IsAuthenticatedOrReadOnly]

    def get_queryset(self):
        user_id = self.kwargs.get('user_id')
        return ContentVersion.objects.select_related(
            'content__category', 'created_by'
        ).filter(
            created_by_id=user_id,
            content__is_deleted=False
        ).order_by('-created_at')


class FavoriteViewSet(viewsets.ReadOnlyModelViewSet):
    """즐겨찾기 ViewSet"""

    serializer_class = FavoriteSerializer
    permission_classes = [IsAuthenticated]

    def get_queryset(self):
        return Favorite.objects.filter(
            user=self.request.user
        ).select_related(
            'content__category',
            'content__author'
        ).prefetch_related(
            'content__tags'
        )
