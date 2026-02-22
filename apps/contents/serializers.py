from rest_framework import serializers
from .models import Category, Tag, Content, ContentVersion, Favorite


class SubCategorySerializer(serializers.ModelSerializer):
    """하위 카테고리 Serializer"""

    class Meta:
        model = Category
        fields = ['id', 'name', 'slug', 'description', 'order']


class CategorySerializer(serializers.ModelSerializer):
    """카테고리 Serializer"""

    children = serializers.SerializerMethodField()

    class Meta:
        model = Category
        fields = ['id', 'name', 'slug', 'description', 'order', 'parent', 'children']

    def get_children(self, obj):
        active_children = obj.children.filter(is_active=True).order_by('order', 'name')
        return SubCategorySerializer(active_children, many=True).data


class CategoryCreateSerializer(serializers.ModelSerializer):
    """카테고리 생성 Serializer"""

    class Meta:
        model = Category
        fields = ['id', 'name', 'slug', 'description', 'parent', 'order']
        extra_kwargs = {
            'slug': {'required': False},
        }

    def create(self, validated_data):
        if not validated_data.get('slug'):
            from django.utils.text import slugify
            validated_data['slug'] = slugify(validated_data['name'], allow_unicode=True)
        return super().create(validated_data)


class TagSerializer(serializers.ModelSerializer):
    """태그 Serializer"""

    class Meta:
        model = Tag
        fields = ['id', 'name', 'slug']


class TagCreateSerializer(serializers.ModelSerializer):
    """태그 생성 Serializer"""

    class Meta:
        model = Tag
        fields = ['id', 'name', 'slug']
        extra_kwargs = {
            'slug': {'required': False}
        }

    def create(self, validated_data):
        if not validated_data.get('slug'):
            from django.utils.text import slugify
            validated_data['slug'] = slugify(validated_data['name'], allow_unicode=True)
        return super().create(validated_data)


class ContentListSerializer(serializers.ModelSerializer):
    """위키 페이지 목록용 Serializer"""

    category_name = serializers.CharField(source='category.name', read_only=True)
    author_name = serializers.SerializerMethodField()
    last_editor_name = serializers.SerializerMethodField()
    tags = TagSerializer(many=True, read_only=True)
    is_favorited = serializers.SerializerMethodField()

    class Meta:
        model = Content
        fields = [
            'id', 'title', 'slug', 'summary',
            'category', 'category_name', 'tags',
            'author', 'author_name',
            'last_edited_by', 'last_editor_name',
            'status', 'view_count',
            'created_at', 'updated_at', 'is_favorited'
        ]

    def get_author_name(self, obj):
        name = f'{obj.author.last_name}{obj.author.first_name}'.strip()
        return name or obj.author.username

    def get_last_editor_name(self, obj):
        if obj.last_edited_by:
            name = f'{obj.last_edited_by.last_name}{obj.last_edited_by.first_name}'.strip()
            return name or obj.last_edited_by.username
        return None

    def get_is_favorited(self, obj):
        request = self.context.get('request')
        if request and request.user.is_authenticated:
            return Favorite.objects.filter(user=request.user, content=obj).exists()
        return False


class ContentDetailSerializer(serializers.ModelSerializer):
    """위키 페이지 상세용 Serializer"""

    category_name = serializers.CharField(source='category.name', read_only=True)
    author_name = serializers.SerializerMethodField()
    last_editor_name = serializers.SerializerMethodField()
    tags = TagSerializer(many=True, read_only=True)
    is_favorited = serializers.SerializerMethodField()
    favorite_count = serializers.SerializerMethodField()
    version_count = serializers.SerializerMethodField()

    class Meta:
        model = Content
        fields = [
            'id', 'title', 'slug', 'summary', 'content_html',
            'category', 'category_name', 'tags',
            'author', 'author_name',
            'last_edited_by', 'last_editor_name',
            'status', 'view_count',
            'meta_description', 'meta_keywords',
            'created_at', 'updated_at', 'published_at',
            'is_favorited', 'favorite_count', 'version_count'
        ]

    def get_author_name(self, obj):
        name = f'{obj.author.last_name}{obj.author.first_name}'.strip()
        return name or obj.author.username

    def get_last_editor_name(self, obj):
        if obj.last_edited_by:
            name = f'{obj.last_edited_by.last_name}{obj.last_edited_by.first_name}'.strip()
            return name or obj.last_edited_by.username
        return None

    def get_is_favorited(self, obj):
        request = self.context.get('request')
        if request and request.user.is_authenticated:
            return Favorite.objects.filter(user=request.user, content=obj).exists()
        return False

    def get_favorite_count(self, obj):
        return obj.favorited_by.count()

    def get_version_count(self, obj):
        return obj.versions.count()


