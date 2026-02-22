from django.urls import path, include
from rest_framework.routers import DefaultRouter
from .views import (
    CategoryViewSet, TagViewSet, ContentViewSet,
    FavoriteViewSet, RecentChangesViewSet, UserContributionsViewSet
)

router = DefaultRouter()
router.register(r'categories', CategoryViewSet, basename='category')
router.register(r'tags', TagViewSet, basename='tag')
router.register(r'contents', ContentViewSet, basename='content')
router.register(r'favorites', FavoriteViewSet, basename='favorite')
router.register(r'recent-changes', RecentChangesViewSet, basename='recent-changes')

urlpatterns = [
    path('', include(router.urls)),
    path(
        'users/<int:user_id>/contributions/',
        UserContributionsViewSet.as_view({'get': 'list'}),
        name='user-contributions'
    ),
]
