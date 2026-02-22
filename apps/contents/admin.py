from django.contrib import admin
from django.utils.html import format_html
from django import forms
from .models import Category, Tag, Content, ContentVersion, Favorite


class ContentAdminForm(forms.ModelForm):
    content_html = forms.CharField(
        widget=forms.Textarea(attrs={'rows': 30, 'style': 'font-family: monospace; width: 100%;'}),
        label='콘텐츠 HTML'
    )

    class Meta:
        model = Content
        fields = '__all__'


@admin.register(Category)
class CategoryAdmin(admin.ModelAdmin):
    list_display = ['name', 'parent', 'order', 'is_active', 'created_at']
    list_filter = ['is_active', 'parent']
    search_fields = ['name', 'description']
    prepopulated_fields = {'slug': ('name',)}
    filter_horizontal = ['assigned_writers']
    ordering = ['order', 'name']


@admin.register(Tag)
class TagAdmin(admin.ModelAdmin):
    list_display = ['name', 'created_at']
    search_fields = ['name']
    prepopulated_fields = {'slug': ('name',)}


class ContentVersionInline(admin.TabularInline):
    model = ContentVersion
    extra = 0
    readonly_fields = ['version_number', 'title', 'change_summary', 'content_length', 'created_at', 'created_by']
    can_delete = False
    fields = ['version_number', 'title', 'change_summary', 'content_length', 'created_by', 'created_at']


@admin.register(Content)
class ContentAdmin(admin.ModelAdmin):
    form = ContentAdminForm
    list_display = ['title', 'category', 'author', 'last_edited_by', 'status_badge', 'view_count', 'updated_at']
    list_filter = ['status', 'category', 'created_at']
    search_fields = ['title', 'summary', 'author__username']
    prepopulated_fields = {'slug': ('title',)}
    filter_horizontal = ['tags']
    readonly_fields = ['view_count', 'created_at', 'updated_at', 'published_at', 'last_edited_by']
    inlines = [ContentVersionInline]
    actions = ['make_published', 'make_draft']

    fieldsets = (
        ('기본 정보', {
            'fields': ('title', 'slug', 'summary', 'content_html')
        }),
        ('분류', {
            'fields': ('category', 'tags')
        }),
        ('메타 정보', {
            'fields': ('author', 'last_edited_by', 'status')
        }),
        ('SEO', {
            'fields': ('meta_description', 'meta_keywords'),
            'classes': ('collapse',)
        }),
        ('통계', {
            'fields': ('view_count', 'created_at', 'updated_at', 'published_at'),
            'classes': ('collapse',)
        }),
    )

    def status_badge(self, obj):
        colors = {
            'DRAFT': '#ffc107',
            'PUBLISHED': '#28a745',
        }
        color = colors.get(obj.status, '#6c757d')
        return format_html(
            '<span style="background-color: {}; color: white; padding: 3px 10px; border-radius: 3px; font-weight: bold;">{}</span>',
            color,
            obj.get_status_display()
        )
    status_badge.short_description = '상태'

    def make_published(self, request, queryset):
        from django.utils import timezone
        updated = 0
        for content in queryset:
            if content.status != 'PUBLISHED':
                content.status = 'PUBLISHED'
                if not content.published_at:
                    content.published_at = timezone.now()
                content.save()
                updated += 1
        self.message_user(request, f'{updated}개의 페이지가 공개되었습니다.')
    make_published.short_description = '선택된 페이지 공개'

    def make_draft(self, request, queryset):
        updated = queryset.update(status='DRAFT')
        self.message_user(request, f'{updated}개의 페이지가 임시저장으로 변경되었습니다.')
    make_draft.short_description = '선택된 페이지를 임시저장으로 변경'

    def save_model(self, request, obj, form, change):
        from django.utils import timezone

        if not change:
            obj.author = request.user

        obj.last_edited_by = request.user

        if obj.status == 'PUBLISHED' and not obj.published_at:
            obj.published_at = timezone.now()

        super().save_model(request, obj, form, change)

    def has_delete_permission(self, request, obj=None):
        if request.user.is_superuser or request.user.is_admin:
            return True
        return False


@admin.register(ContentVersion)
class ContentVersionAdmin(admin.ModelAdmin):
    list_display = ['content', 'version_number', 'title', 'change_summary', 'content_length', 'created_by', 'created_at']
    list_filter = ['created_at']
    search_fields = ['content__title', 'change_summary']
    readonly_fields = ['created_at']


@admin.register(Favorite)
class FavoriteAdmin(admin.ModelAdmin):
    list_display = ['user', 'content', 'created_at']
    list_filter = ['created_at']
    search_fields = ['user__username', 'content__title']
    readonly_fields = ['created_at']