class ContentCreateUpdateSerializer(serializers.ModelSerializer):
    """위키 페이지 생성/수정용 Serializer"""

    slug = serializers.SlugField(
        max_length=200,
        required=False,
        allow_unicode=True,
    )

    change_summary = serializers.CharField(
        max_length=500,
        required=False,
        allow_blank=True,
        write_only=True,
        default=''
    )

    class Meta:
        model = Content
        fields = [
            'title', 'slug', 'summary', 'content_html',
            'category', 'tags', 'status',
            'meta_description', 'meta_keywords',
            'change_summary'
        ]

    def create(self, validated_data):
        validated_data.pop('change_summary', '')
        tags = validated_data.pop('tags', [])
        content = Content.objects.create(**validated_data)
        content.tags.set(tags)
        return content


class ContentVersionSerializer(serializers.ModelSerializer):
    """위키 버전 목록 Serializer"""

    created_by_name = serializers.SerializerMethodField()

    class Meta:
        model = ContentVersion
        fields = [
            'id', 'content', 'version_number',
            'title', 'change_summary', 'content_length',
            'created_by', 'created_by_name', 'created_at'
        ]
        read_only_fields = ['created_at', 'created_by']

    def get_created_by_name(self, obj):
        name = f'{obj.created_by.last_name}{obj.created_by.first_name}'.strip()
        return name or obj.created_by.username


class ContentVersionDetailSerializer(serializers.ModelSerializer):
    """위키 버전 상세 Serializer (HTML 포함)"""

    created_by_name = serializers.SerializerMethodField()

    class Meta:
        model = ContentVersion
        fields = [
            'id', 'content', 'version_number',
            'title', 'summary', 'content_html', 'content_length',
            'change_summary',
            'created_by', 'created_by_name', 'created_at'
        ]
        read_only_fields = ['created_at', 'created_by']

    def get_created_by_name(self, obj):
        name = f'{obj.created_by.last_name}{obj.created_by.first_name}'.strip()
        return name or obj.created_by.username


class RecentChangeSerializer(serializers.ModelSerializer):
    """최근 변경 Serializer"""

    content_title = serializers.CharField(source='content.title', read_only=True)
    content_slug = serializers.CharField(source='content.slug', read_only=True)
    category_name = serializers.SerializerMethodField()
    created_by_name = serializers.SerializerMethodField()

    class Meta:
        model = ContentVersion
        fields = [
            'id', 'content', 'content_title', 'content_slug',
            'category_name', 'version_number',
            'title', 'change_summary', 'content_length',
            'created_by', 'created_by_name', 'created_at'
        ]

    def get_category_name(self, obj):
        return obj.content.category.name if obj.content.category else None

    def get_created_by_name(self, obj):
        name = f'{obj.created_by.last_name}{obj.created_by.first_name}'.strip()
        return name or obj.created_by.username


class FavoriteContentSerializer(serializers.ModelSerializer):
    """즐겨찾기용 콘텐츠 Serializer"""

    category_name = serializers.CharField(source='category.name', read_only=True)
    author_name = serializers.SerializerMethodField()
    tags = TagSerializer(many=True, read_only=True)
    is_favorited = serializers.SerializerMethodField()

    class Meta:
        model = Content
        fields = [
            'id', 'title', 'slug', 'summary',
            'category', 'category_name', 'tags',
            'author', 'author_name', 'status',
            'view_count',
            'created_at', 'updated_at', 'is_favorited'
        ]

    def get_author_name(self, obj):
        name = f'{obj.author.last_name}{obj.author.first_name}'.strip()
        return name or obj.author.username

    def get_is_favorited(self, obj):
        return True


class FavoriteSerializer(serializers.ModelSerializer):
    """즐겨찾기 Serializer"""

    content = FavoriteContentSerializer(read_only=True)

    class Meta:
        model = Favorite
        fields = ['id', 'content', 'created_at']
        read_only_fields = ['created_at']
